import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Sin variables de entorno la app sigue en modo local, sin cuenta. */
export const supabaseConfigured = Boolean(url && anonKey)

let client: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  if (!url || !anonKey) throw new Error('Supabase no está configurado')
  if (!client) client = createClient(url, anonKey)
  return client
}

export type { User }

export const friendlyError = (message: string): string => {
  if (/espolingo_progress|Could not find the table|relation .* does not exist/i.test(message))
    return 'La tabla espolingo_progress aún no existe en Supabase: hay que ejecutar supabase/schema.sql en el editor SQL.'
  if (/Invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.'
  if (/Email not confirmed/i.test(message)) return 'Tu correo aún no está confirmado: revisa tu bandeja de entrada.'
  if (/User already registered/i.test(message)) return 'Ese correo ya tiene cuenta: inicia sesión.'
  if (/Password should be at least/i.test(message)) return 'La contraseña debe tener al menos 6 caracteres.'
  if (/Failed to fetch|NetworkError/i.test(message)) return 'Sin conexión con Supabase.'
  return message
}

export interface RemoteProgress { progress: unknown; updated_at: string }

export async function fetchProgress(userId: string): Promise<RemoteProgress | null> {
  const { data, error } = await supabase()
    .from('espolingo_progress').select('progress,updated_at').eq('user_id', userId).maybeSingle()
  if (error) throw new Error(friendlyError(error.message))
  return data as RemoteProgress | null
}

export async function saveProgress(userId: string, progress: unknown): Promise<string> {
  const updated_at = new Date().toISOString()
  const { error } = await supabase()
    .from('espolingo_progress')
    .upsert({ user_id: userId, progress, updated_at }, { onConflict: 'user_id' })
  if (error) throw new Error(friendlyError(error.message))
  return updated_at
}
