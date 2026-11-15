import { createClient } from '@supabase/supabase-js';

// Clave publicable: los permisos se verifican en Supabase mediante RLS.
export const supabase = createClient(
  'https://elbrgstkxvmkntqocuwz.supabase.co',
  'sb_publishable_ValHJRz6crw9Ph1gV7Iqzg_qZAKiCKp',
);
