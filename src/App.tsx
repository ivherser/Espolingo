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
const VERSION = 'v1.2'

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
          <span className="brand-mark">ñ</span> Espolingo <small>{VERSION}</small>
        </button>
        <div className="stats">
          <span title="Racha de días">{progress.streak} días</span>
          <span title="Puntos de experiencia">{progress.xp} XP</span>
          <span className="sync" title={syncNote || undefined}>{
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
            <h1>Mejora tu español, lección a lección</h1>
            <p>Ortografía, acentuación, gramática, puntuación y vocabulario preciso. {user
              ? 'Tu progreso se sincroniza con tu cuenta en todos tus navegadores.'
              : supabaseConfigured
                ? 'Estás en modo local, sin cuenta: crea una en Cuenta para ver lo mismo en todos tus navegadores.'
                : 'Modo local, sin cuenta: tu progreso se guarda solo en este dispositivo.'}</p>
            <div className="bar"><div style={{ width: `${pct}%` }} /></div>
            <p className="muted">{progress.completed.length} de {allLessons.length} lecciones · {pct} % de la ruta</p>
          </section>
          {units.map(unit => (
            <section key={unit.id} className="unit">
              <h2>{unit.title}</h2>
              <p className="muted">{unit.description}</p>
              <div className="lessons">
                {unit.lessons.map(lesson => {
                  const done = progress.completed.includes(lesson.id)
                  const open = unlocked(lesson)
                  return (
                    <button key={lesson.id} className={`lesson ${done ? 'done' : ''}`} disabled={!open}
                      onClick={() => setView({ name: 'lesson', lesson, practice: false })}>
                      <span className="lesson-state">{done ? 'Hecha' : open ? 'Empezar' : 'Bloqueada'}</span>
                      <strong>{lesson.title}</strong>
                      <span className="muted">{lesson.goal}</span>
                      <span className="muted">{lesson.exercises.length} ejercicios · 20 XP</span>
                    </button>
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
          onClick={() => setView({ name: 'home' })}>Ruta</button>
        <button className={view.name === 'guide' || view.name === 'topic' ? 'active' : ''}
          onClick={() => setView({ name: 'guide' })}>Guía</button>
        <button className={view.name === 'vocab' || view.name === 'cards' ? 'active' : ''}
          onClick={() => setView({ name: 'vocab' })}>Vocabulario</button>
        <button className={view.name === 'account' ? 'active' : ''}
          onClick={() => setView({ name: 'account' })}>Cuenta</button>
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
      <h1>Lección completada</h1>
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
