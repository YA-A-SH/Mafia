import { ROLES } from "./roles.js";

export const maxMafia = (n) =>
  Math.min(n <= 8 ? 2 : 5, Math.floor((n - 1) / 2));
export const cleanName = (s) => s.trim().replace(/\s+/g, " ");
export const nameKey = (s) =>
  cleanName(s)
    .replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase();

export function autoSetup(n) {
  const mafia = Math.min(
    maxMafia(n),
    n <= 5 ? 1 : n <= 8 ? 2 : n <= 12 ? 3 : n <= 16 ? 4 : 5,
  );
  const min = {
    doctor: 4,
    detective: 5,
    godfather: 7,
    bodyguard: 8,
    silencer: 9,
    watcher: 9,
    elder: 10,
    jester: 11,
    killer: 12,
  };
  return { mafia, specials: Object.keys(min).filter((k) => n >= min[k]) };
}
export function setupError(n, mafia, specials) {
  const bad = specials.filter((k) => ROLES[k].team === "mafia").length;
  if (mafia < 1 || mafia > maxMafia(n)) return "عدد المافيا غير مسموح";
  if (bad > mafia) return "أدوار المافيا الخاصة أكثر من عدد المافيا";
  if (specials.length - bad > n - mafia) return "الأدوار أكثر من عدد اللاعبين";
  return "";
}
function shuffle(a, rng) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function createGame(
  names,
  mafia,
  specials,
  killerLimit = 0,
  rng = Math.random,
) {
  const bad = specials.filter((k) => ROLES[k].team === "mafia");
  const roles = [...specials, ...Array(mafia - bad.length).fill("mafia")];
  while (roles.length < names.length) roles.push("citizen");
  const dealt = shuffle(roles, rng);
  return {
    phase: "reveal",
    turn: 0,
    night: 1,
    actions: {},
    checks: 0,
    votes: {},
    revote: false,
    winner: null,
    killerEveryTwo: names.length <= killerLimit,
    players: names.map((name, id) => ({
      id,
      name: cleanName(name),
      role: dealt[id],
      alive: true,
      silenced: false,
      forceUsed: false,
      selfSaved: false,
      lastSaved: null,
    })),
  };
}
export const team = (p) => ROLES[p.role].team;
export const alive = (s) => s.players.filter((p) => p.alive);
export const killerActs = (s) => !s.killerEveryTwo || s.night % 2 === 1;
export const forcedBy = (s) =>
  Object.entries(s.actions).find(([, a]) => a.force);

export function targets(s, p) {
  return alive(s).filter((t) => {
    if (p.role === "doctor")
      return t.id !== p.lastSaved && (t.id !== p.id || !p.selfSaved);
    if (team(p) === "mafia") return team(t) !== "mafia";
    return t.id !== p.id;
  });
}

export function investigate(s, targetId) {
  const t = s.players[targetId];
  if (t.role === "godfather")
    return s.checks === 0 ? "مواطن صالح" : "شيخ المافيا";
  return team(t) === "mafia" ? "مافيا" : "مواطن صالح";
}

