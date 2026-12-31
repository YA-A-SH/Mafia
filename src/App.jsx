import { useEffect, useRef, useState } from 'react'
import { ROLES, TEAMS, SPECIALS } from './game/roles.js'
import * as G from './game/engine.js'

const KEY = 'mafia-game', NIGHT_SECONDS = 10
const img = n => `./img/${n}.jpg`
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null } }
const Screen = ({ title, children }) => <main className="screen">{title && <h1>{title}</h1>}{children}</main>
const Btn = p => <button className="btn" {...p} />

function Handover({ name, children }) {
  const [ok, setOk] = useState(false)
  if (ok) return children
  return <Screen title={`أعطوا الجوال إلى ${name}`}><img className="seal" src={img('cover')} alt="" /><Btn onClick={() => setOk(true)}>أنا {name}</Btn></Screen>
}

function Reveal({ p, mates, next }) {
  const [y, setY] = useState(0), [open, setOpen] = useState(false), start = useRef(null)
  const end = () => { if (y < -110) setOpen(true); start.current = null; setY(0) }
  return <Screen title={open ? ROLES[p.role].name : 'اسحب الغلاف للأعلى'}>
    <div className="card"
      onPointerDown={e => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) }}
      onPointerMove={e => start.current != null && setY(Math.min(0, e.clientY - start.current))}
      onPointerUp={end} onPointerCancel={end}>
      <img src={img(p.role)} alt="" />
      <img className={'cover' + (open ? ' gone' : '')} src={img('cover')} alt="" draggable="false" style={{ translate: `0 ${y}px` }} />
    </div>
    {open && <><p>{ROLES[p.role].desc}<br />الفريق: {TEAMS[G.team(p)]}</p>{mates && <p>زملاؤك: {mates}</p>}<Btn onClick={next}>التالي</Btn></>}
  </Screen>
}

function Hold({ seconds, onDone, onTap, className, children }) {
  const t = useRef(), [on, setOn] = useState(false), fired = useRef(false)
  const stop = () => { clearTimeout(t.current); setOn(false) }
  useEffect(() => () => clearTimeout(t.current), [])
  return <button className={`hold ${className || ''} ${on ? 'holding' : ''}`} style={{ '--t': seconds + 's' }}
    onContextMenu={e => e.preventDefault()}
    onPointerDown={() => { fired.current = false; setOn(true); t.current = setTimeout(() => { fired.current = true; setOn(false); onDone() }, seconds * 1000) }}
    onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
    onClick={() => !fired.current && onTap?.()}>{children}</button>
}

function Night({ s, p, set, next }) {
  const [left, setLeft] = useState(NIGHT_SECONDS)
  const [a, setA] = useState(s.actions[p.id] || {})
  const [popup, setPopup] = useState(null), [done, setDone] = useState(false)
  useEffect(() => { if (left > 0) { const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t) } }, [left])
  const mafia = G.team(p) === 'mafia', forced = G.forcedBy(s)
  const names = id => s.players[id].name
  const list = G.targets(s, p)
  const picker = (field, label, canForce) => <section><h2>{label}</h2><div className="list">{list.map(t =>
    canForce
      ? <Hold key={t.id} seconds={7} className={a[field] === t.id ? 'sel' : ''} onTap={() => setA({ ...a, [field]: t.id, force: false })} onDone={() => setA({ ...a, [field]: t.id, force: true })}>{t.name}</Hold>
      : <button key={t.id} className={a[field] === t.id ? 'sel' : ''} onClick={() => setA({ ...a, [field]: t.id })}>{t.name}</button>)}</div></section>

  let body, ready = true
  if (mafia) {
    const others = Object.entries(s.actions).filter(([id, x]) => +id !== p.id && x.kill != null && G.team(s.players[id]) === 'mafia')
    body = <>
      {forced ? <p className="warn">زميلك فرض قتل {names(forced[1].kill)}. القرار نهائي.</p> : <>
        {others.map(([id, x]) => <p key={id}>{names(id)} اختار قتل {names(x.kill)}. <button onClick={() => setA({ ...a, kill: x.kill, force: false })}>موافق</button></p>)}
        {picker('kill', 'اختر ضحية', !p.forceUsed)}
        {!p.forceUsed && <p className={a.force ? 'warn' : ''}>{a.force ? 'فعّلت القتل الإجباري' : 'اضغط على الاسم 7 ثوانٍ لفرض اختيارك (مرة واحدة في المباراة)'}</p>}
      </>}
      {p.role === 'silencer' && picker('target', 'اختر من تُسكته')}
    </>
    ready = (forced || a.kill != null) && (p.role !== 'silencer' || a.target != null)
  } else if (p.role === 'detective') {
    const result = s.actions[p.id]?.result
    body = result ? <p>انتهى تحقيقك.</p> : <>{picker('target', 'مع من تحقق؟')}
      <Btn disabled={a.target == null} onClick={() => {
        const r = G.investigate(s, a.target)
        set({ ...s, checks: s.checks + (s.players[a.target].role === 'godfather' ? 1 : 0), actions: { ...s.actions, [p.id]: { target: a.target, result: r } } })
        setPopup(`${names(a.target)}: ${r}`)
      }}>حقّق</Btn></>
    ready = !!result && !popup
  } else if (['doctor', 'bodyguard', 'watcher'].includes(p.role) || (p.role === 'killer' && G.killerActs(s))) {
    body = picker('target', { doctor: 'من ستعالج؟', bodyguard: 'من ستحمي؟', watcher: 'من ستراقب؟', killer: 'من ستقتل؟' }[p.role])
    ready = a.target != null || !list.length
  } else {
    body = <><p>اضغط باستمرار على الختم 5 ثوانٍ</p><Hold seconds={5} className="orb" onDone={() => setDone(true)}>{done ? 'تم' : 'اضغط'}</Hold></>
    ready = done
  }
  return <Screen title={`${p.name}، ${ROLES[p.role].name}`}>
    {body}
    <Btn disabled={!ready || left > 0} onClick={() => next(p.role === 'detective' ? s.actions[p.id] : a)}>{left > 0 ? `انتظر ${left}` : 'التالي'}</Btn>
    {popup && <div className="popup"><div><h2>نتيجة سرية</h2><p>{popup}</p><Btn onClick={() => setPopup(null)}>إخفاء</Btn></div></div>}
  </Screen>
}

