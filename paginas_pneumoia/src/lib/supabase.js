import { createClient } from '@supabase/supabase-js';

// URL extraída da imagem do painel
const supabaseUrl = 'https://bzdrpvvbglcawqcuvlxg.supabase.co';
// Chave pública fornecida
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ6ZHJwdnZiZ2xjYXdxY3V2bHhnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY5MDI5MTEsImV4cCI6MjEwMjQ3ODkxMX0.2kSJbEilM5ezeGmhPW1V9_mWgvyi3o88NAMvWYqLuGM';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