export function resolveNight(s, rng = Math.random) {
  const players = s.players.map((p) => ({ ...p, silenced: false }));
  const acts = alive(s).map((p) => ({ p, ...s.actions[p.id] }));
  const forced = acts.find((a) => a.force);
  const picks = [
    ...new Set(
      acts
        .filter((a) => team(a.p) === "mafia" && a.kill != null)
        .map((a) => a.kill),
    ),
  ];
  const mafiaTarget = forced
    ? forced.kill
    : picks.length
      ? picks[Math.floor(rng() * picks.length)]
      : null;
  const by = (role) => acts.find((a) => a.p.role === role && a.target != null);
  const doc = by("doctor"),
    guard = by("bodyguard"),
    killer = by("killer"),
    sil = by("silencer"),
    watch = by("watcher");

  const attacks = {};
  const attack = (t, who) => {
    if (t != null) (attacks[t] ||= []).push(who);
  };
  attack(mafiaTarget, "mafia");
  attack(killer?.target, "killer");

  const saved = (id) => doc?.target === id;
  const dead = new Set(),
    report = [];
  let guardBlocked = false,
    docHelped = false;
  for (const [key, who] of Object.entries(attacks)) {
    const t = players[key];
    const attackers = who
      .map((w) => (w === "mafia" ? "المافيا" : "القاتل المتسلسل"))
      .join(" و");
    if (guard && guard.target === t.id) {
      guardBlocked = true;
      continue;
    }
    if (saved(t.id)) {
      docHelped = true;
      report.push(`${t.name}: استهدفه ${attackers}، لكن الطبيب عالجه وأنقذه`);
    } else {
      dead.add(t.id);
      report.push(`${attackers}: اغتيال ${t.name}`);
    }
  }
  if (guardBlocked) {
    if (saved(guard.p.id)) {
      docHelped = true;
      dead.delete(guard.p.id);
      report.push("الحارس الشخصي اعترض هجوماً، والطبيب أنقذ حياته");
    } else {
      dead.add(guard.p.id);
      report.push("الحارس الشخصي ضحّى بنفسه لحماية لاعب");
    }
  }
  if (doc && !docHelped) report.push("الطبيب عالج لاعباً آخر");
  if (!report.length) report.push("مرّت الليلة بهدوء");

  let watched = null;
  if (watch) {
    const visits = new Set();
    if (doc && doc.target === watch.target && doc.p.id !== watch.target)
      visits.add(ROLES.doctor.name);
    for (const a of [guard, killer, sil, by("detective")])
      if (a?.target === watch.target) visits.add(ROLES[a.p.role].name);
    if (mafiaTarget === watch.target) visits.add("المافيا");
    watched = { id: watch.p.id, roles: [...visits] };
  }
  for (const p of players) if (dead.has(p.id)) p.alive = false;
  if (sil) players[sil.target].silenced = true;
  if (doc) {
    const d = players[doc.p.id];
    d.lastSaved = doc.target;
    if (doc.target === d.id) d.selfSaved = true;
  } else for (const p of players) if (p.role === "doctor") p.lastSaved = null;
  if (forced) players[forced.p.id].forceUsed = true;
  const next = { ...s, players, report, watched };
  return { ...next, winner: checkWinner(next) };
}

// Victory rules: a single mafia member wins against any remaining town role.
// With one mafia and the serial killer together, the killer wins; with two or
// more mafia members and no town members, the mafia wins as agreed.
export function checkWinner(s) {
  const a = alive(s);
  if (!a.length) return "none";
  const m = a.filter((p) => team(p) === "mafia").length;
  const killer = a.some((p) => p.role === "killer");
  const others = a.length - m - (killer ? 1 : 0);

  if (killer) {
    if (m >= 2 && others === 0) return "mafia";
    if (m <= 1 && others === 0) return "killer";
    if (m === 0 && others <= 1) return "killer";
    return null;
  }
  if (m === 0) return "town";
  // One remaining town player cannot prevent a mafia victory, regardless of role.
  if (others === 1 || m > others) return "mafia";
  if (m < others) return null;
  // Preserve the existing larger-number tie rule for the doctor and elder.
  const elder = a.some((p) => p.role === "elder");
  const doctor = a.some((p) => p.role === "doctor");
  return elder || (doctor && others >= 2) ? null : "mafia";
}

export function resolveVote(s) {
  const tally = {};
  for (const [voter, t] of Object.entries(s.votes))
    tally[t] = (tally[t] || 0) + (s.players[voter].role === "elder" ? 2 : 1);
  const top = Math.max(...Object.values(tally));
  const leaders = Object.keys(tally)
    .filter((k) => tally[k] === top)
    .map(Number);
  if (leaders.length > 1) return { tie: true, tally, out: null, state: s };
  const out = leaders[0];
  const players = s.players.map((p) =>
    p.id === out ? { ...p, alive: false } : p,
  );
  const next = { ...s, players };
  return {
    tie: false,
    tally,
    out,
    state: {
      ...next,
      winner: s.players[out].role === "jester" ? "jester" : checkWinner(next),
    },
  };
}