function Setup({ start }) {
  const [n, setN] = useState(6), [mafia, setMafia] = useState(2), [sp, setSp] = useState(['doctor', 'detective'])
  const [limit, setLimit] = useState(0), [names, setNames] = useState(null)
  const error = G.setupError(n, mafia, sp)
  if (names) {
    const keys = names.map(G.nameKey)
    const dup = keys.some((k, i) => k && keys.indexOf(k) !== i)
    return <Screen title="أسماء اللاعبين بترتيب تمرير الجوال">
      {names.map((v, i) => <input key={i} value={v} maxLength={20} placeholder={`اللاعب ${i + 1}`} onChange={e => setNames(names.map((x, j) => (j === i ? e.target.value : x)))} />)}
      {dup && <p className="warn">يوجد اسم مكرر</p>}
      <Btn disabled={dup || keys.some(k => !k)} onClick={() => start(G.createGame(names, mafia, sp, limit))}>ابدأ اللعبة</Btn>
      <button onClick={() => setNames(null)}>رجوع للإعدادات</button>
    </Screen>
  }
  const count = (label, v, min, max, on) => <label className="count">{label}<span><button disabled={v <= min} onClick={() => on(v - 1)}>−</button><b>{v}</b><button disabled={v >= max} onClick={() => on(v + 1)}>+</button></span></label>
  return <Screen title="إعدادات اللعبة">
    {count('عدد اللاعبين', n, 4, 20, v => { setN(v); setMafia(Math.min(mafia, G.maxMafia(v))) })}
    {count('عدد المافيا', mafia, 1, G.maxMafia(n), setMafia)}
    {count('القاتل يقتل كل ليلتين إذا اللاعبون لا يزيدون عن (0 = معطل)', limit, 0, 20, setLimit)}
    <button onClick={() => { const x = G.autoSetup(n); setMafia(x.mafia); setSp(x.specials) }}>اختيار تلقائي</button>
    <div className="roles">{SPECIALS.map(k => <button key={k} className={sp.includes(k) ? 'sel' : ''} aria-pressed={sp.includes(k)} onClick={() => setSp(sp.includes(k) ? sp.filter(x => x !== k) : [...sp, k])}>
      <img src={img(k)} alt={ROLES[k].name} /><small>{TEAMS[ROLES[k].team]}: {ROLES[k].desc}</small></button>)}</div>
    {error && <p className="warn">{error}</p>}
    <Btn disabled={!!error} onClick={() => setNames(Array(n).fill(''))}>إدخال الأسماء</Btn>
  </Screen>
}

const WIN = { town: 'فازت المدينة', mafia: 'فازت المافيا', killer: 'فاز القاتل المتسلسل', jester: 'فاز المهرج', none: 'لم ينجُ أحد' }

