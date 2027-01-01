# Espolingo

Aplicación web para mejorar el español de un hispanohablante, al estilo de
Deolingo pero con todo el contenido en español: ruta de lecciones cortas con
desbloqueo secuencial, ejercicios con corrección inmediata y explicación,
corazones, racha diaria, XP, guía de gramática con práctica sin corazones y
vocabulario con tarjetas de repetición espaciada.

## Contenido (v1.1)

- 6 unidades × 3 lecciones = 18 lecciones, 9 ejercicios por lección (162 en total).
- Temas: acentuación, ortografía (b/v, g/j, h, ll/y, c/s/z/x, mayúsculas),
  palabras que se confunden, puntuación, gramática y errores frecuentes.
- Guía con 16 temas explicados y práctica corta sin corazones.
- Vocabulario: 4 temas × 12 tarjetas con repetición espaciada
  (Otra vez / Difícil / Bien / Fácil).

## Cómo desplegar en Vercel

1. Crea el repositorio `espolingo` en GitHub y sube este código
   (o da acceso a Muse al repo para abrir la primera PR).
2. En Vercel, **Add New → Project** e importa el repositorio.
3. Vercel detecta Vite automáticamente: no hay que tocar comandos
   (`npm run build`, salida `dist`).
4. No hacen falta variables de entorno en esta fase: no hay Supabase ni login.
5. Despliega. Si el proyecto queda protegido con Vercel Authentication,
   desactívala en Settings → Deployment Protection para que sea público.

## Limitaciones de esta fase

- Sin cuenta ni servidor: el progreso (lecciones, XP, racha y repaso de
  tarjetas) se guarda en `localStorage`, solo en el dispositivo y navegador
  donde se juega. Si se borran los datos del navegador, se pierde.
- Una sola ruta de nivel general; niveles y sincronización entre dispositivos
  quedan para una fase posterior con Supabase.

## Desarrollo local

```bash
npm install
npm run dev
npm run build
```
