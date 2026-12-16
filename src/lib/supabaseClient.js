import { createClient } from '@supabase/supabase-js';

// Đọc cấu hình từ biến môi trường, không hard-code key thật trong code.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Chưa cấu hình .env thì web chạy chế độ demo cục bộ để nhóm vẫn demo được ngay.
export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseAnonKey && !supabaseUrl.includes('your-project-ref'),
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