export default function App() {
  const [s, set] = useState(load), [home, setHome] = useState(true)
  useEffect(() => { try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY) } catch {} }, [s])
  if (home) return <main className="home">
    {s && <Btn onClick={() => setHome(false)}>أكمل المباراة</Btn>}
    <Btn onClick={() => { set(null); setHome(false) }}>ابدأ اللعب</Btn>
  </main>
  if (!s) return <Setup start={set} />
  const living = G.alive(s)
  const go = (phase, extra) => set({ ...s, phase, turn: 0, ...extra })
  const startNight = base => set({ ...base, phase: 'night', turn: 0, actions: {}, votes: {}, revote: false, night: base.night + (base.phase === 'reveal' ? 0 : 1) })

  if (s.phase === 'reveal') {
    const p = s.players[s.turn]
    if (!p) return <Screen title="تعرفوا على بعض، مش هتخسروا إشي"><Btn onClick={() => startNight(s)}>ابدأ الليلة</Btn></Screen>
    const mates = G.team(p) === 'mafia' && s.players.filter(x => x.id !== p.id && G.team(x) === 'mafia').map(x => x.name).join('، ')
    return <Handover key={'r' + p.id} name={p.name}><Reveal p={p} mates={mates} next={() => set({ ...s, turn: s.turn + 1 })} /></Handover>
  }
  if (s.phase === 'night') {
    const p = living[s.turn]
    return <Handover key={`n${s.night}-${p.id}`} name={p.name}><Night s={s} p={p} set={set} next={a => {
      const n = { ...s, actions: { ...s.actions, [p.id]: a }, turn: s.turn + 1 }
      if (n.turn < living.length) return set(n)
      const r = G.resolveNight(n)
      set({ ...r, turn: 0, phase: r.watched ? 'private' : 'report' })
    }} /></Handover>
  }
  if (s.phase === 'private') {
    const p = living[s.turn]
    const w = s.watched.id === p.id ? s.watched.roles : null
    return <Handover key={`p${s.night}-${p.id}`} name={p.name}><Screen title="رسالتك الخاصة">
      <p>{!w ? 'لا يوجد تقرير لك' : w.length ? `الأدوار التي زارت هذا اللاعب: ${w.join(' – ')}` : 'لم يزر هذا اللاعب أحد هذه الليلة'}</p>
      <Btn onClick={() => (s.turn + 1 < living.length ? set({ ...s, turn: s.turn + 1 }) : go('report'))}>إخفاء والتالي</Btn>
    </Screen></Handover>
  }
  if (s.winner && s.phase === 'end') return <Screen title={WIN[s.winner]}>
    <ul>{s.players.map(p => <li key={p.id}>{p.name}: {ROLES[p.role].name}</li>)}</ul><Btn onClick={() => { set(null); setHome(true) }}>مباراة جديدة</Btn></Screen>
  if (s.phase === 'report') return <Screen title={`نتائج الليلة ${s.night}`}>
    {s.report.map((t, i) => <p key={i} className="news" style={{ animationDelay: i * 0.5 + 's' }}>{t}</p>)}
    <Btn onClick={() => go(s.winner ? 'end' : 'day')}>التالي</Btn></Screen>
  if (s.phase === 'day') return <Screen title={s.revote ? 'تعادل، نعيد التصويت' : 'النقاش'}>
    <ul>{living.map(p => <li key={p.id}>{p.name}{p.silenced && <b className="warn"> (ممنوع من الكلام، ويحق له التصويت)</b>}</li>)}</ul>
    <Btn onClick={() => go('vote', { votes: {} })}>ابدأ التصويت</Btn></Screen>
  if (s.phase === 'vote') {
    const p = living[s.turn]
    return <Handover key={`v${s.night}${s.revote}-${p.id}`} name={p.name}><Screen title="صوّت ضد من؟"><div className="list">{living.filter(t => t.id !== p.id).map(t =>
      <button key={t.id} onClick={() => set({ ...s, votes: { ...s.votes, [p.id]: t.id }, turn: s.turn + 1, phase: s.turn + 1 < living.length ? 'vote' : 'count' })}>{t.name}</button>)}</div></Screen></Handover>
  }
  const v = G.resolveVote(s)
  return <Screen title={v.tie ? 'تعادل في الأصوات' : `خرج ${s.players[v.out].name}`}>
    <ul>{Object.entries(v.tally).map(([id, c]) => <li key={id}>{s.players[id].name}: {c}</li>)}</ul>
    {v.tie
      ? <Btn onClick={() => (s.revote ? startNight(s) : go('day', { revote: true }))}>{s.revote ? 'لا أحد يخرج، ابدأ ليلة جديدة' : 'أعيدوا التصويت'}</Btn>
      : <Btn onClick={() => (v.state.winner ? set({ ...v.state, phase: 'end' }) : startNight(v.state))}>التالي</Btn>}
  </Screen>
}
