import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase, supabaseConfigured, fetchProgress, saveProgress, friendlyError, type User } from './services/supabase'
import { unitsA } from './data/units-a'
import { unitsB } from './data/units-b'
import { unitsC } from './data/units-c'
import { guide } from './data/guide'
import { vocab } from './data/vocab'
import type { Exercise, Lesson } from './data/types'

const units = [...unitsA, ...unitsB, ...unitsC]
const allLessons = units.flatMap(u => u.lessons)
const VERSION = 'v1.3'

interface Progress {
  completed: string[]
  xp: number
  streak: number
  lastDay: string
  srs: Record<string, { due: string; interval: number }>
  updatedAt?: string
}
const empty: Progress = { completed: [], xp: 0, streak: 0, lastDay: '', srs: {} }

/**
 * Fusión sin pérdida al iniciar sesión: lecciones completadas se unen,
 * XP se queda con el mayor, racha con la del día más reciente y cada
 * tarjeta con el repaso más avanzado. Así ningún navegador pisa al otro.
 */
function mergeProgress(a: Progress, b: Progress): Progress {
  const srs: Progress['srs'] = { ...a.srs }
  for (const [id, card] of Object.entries(b.srs)) {
    const prev = srs[id]
    if (!prev || card.due > prev.due || (card.due === prev.due && card.interval > prev.interval)) srs[id] = card
  }
  const later = b.lastDay > a.lastDay ? b : a
  return {
    completed: [...new Set([...a.completed, ...b.completed])],
    xp: Math.max(a.xp, b.xp),
    streak: a.lastDay === b.lastDay ? Math.max(a.streak, b.streak) : later.streak,
    lastDay: later.lastDay,
    srs,
    updatedAt: new Date().toISOString(),
  }
}
const asProgress = (raw: unknown): Progress => ({ ...empty, ...(raw as Partial<Progress> ?? {}) })
const today = () => new Date().toISOString().slice(0, 10)

function load(): Progress {
  try { return { ...empty, ...JSON.parse(localStorage.getItem('espolingo') || '{}') } }
  catch { return empty }
}

type View =
  | { name: 'home' } | { name: 'guide' } | { name: 'vocab' }
  | { name: 'topic'; id: string } | { name: 'cards'; id: string } | { name: 'account' }
  | { name: 'lesson'; lesson: Lesson; practice: boolean }


