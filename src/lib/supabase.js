
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

console.log('Supabase diagnostic:', {
  urlLoaded: Boolean(url),
  keyLoaded: Boolean(key),
  mode: import.meta.env.MODE
})

export const db = url && key ? createClient(url, key) : null
