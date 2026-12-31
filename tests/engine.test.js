import test from "node:test";
import assert from "node:assert/strict";
import * as G from "../game/engine.js";
const game = (roles, actions = {}) => ({
  night: 1,
  checks: 0,
  actions,
  votes: {},
  players: roles.map((role, id) => ({ id, name: "p" + id, role, alive: true })),
});
const R = ["mafia", "doctor", "bodyguard", "citizen", "citizen", "killer"];
const night = (doc, guard, extra = {}) =>
  G.resolveNight(
    game(R, {
      0: { kill: 3 },
      1: { target: doc },
      2: { target: guard },
      ...extra,
    }),
  ).players.map((p) => p.alive);
test("الطبيب والحارس على نفس الهدف", () =>
  assert.deepEqual(night(3, 3).slice(2, 4), [false, true]));
test("الطبيب يحمي الحارس", () =>
  assert.deepEqual(night(2, 3).slice(2, 4), [true, true]));
test("هجومان", () =>
  assert.deepEqual(night(3, 4, { 5: { target: 4 } }).slice(2, 5), [
    false,
    true,
    true,
  ]));
test("القتل الإجباري", () => {
  const r = G.resolveNight(
    game(["mafia", "mafia", "citizen", "citizen", "citizen"], {
      0: { kill: 2 },
      1: { kill: 3, force: true },
    }),
    () => 0,
  );
  assert.equal(r.players[3].alive, false);
  assert.equal(r.players[2].alive, true);
  assert.equal(r.players[1].forceUsed, true);
});
test("المحقق وشيخ المافيا", () => {
  const s = game(["godfather", "detective"]);
  assert.equal(G.investigate(s, 0), "مواطن صالح");
  assert.equal(G.investigate({ ...s, checks: 1 }, 0), "شيخ المافيا");
});
test("المراقب", () => {
  const r = G.resolveNight(
    game(["mafia", "doctor", "watcher", "citizen", "silencer"], {
      0: { kill: 3 },
      1: { target: 3 },
      2: { target: 3 },
      4: { kill: 3, target: 3 },
    }),
  );
  assert.deepEqual(
    r.watched.roles.sort(),
    ["طبيب", "المُسكِّت", "المافيا"].sort(),
  );
});
test("شروط الفوز الجديدة", () => {
  const w = (...r) => G.checkWinner(game(r));
  assert.equal(w("mafia", "mafia", "citizen", "citizen", "killer"), null);
  assert.equal(w("mafia", "mafia", "citizen", "citizen"), "mafia");
  assert.equal(w("mafia", "mafia", "citizen", "doctor"), null);
  assert.equal(w("mafia", "mafia", "killer"), "mafia");
  assert.equal(w("mafia", "killer"), "killer");
  assert.equal(w("citizen", "killer"), "killer");
  assert.equal(w("mafia", "elder"), "mafia");
  assert.equal(w("mafia", "doctor"), "mafia");
  assert.equal(w("mafia", "citizen", "citizen"), null);
});
