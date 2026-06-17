import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://rjzxredxxfbkrlmuyabb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJqenhyZWR4eGZia3JsbXV5YWJiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2ODgxODMsImV4cCI6MjA5NzI2NDE4M30.yqknzTsT5_8ra83zaMsWvDbMSLdV0EkNWE_2gOVHVFA';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