/** Mascota propia: una ñ verde con ojos (sin imitar a ningún búho). */
function Mascot({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="mascot">
      <ellipse cx="50" cy="56" rx="42" ry="40" fill="#58cc02" />
      <ellipse cx="50" cy="88" rx="30" ry="8" fill="#46a302" opacity=".45" />
      <path d="M28 22 q11 -12 22 0 q11 12 22 0" fill="none" stroke="#ffc800" strokeWidth="9" strokeLinecap="round" />
      <circle cx="36" cy="48" r="11" fill="#fff" /><circle cx="64" cy="48" r="11" fill="#fff" />
      <circle cx="38" cy="50" r="5.5" fill="#3c3c3c" /><circle cx="62" cy="50" r="5.5" fill="#3c3c3c" />
      <circle cx="40" cy="48" r="1.8" fill="#fff" /><circle cx="64" cy="48" r="1.8" fill="#fff" />
      <ellipse cx="24" cy="64" rx="7" ry="4.5" fill="#ff9600" opacity=".65" />
      <ellipse cx="76" cy="64" rx="7" ry="4.5" fill="#ff9600" opacity=".65" />
      <path d="M38 68 q12 10 24 0" fill="none" stroke="#3c3c3c" strokeWidth="5" strokeLinecap="round" />
      <text x="50" y="90" textAnchor="middle" fontSize="26" fontWeight="900" fill="#fff">ñ</text>
    </svg>
  )
}
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d={d} fill="currentColor" /></svg>
)
const ICONS = {
  route: 'M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z',
  book: 'M18 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zM9 4h2v6l-1-.75L9 10z',
  cards: 'M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm3 3h10v2H7zm0 4h7v2H7z',
  user: 'M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4 0-8 2-8 5v1h16v-1c0-3-4-5-8-5z',
  flame: 'M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14a8 8 0 0 0 16 0C20 8 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z',
  gem: 'M12 2 2 9l10 13L22 9zm0 3.1L18.9 9H5.1zM12 18.6 6.2 11h11.6z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  lock: 'M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zm-6 9a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm3.1-9H8.9V6a3.1 3.1 0 0 1 6.2 0z',
  star: 'm12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z',
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(load)
  const [view, setView] = useState<View>({ name: 'home' })
  const [user, setUser] = useState<User | null>(null)
  const [sync, setSync] = useState<'local' | 'syncing' | 'saved' | 'offline'>(
    supabaseConfigured ? 'local' : 'local')
  const [syncNote, setSyncNote] = useState('')
  const progressRef = useRef(progress)
  progressRef.current = progress
  const hydratedFor = useRef<string | null>(null)
  const lastSaved = useRef('')

  useEffect(() => { localStorage.setItem('espolingo', JSON.stringify(progress)) }, [progress])

  // Sesión persistente: se recupera al recargar y se escucha cada cambio.
  useEffect(() => {
    if (!supabaseConfigured) return
    const { data } = supabase().auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (!session?.user) { hydratedFor.current = null; setSync('local'); setSyncNote('') }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Al iniciar sesión: cargar de Supabase y fusionar con lo local sin perder nada.
  useEffect(() => {
    if (!user || hydratedFor.current === user.id) return
    hydratedFor.current = user.id
    setSync('syncing')
    ;(async () => {
      try {
        const remote = await fetchProgress(user.id)
        const merged = remote
          ? mergeProgress(progressRef.current, asProgress(remote.progress))
          : { ...progressRef.current, updatedAt: new Date().toISOString() }
        lastSaved.current = JSON.stringify(merged)
        setProgress(merged)
        await saveProgress(user.id, merged)
        setSync('saved'); setSyncNote('')
      } catch (e) {
        hydratedFor.current = null
        setSync('offline'); setSyncNote(e instanceof Error ? e.message : 'Sin conexión')
      }
    })()
  }, [user])

  // Guardado con debounce tras cada cambio, con localStorage como caché.
  useEffect(() => {
    if (!user || hydratedFor.current !== user.id) return
    const json = JSON.stringify(progress)
    if (json === lastSaved.current) return
    setSync('syncing')
    const t = setTimeout(async () => {
      try {
        await saveProgress(user.id, progressRef.current)
        lastSaved.current = JSON.stringify(progressRef.current)
        setSync('saved'); setSyncNote('')
      } catch (e) {
        setSync('offline'); setSyncNote(e instanceof Error ? e.message : 'Sin conexión')
      }
    }, 1200)
    return () => clearTimeout(t)
  }, [progress, user])

  const touchStreak = (p: Progress): Progress => {
    const t = today()
    if (p.lastDay === t) return { ...p, updatedAt: new Date().toISOString() }
    const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10)
    return { ...p, lastDay: t, streak: p.lastDay === yesterday ? p.streak + 1 : 1, updatedAt: new Date().toISOString() }
  }

  const finishLesson = (lesson: Lesson, mistakes: number, practice: boolean) => {
    if (practice) { setProgress(p => touchStreak({ ...p, xp: p.xp + 5 })); return }
    setProgress(p => {
      const first = !p.completed.includes(lesson.id)
      const gained = first ? 20 + (mistakes === 0 ? 5 : 0) : 5
      return touchStreak({
        ...p, xp: p.xp + gained,
        completed: first ? [...p.completed, lesson.id] : p.completed,
      })
    })
  }

  const rateCard = (id: string, rating: number) => {
    const intervals = [0, 1, 3, 7]
    setProgress(p => {
      const prev = p.srs[id]?.interval ?? 0
      const interval = rating === 0 ? 0 : Math.max(intervals[rating], rating >= 2 ? prev * (rating === 2 ? 2 : 3) : 1)
      const due = new Date(Date.now() + interval * 864e5).toISOString().slice(0, 10)
      return touchStreak({ ...p, srs: { ...p.srs, [id]: { due, interval } } })
    })
  }

  const unlocked = (lesson: Lesson) => {
    const i = allLessons.findIndex(l => l.id === lesson.id)
    return i === 0 || progress.completed.includes(allLessons[i - 1].id) || progress.completed.includes(lesson.id)
  }
  const pct = Math.round(progress.completed.length / allLessons.length * 100)

  return (
    <div className="app">
      <header>
        <button className="brand" onClick={() => setView({ name: 'home' })}>
          <Mascot size={38} /> Espolingo <small>{VERSION}</small>
        </button>
        <div className="stats">
          <span className="pill pill-streak" title="Racha de días"><Icon d={ICONS.flame} />{progress.streak}</span>
          <span className="pill pill-xp" title="Puntos de experiencia"><Icon d={ICONS.gem} />{progress.xp}</span>
          <span className="pill pill-sync sync" title={syncNote || undefined}>{
            !supabaseConfigured ? 'Local'
            : !user ? 'Sin cuenta'
            : sync === 'syncing' ? 'Sincronizando…'
            : sync === 'offline' ? 'Sin conexión'
            : 'Guardado'}</span>
        </div>
      </header>

      {view.name === 'home' && (
        <main>
          <section className="hero">
            <div className="hero-mascot"><Mascot size={92} /><div className="bubble">¡Vamos a por la ñ perfecta!</div></div>
            <h1>Mejora tu español, lección a lección</h1>
            <p>Ortografía, acentuación, gramática, puntuación y vocabulario preciso. {user
              ? 'Tu progreso se sincroniza con tu cuenta en todos tus navegadores.'
              : supabaseConfigured
                ? 'Estás en modo local, sin cuenta: crea una en Cuenta para ver lo mismo en todos tus navegadores.'
                : 'Modo local, sin cuenta: tu progreso se guarda solo en este dispositivo.'}</p>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <p className="muted">{progress.completed.length} de {allLessons.length} lecciones · {pct} % de la ruta</p>
          </section>
          {units.map((unit, ui) => (
            <section key={unit.id} className="unit">
              <div className={`unit-band band-${ui % 6}`}>
                <h2>{unit.title}</h2>
                <p>{unit.description}</p>
              </div>
              <div className="path">
                {unit.lessons.map((lesson, li) => {
                  const done = progress.completed.includes(lesson.id)
                  const open = unlocked(lesson)
                  const current = open && !done
                  const offset = [0, -64, -92, -64, 0, 64, 92, 64][(ui * 3 + li) % 8]
                  return (
                    <div key={lesson.id} className="node-wrap" style={{ transform: `translateX(${offset}px)` }}>
                      {current && <span className="start-bubble">¡Empieza!</span>}
                      <button className={`node ${done ? 'done' : current ? 'current' : 'locked'}`} disabled={!open}
                        aria-label={`${lesson.title}. ${done ? 'Hecha' : open ? 'Empezar' : 'Bloqueada'}. ${lesson.goal}`}
                        onClick={() => setView({ name: 'lesson', lesson, practice: false })}>
                        <Icon d={done ? ICONS.check : open ? ICONS.star : ICONS.lock} />
                      </button>
                      <strong className="node-title">{lesson.title}</strong>
                      <span className="muted node-meta">{lesson.exercises.length} ejercicios · 20 XP</span>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </main>
      )}

      {view.name === 'guide' && (
        <main>
          <h1>Guía</h1>
          <p className="muted">Explicaciones claras con ejemplos. La práctica no consume corazones.</p>
          <div className="lessons">
            {guide.map(t => (
              <button key={t.id} className="lesson" onClick={() => setView({ name: 'topic', id: t.id })}>
                <strong>{t.title}</strong>
                <span className="muted">{t.body[0].slice(0, 90)}…</span>
              </button>
            ))}
          </div>
        </main>
      )}

      {view.name === 'topic' && (() => {
        const t = guide.find(g => g.id === view.id)!
        const lesson = allLessons.find(l => l.id === t.lessonId)!
        return (
          <main>
            <button className="back" onClick={() => setView({ name: 'guide' })}>← Guía</button>
            <h1>{t.title}</h1>
            {t.body.map((p, i) => <p key={i}>{p}</p>)}
            <div className="examples">{t.examples.map((e, i) => <span key={i}>{e}</span>)}</div>
            <button className="primary" onClick={() => setView({
              name: 'lesson', practice: true,
              lesson: { ...lesson, title: `Práctica: ${t.title}`, exercises: lesson.exercises.slice(0, 6) },
            })}>Practicar sin corazones</button>
          </main>
        )
      })()}

      {view.name === 'vocab' && (
        <main>
          <h1>Vocabulario</h1>
          <p className="muted">Tarjetas con repetición espaciada: las que fallas vuelven antes.</p>
          <div className="lessons">
            {vocab.map(t => {
              const due = t.cards.filter(c => !progress.srs[c.id] || progress.srs[c.id].due <= today()).length
              return (
                <button key={t.id} className="lesson" onClick={() => setView({ name: 'cards', id: t.id })}>
                  <strong>{t.title}</strong>
                  <span className="muted">{t.cards.length} tarjetas · {due} para repasar hoy</span>
                </button>
              )
            })}
          </div>
        </main>
      )}

      {view.name === 'cards' && (
        <Cards topicId={view.id} progress={progress} rate={rateCard}
          back={() => setView({ name: 'vocab' })} />
      )}

      {view.name === 'lesson' && (
        <Session lesson={view.lesson} practice={view.practice}
          onFinish={(mistakes) => finishLesson(view.lesson, mistakes, view.practice)}
          onExit={() => setView(view.practice ? { name: 'guide' } : { name: 'home' })} />
      )}

      {view.name === 'account' && (
        <Account user={user} sync={sync} syncNote={syncNote} />
      )}

      <nav>
        <button className={view.name === 'home' || view.name === 'lesson' ? 'active' : ''}
          onClick={() => setView({ name: 'home' })}><Icon d={ICONS.route} /><span>Ruta</span></button>
        <button className={view.name === 'guide' || view.name === 'topic' ? 'active' : ''}
          onClick={() => setView({ name: 'guide' })}><Icon d={ICONS.book} /><span>Guía</span></button>
        <button className={view.name === 'vocab' || view.name === 'cards' ? 'active' : ''}
          onClick={() => setView({ name: 'vocab' })}><Icon d={ICONS.cards} /><span>Vocabulario</span></button>
        <button className={view.name === 'account' ? 'active' : ''}
          onClick={() => setView({ name: 'account' })}><Icon d={ICONS.user} /><span>Cuenta</span></button>
      </nav>
    </div>
  )
}

function normalize(s: string, strictAccent: boolean) {
  let out = s.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!strictAccent) out = out.normalize('NFD').replace(/[̀-ͯ]/g, '')
  return out
}

function Session({ lesson, practice, onFinish, onExit }:
  { lesson: Lesson; practice: boolean; onFinish: (m: number) => void; onExit: () => void }) {
  const [i, setI] = useState(0)
  const [hearts, setHearts] = useState(5)
  const [mistakes, setMistakes] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [written, setWritten] = useState('')
  const [ordered, setOrdered] = useState<string[]>([])
  const [checked, setChecked] = useState<boolean | null>(null)
  const [done, setDone] = useState(false)
  const ex: Exercise = lesson.exercises[i]
  const shuffled = useMemo(
    () => ex?.kind === 'order' ? [...ex.words].sort(() => Math.random() - 0.5) : [],
    [i, lesson.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (done) return (
    <main className="center">
      <Mascot size={110} /><h1>¡Lección completada!</h1>
      <p>{mistakes === 0 ? 'Sin fallos. Bonus de 5 XP.' : `${mistakes} fallo${mistakes > 1 ? 's' : ''}.`}</p>
      <button className="primary" onClick={onExit}>Volver</button>
    </main>
  )
  if (!practice && hearts <= 0) return (
    <main className="center">
      <h1>Sin corazones</h1>
      <p>Has fallado cinco veces. Repasa la guía y repite la lección: así se fija.</p>
      <button className="primary" onClick={() => { setI(0); setHearts(5); setMistakes(0); setChecked(null); setPicked(null); setWritten(''); setOrdered([]) }}>Repetir lección</button>
      <button className="ghost" onClick={onExit}>Salir</button>
    </main>
  )

  const answerText = ex.kind === 'choice' ? ex.options[ex.answer] : ex.answer
  const canCheck = ex.kind === 'choice' ? picked !== null
    : ex.kind === 'write' ? written.trim() !== '' : ordered.length === ex.words.length

  const check = () => {
    const ok = ex.kind === 'choice' ? picked === answerText
      : ex.kind === 'write' ? normalize(written, ex.strictAccent !== false) === normalize(ex.answer, ex.strictAccent !== false)
      : ordered.join(' ') === ex.answer
    setChecked(ok)
    if (!ok) { setMistakes(m => m + 1); if (!practice) setHearts(h => h - 1) }
  }
  const next = () => {
    if (i + 1 >= lesson.exercises.length) { onFinish(mistakes); setDone(true); return }
    setI(i + 1); setChecked(null); setPicked(null); setWritten(''); setOrdered([])
  }

  return (
    <main>
      <div className="session-head">
        <button className="back" onClick={onExit}>← Salir</button>
        <div className="bar grow"><div style={{ width: `${i / lesson.exercises.length * 100}%` }} /></div>
        {!practice && <span className="hearts" aria-label={`${hearts} corazones`}>{'♥'.repeat(hearts)}{'♡'.repeat(5 - hearts)}</span>}
      </div>
      <p className="muted">{lesson.title} · {i + 1} de {lesson.exercises.length}</p>
      <h2 className="prompt">{ex.prompt}</h2>

      {ex.kind === 'choice' && (
        <div className="options">
          {ex.options.map(o => (
            <button key={o} disabled={checked !== null}
              className={`option ${picked === o ? 'picked' : ''} ${checked !== null && o === answerText ? 'right' : ''} ${checked === false && picked === o ? 'wrong' : ''}`}
              onClick={() => setPicked(o)}>{o}</button>
          ))}
        </div>
      )}
      {ex.kind === 'write' && (
        <>
          <input className="write" value={written} disabled={checked !== null} autoFocus
            placeholder="Escribe tu respuesta" onChange={e => setWritten(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && checked === null && canCheck) check() }} />
          <p className="muted">Se perdonan las mayúsculas{ex.strictAccent !== false ? ', pero la tilde cuenta: es lo que se practica.' : ' y las tildes en este ejercicio.'}</p>
        </>
      )}
      {ex.kind === 'order' && (
        <>
          <div className="ordered">{ordered.join(' ') || 'Toca las palabras en orden'}</div>
          <div className="chips">
            {shuffled.map((w, idx) => {
              const used = ordered.filter(x => x === w).length >= shuffled.filter(x => x === w).length
                && ordered.includes(w)
              return (
                <button key={idx} className="chip" disabled={checked !== null || used}
                  onClick={() => setOrdered([...ordered, w])}>{w}</button>
              )
            })}
          </div>
          {ordered.length > 0 && checked === null &&
            <button className="ghost" onClick={() => setOrdered(ordered.slice(0, -1))}>Quitar última</button>}
        </>
      )}

      {checked === null
        ? <button className="primary" disabled={!canCheck} onClick={check}>Comprobar</button>
        : (
          <div className={`feedback ${checked ? 'ok' : 'bad'}`}>
            <strong>{checked ? 'Correcto.' : `No: era «${answerText}».`}</strong>
            <p>{ex.explanation}</p>
            <button className="primary" onClick={next}>
              {i + 1 >= lesson.exercises.length ? 'Terminar' : 'Siguiente'}
            </button>
          </div>
        )}
    </main>
  )
}

function Cards({ topicId, progress, rate, back }:
  { topicId: string; progress: Progress; rate: (id: string, r: number) => void; back: () => void }) {
  const topic = vocab.find(t => t.id === topicId)!
  const queue = useMemo(() => {
    const due = topic.cards.filter(c => !progress.srs[c.id] || progress.srs[c.id].due <= today())
    return due.length ? due : topic.cards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId])
  const [i, setI] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const card = queue[i]

  if (!card) return (
    <main className="center">
      <h1>Repaso terminado</h1>
      <p>Las tarjetas volverán según cómo las hayas valorado.</p>
      <button className="primary" onClick={back}>Volver</button>
    </main>
  )
  return (
    <main>
      <button className="back" onClick={back}>← Vocabulario</button>
      <p className="muted">{topic.title} · {i + 1} de {queue.length}</p>
      <button className="card" onClick={() => setFlipped(!flipped)}>
        {!flipped
          ? <><strong>{card.word}</strong><span className="muted">Toca para ver el significado</span></>
          : <><strong>{card.word}</strong><span>{card.definition}</span><em>{card.example}</em></>}
      </button>
      {flipped && (
        <div className="ratings">
          {['Otra vez', 'Difícil', 'Bien', 'Fácil'].map((label, r) => (
            <button key={label} onClick={() => { rate(card.id, r); setFlipped(false); setI(i + 1) }}>{label}</button>
          ))}
        </div>
      )}
    </main>
  )
}


function Account({ user, sync, syncNote }:
  { user: User | null; sync: string; syncNote: string }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (!supabaseConfigured) return (
    <main>
      <h1>Cuenta</h1>
      <p>Modo local, sin cuenta: esta copia no tiene configurado Supabase
        (faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY), así que tu
        progreso se guarda solo en este dispositivo.</p>
    </main>
  )

  if (user) return (
    <main>
      <h1>Tu cuenta</h1>
      <p>Has iniciado sesión como <strong>{user.email}</strong>.</p>
      <p className="muted">Tu progreso se guarda en tu cuenta y se ve igual
        en todos tus navegadores. Estado: {
          sync === 'syncing' ? 'sincronizando…' : sync === 'offline' ? 'sin conexión' : 'guardado'}.</p>
      {syncNote && <p className="feedback bad">{syncNote}</p>}
      <button className="primary" disabled={busy} onClick={async () => {
        setBusy(true); await supabase().auth.signOut(); setBusy(false)
      }}>Cerrar sesión</button>
      <p className="muted">Al cerrar sesión vuelves a modo local en este
        navegador; tu cuenta y tu progreso guardado no se borran.</p>
    </main>
  )

  const submit = async () => {
    setBusy(true); setMsg('')
    try {
      if (mode === 'up') {
        const { data, error } = await supabase().auth.signUp({ email, password })
        if (error) throw error
        if (!data.session) setMsg('Cuenta creada. Revisa tu correo para confirmarla y luego inicia sesión.')
      } else {
        const { error } = await supabase().auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (e) {
      setMsg(friendlyError(e instanceof Error ? e.message : 'Algo ha fallado'))
    } finally { setBusy(false) }
  }

  return (
    <main>
      <h1>{mode === 'in' ? 'Iniciar sesión' : 'Crear cuenta'}</h1>
      <p className="muted">Con cuenta, tu progreso se sincroniza y ves lo
        mismo en todos tus navegadores. Sin cuenta sigues en modo local.</p>
      <label className="field">Correo
        <input className="write" type="email" autoComplete="email" value={email}
          onChange={e => setEmail(e.target.value)} placeholder="tu@correo.es" />
      </label>
      <label className="field">Contraseña
        <input className="write" type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          value={password} onChange={e => setPassword(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && email && password) void submit() }} />
      </label>
      {msg && <p className="feedback bad">{msg}</p>}
      <button className="primary" disabled={busy || !email || !password} onClick={() => void submit()}>
        {mode === 'in' ? 'Iniciar sesión' : 'Crear cuenta'}
      </button>
      <button className="ghost" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg('') }}>
        {mode === 'in' ? '¿No tienes cuenta? Créala' : '¿Ya tienes cuenta? Inicia sesión'}
      </button>
    </main>
  )
}
