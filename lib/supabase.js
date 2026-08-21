import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://dmhyvljdtswwnptyyeii.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtaHl2bGpkdHN3d25wdHl5ZWlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY5Njg4ODcsImV4cCI6MjEwMjU0NDg4N30.To5TrK7Bc0arlJV3im15GEkCFhotBvSfxOVCH6qi8Qo';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);