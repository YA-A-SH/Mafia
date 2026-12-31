import { useEffect, useRef, useState } from "react";
import { ROLES, TEAMS, SPECIALS } from "./game/roles.js";
import * as G from "./game/engine.js";

const KEY = "mafia-game";
const img = (n) => `/img/${n}.webp`;
const WIN = {
  town: "فازت المدينة",
  mafia: "فازت المافيا",
  killer: "فاز القاتل المتسلسل",
  jester: "فاز المهرج",
  none: "لم ينجُ أحد",
};
const Btn = (p) => <button className="btn" {...p} />;

function Screen({ title, children, onBack, className = "" }) {
  const [confirmBack, setConfirmBack] = useState(false);
  return (
    <main className={`screen ${className}`}>
      {onBack && (
        <button
          className="back-btn"
          onClick={() => setConfirmBack(true)}
          aria-label="العودة للقائمة الرئيسية"
        >
          ⌂ <span>القائمة الرئيسية</span>
        </button>
      )}
      {title && <h1>{title}</h1>}
      {children}
      {confirmBack && (
        <div className="popup exit-popup">
          <div>
            <span className="popup-icon">⚠</span>
            <h2>العودة للقائمة الرئيسية؟</h2>
            <p>هل أنت متأكد؟ يمكنك متابعة المباراة لاحقاً.</p>
            <div className="exit-actions">
              <button
                className="secondary-btn"
                onClick={() => setConfirmBack(false)}
              >
                إلغاء
              </button>
              <Btn onClick={onBack}>نعم، اخرج</Btn>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Hold({
  seconds,
  onDone,
  onTap,
  className = "",
  children,
  disabled = false,
}) {
  const timer = useRef(null),
    fired = useRef(false),
    [holding, setHolding] = useState(false);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button
      disabled={disabled}
      className={`hold ${holding ? "holding" : ""} ${className}`}
      style={{ "--t": `${seconds}s` }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        if (disabled) return;
        fired.current = false;
        setHolding(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
        timer.current = setTimeout(() => {
          fired.current = true;
          setHolding(false);
          onDone?.();
        }, seconds * 1000);
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onPointerLeave={stop}
      onClick={() => {
        if (!fired.current && onTap) onTap();
      }}
    >
      {children}
      <span className="hold-hint">اضغط {seconds} ثانية</span>
    </button>
  );
}

function Handover({ name, children, onBack }) {
  const [ok, setOk] = useState(false);
  if (ok) return children;
  return (
    <Screen
      title={`أعطوا الجوال إلى ${name}`}
      onBack={onBack}
      className="handover-screen"
    >
      <div className="handover-mark">
        <img className="seal" src={img("cover")} alt="غلاف البطاقات" />
        <span>تأكد أن لا أحد ينظر إلى الشاشة</span>
      </div>
      <Btn onClick={() => setOk(true)}>أنا {name} — اكشف دوري</Btn>
    </Screen>
  );
}

function Reveal({ p, mates, next, onBack }) {
  const [y, setY] = useState(0),
    [open, setOpen] = useState(false),
    start = useRef(null);
  const end = () => {
    if (y < -90) setOpen(true);
    start.current = null;
    setY(0);
  };
  return (
    <Screen
      title={open ? ROLES[p.role].name : "اسحب الغلاف للأعلى"}
      onBack={onBack}
    >
      <div
        className={`card ${open ? "card-open" : ""}`}
        onPointerDown={(e) => {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) =>
          start.current != null && setY(Math.min(0, e.clientY - start.current))
        }
        onPointerUp={end}
        onPointerCancel={end}
      >
        <img src={img(p.role)} alt={ROLES[p.role].name} />
        <img
          className={`cover ${open ? "gone" : ""}`}
          src={img("cover")}
          alt="غلاف البطاقة"
          draggable="false"
          style={{ translate: `0 ${y}px` }}
        />
      </div>
      {open && (
        <div className="role-reveal">
          <p>{ROLES[p.role].desc}</p>
          <span className="team-pill">الفريق: {TEAMS[G.team(p)]}</span>
          {mates && <p>زملاؤك: {mates}</p>}
          <Btn onClick={next}>التالي</Btn>
        </div>
      )}
    </Screen>
  );
}

function Night({ s, p, set, next, onBack }) {
  const [a, setA] = useState(s.actions[p.id] || {});
  const [popup, setPopup] = useState(null),
    [done, setDone] = useState(false);
  const mafia = G.team(p) === "mafia",
    forced = G.forcedBy(s);
  const names = (id) => s.players[id].name;
  const list = G.targets(s, p);
  const pick = (field, label, holdSeconds = 0) => (
    <section className="action-section">
      <h2>{label}</h2>
      <div className="list">
        {list.map((t) => (
          <div key={t.id} className="target-wrap">
            {holdSeconds ? (
              <Hold
                seconds={holdSeconds}
                className={a[field] === t.id ? "sel" : ""}
                onDone={() => setA({ ...a, [field]: t.id })}
              >
                {t.name}
              </Hold>
            ) : (
              <button
                className={a[field] === t.id ? "sel" : ""}
                onClick={() => setA({ ...a, [field]: t.id })}
              >
                {t.name}
              </button>
            )}
            {a[field] === t.id && (
              <span className="selected-mark">✓ تم الاختيار</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );

  let body,
    ready = true;
  if (mafia) {
    const others = Object.entries(s.actions).filter(
      ([id, x]) =>
        +id !== p.id && x.kill != null && G.team(s.players[id]) === "mafia",
    );
    body = (
      <>
        {forced ? (
          <p className="warn notice">
            زميلك فرض قتل {names(forced[1].kill)}. القرار نهائي.
          </p>
        ) : (
          <>
            {others.map(([id, x]) => (
              <div className="mate-choice" key={id}>
                <p>
                  {names(id)} اختار قتل {names(x.kill)}
                </p>
                <button
                  onClick={() => setA({ ...a, kill: x.kill, force: false })}
                >
                  موافقة على الاختيار
                </button>
              </div>
            ))}
            <section className="action-section">
              <h2>اختر ضحية المافيا</h2>
              <p className="subtle">
                اضغط على اسم الضحية لمدة ثانية ونصف لاختيارها.
              </p>
              <div className="list">
                {list.map((t) => (
                  <div className="target-wrap" key={t.id}>
                    <Hold
                      seconds={1.5}
                      className={a.kill === t.id ? "sel" : ""}
                      onDone={() => setA({ ...a, kill: t.id, force: false })}
                    >
                      {t.name}
                    </Hold>
                    {a.kill === t.id && (
                      <span className="selected-mark">✓ الضحية المختارة</span>
                    )}
                  </div>
                ))}
              </div>
            </section>
            {!p.forceUsed && a.kill != null && (
              <div className="force-panel">
                <p>
                  قرار استثنائي: فرض اختيارك على المافيا مرة واحدة في المباراة.
                </p>
                <Hold
                  seconds={2.5}
                  className="force-hold"
                  onDone={() => setA({ ...a, force: true })}
                >
                  اضغط ثانيتين ونصف لتأكيد القتل الإجباري
                </Hold>
                {a.force && (
                  <strong className="warn">تم تفعيل القتل الإجباري</strong>
                )}
              </div>
            )}
          </>
        )}
        {p.role === "silencer" &&
          pick("target", "اختر من ستُسكته — اضغط ثانية ونصف", 1.5)}
      </>
    );
    ready =
      (forced || a.kill != null) && (p.role !== "silencer" || a.target != null);
  } else if (p.role === "detective") {
    const result = s.actions[p.id]?.result;
    body = result ? (
      <p className="notice">انتهى تحقيقك.</p>
    ) : (
      <>
        {pick("target", "مع من تحقق؟ اضغط ثانية ونصف للاختيار", 1.5)}
        <Btn
          disabled={a.target == null}
          onClick={() => {
            const r = G.investigate(s, a.target);
            set({
              ...s,
              checks:
                s.checks + (s.players[a.target].role === "godfather" ? 1 : 0),
              actions: {
                ...s.actions,
                [p.id]: { target: a.target, result: r },
              },
            });
            setPopup(`${names(a.target)}: ${r}`);
          }}
        >
          حقّق
        </Btn>
      </>
    );
    ready = !!result && !popup;
  } else if (
    ["doctor", "bodyguard", "watcher"].includes(p.role) ||
    (p.role === "killer" && G.killerActs(s))
  ) {
    const labels = {
      doctor: "من ستعالج؟ اضغط ثانية ونصف على الاسم",
      bodyguard: "من ستحمي؟ اضغط ثانية ونصف على الاسم",
      watcher: "من ستراقب؟ اضغط ثانية ونصف على الاسم",
      killer: "من ستقتل؟ اضغط ثانية ونصف على الاسم",
    };
    body = pick("target", labels[p.role], 1.5);
    ready = a.target != null || !list.length;
  } else {
    body = (
      <div className="citizen-action">
        <p>اضغط باستمرار على الدائرة لمدة 3 ثوانٍ لإنهاء دورك.</p>
        <Hold
          seconds={3}
          className={`orb ${done ? "orb-done" : ""}`}
          onDone={() => setDone(true)}
        >
          {done ? "✓ تم" : "اضغط مطولاً"}
        </Hold>
      </div>
    );
    ready = done;
  }
  return (
    <Screen title={`${p.name}، ${ROLES[p.role].name}`} onBack={onBack}>
      {body}
      <Btn
        disabled={!ready}
        onClick={() => next(p.role === "detective" ? s.actions[p.id] : a)}
      >
        التالي
      </Btn>
      {popup && (
        <div className="popup">
          <div>
            <span className="popup-icon">✦</span>
            <h2>نتيجة سرية</h2>
            <p>{popup}</p>
            <Btn onClick={() => setPopup(null)}>إخفاء النتيجة</Btn>
          </div>
        </div>
      )}
    </Screen>
  );
}

function Setup({ start, onBack }) {
  const [n, setN] = useState(6),
    [mafia, setMafia] = useState(2),
    [sp, setSp] = useState(["doctor", "detective"]);
  const [limit, setLimit] = useState(0),
    [names, setNames] = useState(null);
  const error = G.setupError(n, mafia, sp);
  if (names) {
    const keys = names.map(G.nameKey),
      dup = keys.some((k, i) => k && keys.indexOf(k) !== i);
    return (
      <Screen title="أسماء اللاعبين بترتيب تمرير الجوال" onBack={onBack}>
        <div className="name-list">
          {names.map((v, i) => (
            <input
              key={i}
              value={v}
              maxLength={20}
              placeholder={`اللاعب ${i + 1}`}
              onChange={(e) =>
                setNames(names.map((x, j) => (j === i ? e.target.value : x)))
              }
            />
          ))}
        </div>
        {dup && <p className="warn">يوجد اسم مكرر</p>}
        <Btn
          disabled={dup || keys.some((k) => !k)}
          onClick={() => start(G.createGame(names, mafia, sp, limit))}
        >
          ابدأ اللعبة
        </Btn>
        <button className="secondary-btn" onClick={() => setNames(null)}>
          رجوع للإعدادات
        </button>
      </Screen>
    );
  }
  const count = (label, v, min, max, on) => (
    <label className="count">
      {label}
      <span>
        <button disabled={v <= min} onClick={() => on(v - 1)}>
          −
        </button>
        <b>{v}</b>
        <button disabled={v >= max} onClick={() => on(v + 1)}>
          +
        </button>
      </span>
    </label>
  );
  return (
    <Screen title="إعدادات اللعبة" onBack={onBack}>
      {count("عدد اللاعبين", n, 4, 20, (v) => {
        setN(v);
        setMafia(Math.min(mafia, G.maxMafia(v)));
      })}
      {count("عدد المافيا", mafia, 1, G.maxMafia(n), setMafia)}
      <div className="setting-card">
        <strong>قتل القاتل ليلة بعد ليلة</strong>
        <p>
          إذا كان عدد اللاعبين لا يتجاوز الحد المحدد، يقتل القاتل في الليالي
          الفردية فقط. اتركه 0 لتعطيل القيد.
        </p>
        {count("الحد الأقصى لعدد اللاعبين (0 = معطل)", limit, 0, 20, setLimit)}
      </div>
      <button
        className="secondary-btn"
        onClick={() => {
          const x = G.autoSetup(n);
          setMafia(x.mafia);
          setSp(x.specials);
        }}
      >
        اختيار الأدوار تلقائياً
      </button>
      <div className="roles">
        {SPECIALS.map((k) => (
          <button
            key={k}
            className={sp.includes(k) ? "sel" : ""}
            aria-pressed={sp.includes(k)}
            onClick={() =>
              setSp(sp.includes(k) ? sp.filter((x) => x !== k) : [...sp, k])
            }
          >
            <img
              className={k === "detective" ? "role-detective-image" : ""}
              src={img(k)}
              alt={ROLES[k].name}
            />
            <strong>{ROLES[k].name}</strong>
            <small>
              {TEAMS[ROLES[k].team]}: {ROLES[k].desc}
            </small>
          </button>
        ))}
      </div>
      {error && <p className="warn">{error}</p>}
      <Btn disabled={!!error} onClick={() => setNames(Array(n).fill(""))}>
        إدخال الأسماء
      </Btn>
    </Screen>
  );
}

function Vote({ s, p, living, onConfirm, onBack }) {
  const [selected, setSelected] = useState(null);
  const tally = Object.entries(s.votes).reduce(
    (counts, [voterId, targetId]) => {
      const weight = s.players[voterId].role === "elder" ? 2 : 1;
      counts[targetId] = (counts[targetId] || 0) + weight;
      return counts;
    },
    {},
  );
  return (
    <Screen title="صوّت ضد من؟" onBack={onBack}>
      <p className="subtle">
        اضغط باستمرار على اسم اللاعب لمدة 0.8 ثانية لاختياره، ثم أكّد تصويتك.
      </p>
      <div className="list vote-list">
        {living
          .filter((t) => t.id !== p.id)
          .map((t) => (
            <div className="vote-target" key={t.id}>
              <Hold
                seconds={0.8}
                className={selected === t.id ? "sel" : ""}
                onDone={() => setSelected(t.id)}
              >
                {t.name}
              </Hold>
              <span className="vote-count">
                {tally[t.id] || 0} {tally[t.id] === 1 ? "صوت" : "أصوات"} حالياً
              </span>
            </div>
          ))}
      </div>
      {selected != null && (
        <div className="vote-confirm">
          <p>
            اختيارك: <strong>{s.players[selected].name}</strong>
          </p>
          <Btn onClick={() => onConfirm(selected)}>تأكيد التصويت</Btn>
        </div>
      )}
    </Screen>
  );
}

function NightReport({ s, next, onBack }) {
  return (
    <Screen
      title={`حصيلة الليلة ${s.night}`}
      onBack={onBack}
      className="report-screen"
    >
      <div className="report-emblem">☾</div>
      <p className="report-intro">انتهت الليلة... وهذه أبرز الأحداث</p>
      <div className="report-list">
        {s.report.map((t, i) => (
          <div
            key={i}
            className="report-item"
            style={{ animationDelay: `${i * 180}ms` }}
          >
            <span className="report-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <p>{t}</p>
          </div>
        ))}
      </div>
      <Btn onClick={next}>متابعة إلى النهار</Btn>
    </Screen>
  );
}

function EndScreen({ s, onNewGame, onBack }) {
  return (
    <Screen title={WIN[s.winner]} onBack={onBack} className="end-screen">
      <div className="winner-crown">♛</div>
      <p className="end-subtitle">انتهت المواجهة وكُشفت جميع الهويات</p>
      <div className="final-players">
        {s.players.map((p, i) => (
          <div
            className={`final-player ${p.alive ? "alive" : "dead"}`}
            key={p.id}
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <span className="player-status">{p.alive ? "●" : "✕"}</span>
            <div>
              <strong>{p.name}</strong>
              <small>
                {ROLES[p.role].name} · {TEAMS[G.team(p)]}
              </small>
            </div>
            <span className="player-state">{p.alive ? "ناجٍ" : "خرج"}</span>
          </div>
        ))}
      </div>
      <Btn onClick={onNewGame}>ابدأ مباراة جديدة</Btn>
    </Screen>
  );
}

export default function App() {
  const [s, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  });
  const [home, setHome] = useState(true);
  useEffect(() => {
    try {
      s
        ? localStorage.setItem(KEY, JSON.stringify(s))
        : localStorage.removeItem(KEY);
    } catch {}
  }, [s]);
  const goHome = () => setHome(true);
  if (home)
    return (
      <main className="home">
        <div className="home-brand">
          <span className="brand-symbol">♛</span>
          <p>MAFIA</p>
          <small>THE NIGHT IS WATCHING</small>
        </div>
        <div className="home-actions">
          {s && <Btn onClick={() => setHome(false)}>أكمل المباراة</Btn>}
          <Btn
            onClick={() => {
              set(null);
              setHome(false);
            }}
          >
            ابدأ مباراة جديدة
          </Btn>
        </div>
      </main>
    );
  if (!s) return <Setup start={set} onBack={goHome} />;
  const living = G.alive(s);
  const go = (phase, extra) => set({ ...s, phase, turn: 0, ...extra });
  const startNight = (base) =>
    set({
      ...base,
      phase: "night",
      turn: 0,
      actions: {},
      votes: {},
      revote: false,
      night: base.night + (base.phase === "reveal" ? 0 : 1),
    });

  if (s.phase === "reveal") {
    const p = s.players[s.turn];
    if (!p)
      return (
        <Screen title="تعرفوا على بعض، مش هتخسروا إشي" onBack={goHome}>
          <Btn onClick={() => startNight(s)}>ابدأ الليلة</Btn>
        </Screen>
      );
    const mates =
      G.team(p) === "mafia" &&
      s.players
        .filter((x) => x.id !== p.id && G.team(x) === "mafia")
        .map((x) => x.name)
        .join("، ");
    return (
      <Handover key={`r${p.id}`} name={p.name} onBack={goHome}>
        <Reveal
          p={p}
          mates={mates}
          next={() => set({ ...s, turn: s.turn + 1 })}
          onBack={goHome}
        />
      </Handover>
    );
  }
  if (s.phase === "night") {
    const p = living[s.turn];
    if (!p)
      return (
        <Screen title="انتهت أدوار الليل" onBack={goHome}>
          <Btn
            onClick={() => {
              const r = G.resolveNight(s);
              set({ ...r, turn: 0, phase: r.watched ? "private" : "report" });
            }}
          >
            عرض النتائج
          </Btn>
        </Screen>
      );
    return (
      <Handover key={`n${s.night}-${p.id}`} name={p.name} onBack={goHome}>
        <Night
          s={s}
          p={p}
          set={set}
          onBack={goHome}
          next={(a) => {
            const n = {
              ...s,
              actions: { ...s.actions, [p.id]: a },
              turn: s.turn + 1,
            };
            if (n.turn < living.length) return set(n);
            const r = G.resolveNight(n);
            set({ ...r, turn: 0, phase: r.watched ? "private" : "report" });
          }}
        />
      </Handover>
    );
  }
  if (s.phase === "private") {
    const watcher = s.watched ? s.players[s.watched.id] : null;
    if (!watcher)
      return (
        <NightReport
          s={s}
          onBack={goHome}
          next={() => go(s.winner ? "end" : "day")}
        />
      );
    return (
      <Handover
        key={`p${s.night}-${watcher.id}`}
        name={watcher.name}
        onBack={goHome}
      >
        <Screen title="رسالة المراقب السرية" onBack={goHome}>
          <div className="private-message">
            <span>✉</span>
            <p>
              {s.watched.roles.length
                ? `الأدوار التي زارت اللاعب الذي راقبته: ${s.watched.roles.join(" – ")}`
                : "لم يزر اللاعب الذي راقبته أحد هذه الليلة"}
            </p>
          </div>
          <Btn onClick={() => go("report")}>إخفاء الرسالة ومتابعة النتائج</Btn>
        </Screen>
      </Handover>
    );
  }
  if (s.phase === "end")
    return (
      <EndScreen
        s={s}
        onBack={goHome}
        onNewGame={() => {
          set(null);
          setHome(false);
        }}
      />
    );
  if (s.phase === "report")
    return (
      <NightReport
        s={s}
        onBack={goHome}
        next={() => go(s.winner ? "end" : "day")}
      />
    );
  if (s.phase === "day")
    return (
      <Screen
        title={s.revote ? "تعادل، نعيد التصويت" : "النقاش"}
        onBack={goHome}
      >
        <div className="day-list">
          {living.map((p) => (
            <div className="day-player" key={p.id}>
              <span>●</span>
              {p.name}
              {p.silenced && (
                <b className="warn"> (ممنوع من الكلام، ويحق له التصويت)</b>
              )}
            </div>
          ))}
        </div>
        <Btn onClick={() => go("vote", { votes: {} })}>ابدأ التصويت</Btn>
      </Screen>
    );
  if (s.phase === "vote") {
    const p = living[s.turn];
    if (!p)
      return (
        <Screen title="انتهى التصويت" onBack={goHome}>
          <Btn onClick={() => set({ ...s, phase: "count" })}>عرض النتيجة</Btn>
        </Screen>
      );
    return (
      <Handover
        key={`v${s.night}${s.revote}-${p.id}`}
        name={p.name}
        onBack={goHome}
      >
        <Vote
          s={s}
          p={p}
          living={living}
          onBack={goHome}
          onConfirm={(target) =>
            set({
              ...s,
              votes: { ...s.votes, [p.id]: target },
              turn: s.turn + 1,
              phase: s.turn + 1 < living.length ? "vote" : "count",
            })
          }
        />
      </Handover>
    );
  }
  const v = G.resolveVote(s);
  return (
    <Screen
      title={v.tie ? "تعادل في الأصوات" : `خرج ${s.players[v.out].name}`}
      onBack={goHome}
      className="vote-result-screen"
    >
      <div className="tally-list">
        {Object.entries(v.tally).map(([id, c]) => (
          <div key={id}>
            <span>{s.players[id].name}</span>
            <strong>
              {c} {c === 1 ? "صوت" : "أصوات"}
            </strong>
          </div>
        ))}
      </div>
      {v.tie ? (
        <div className="vote-tie-message">
          <span>⚖</span>
          <strong>لم يخرج أي لاعب</strong>
          <p>تساوت الأصوات بين أكثر من لاعب.</p>
        </div>
      ) : (
        <div className="revealed-vote-card">
          <p className="revealed-card-caption">تم كشف هوية اللاعب الذي خرج</p>
          <div className="revealed-card-image">
            <img
              src={img(s.players[v.out].role)}
              alt={ROLES[s.players[v.out].role].name}
            />
          </div>
          <h2>{s.players[v.out].name}</h2>
          <strong className="revealed-role-name">
            {ROLES[s.players[v.out].role].name}
          </strong>
          <span className="team-pill">
            الفريق: {TEAMS[G.team(s.players[v.out])]}
          </span>
        </div>
      )}
      {v.tie ? (
        <Btn
          onClick={() =>
            s.revote ? startNight(s) : go("day", { revote: true })
          }
        >
          {s.revote ? "لا أحد يخرج، ابدأ ليلة جديدة" : "أعيدوا التصويت"}
        </Btn>
      ) : (
        <Btn
          onClick={() =>
            v.state.winner
              ? set({ ...v.state, phase: "end" })
              : startNight(v.state)
          }
        >
          متابعة
        </Btn>
      )}
    </Screen>
  );
}
