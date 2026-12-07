// config.js
// Supabase 前端配置（Publishable Key，可安全暴露在浏览器端）
// 严禁把 service_role key 或数据库密码写进这个文件。

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://ahixsqrvjhnehuwfkeax.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_SkDabtN1lv0KFOuh5vEySQ_kYHUzZZZ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'kuolie-auth',
  },
});

export default supabase;