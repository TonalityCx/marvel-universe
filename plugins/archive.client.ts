import { createClient } from '@supabase/supabase-js'

export default defineNuxtPlugin(() => {
  const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
  const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey, {
    auth: { flowType: 'pkce' },
  }) : undefined
  void useArchive().init(supabase)
  return { provide: { supabase } }
})
