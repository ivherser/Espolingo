# Espolingo

Aplicación web para mejorar el español de un hispanohablante, al estilo de
Deolingo pero con todo el contenido en español: ruta de lecciones cortas con
desbloqueo secuencial, ejercicios con corrección inmediata y explicación,
corazones, racha diaria, XP, guía de gramática con práctica sin corazones y
vocabulario con tarjetas de repetición espaciada.

## Contenido (v1.2)

- 6 unidades × 3 lecciones = 18 lecciones, 9 ejercicios por lección (162 en total).
- Temas: acentuación, ortografía (b/v, g/j, h, ll/y, c/s/z/x, mayúsculas),
  palabras que se confunden, puntuación, gramática y errores frecuentes.
- Guía con 16 temas explicados y práctica corta sin corazones.
- Vocabulario: 4 temas × 12 tarjetas con repetición espaciada
  (Otra vez / Difícil / Bien / Fácil).
- Cuentas con correo y contraseña (Supabase Auth) y progreso sincronizado:
  con la misma cuenta se ve lo mismo en todos los navegadores.

## Cuentas y sincronización

- Sin cuenta, la app funciona en modo local: el progreso se guarda solo en
  ese navegador (`localStorage`).
- Al crear cuenta o iniciar sesión, el progreso local se fusiona con el de
  la cuenta sin perder nada: lecciones completadas se unen, XP se queda con
  el mayor, racha con la del día más reciente y cada tarjeta con su repaso
  más avanzado. Después, cada cambio se guarda en Supabase con una pequeña
  espera (debounce) y `localStorage` queda como caché.
- La cabecera muestra el estado: Sin cuenta / Sincronizando… / Guardado /
  Sin conexión. Al cerrar sesión se vuelve a modo local sin borrar la cuenta.
- El progreso de cada usuario va en la tabla `espolingo_progress` con RLS:
  cada cuenta solo puede leer y escribir su propia fila.

## Puesta en marcha (Supabase + Vercel)

1. En Supabase, abre **SQL Editor** y ejecuta `supabase/schema.sql`
   (crea `espolingo_progress` con sus políticas; es idempotente).
2. En Vercel, en el proyecto de Espolingo, añade estas variables de entorno
   (los mismos nombres y valores que en tus otras webs, porque comparten
   proyecto de Supabase):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (la clave publicable/anon, nunca la secreta)
3. Vuelve a desplegar: las variables de Vite se fijan al compilar, así que
   sin redespliegue la web en vivo no las verá.
4. Registro inmediato o con confirmación: según la configuración de
   Supabase Auth, al crear cuenta puede llegar un correo de confirmación
   antes de poder iniciar sesión. Si quieres registro inmediato sin correo,
   desactívalo en Supabase → **Authentication → Providers → Email →
   Confirm email**.

## Cómo desplegar en Vercel

1. En Vercel, **Add New → Project** e importa el repositorio.
2. Vercel detecta Vite automáticamente: no hay que tocar comandos
   (`npm run build`, salida `dist`).
3. Añade las variables de entorno de arriba y despliega. Si el proyecto
   queda protegido con Vercel Authentication, desactívala en
   Settings → Deployment Protection para que sea público.
4. Sin variables de entorno la app sigue funcionando en modo local, sin
   cuenta, y lo dice claramente en la interfaz.

## Limitaciones

- Una sola ruta de nivel general.
- La sincronización es por guardado completo del progreso con fusión al
  iniciar sesión; si juegas a la vez en dos navegadores con la misma
  cuenta, gana el último guardado hasta el siguiente inicio de sesión.

## Desarrollo local

```bash
npm install
cp .env.example .env.local   # rellena URL y clave publicable
npm run dev
npm run build
```
