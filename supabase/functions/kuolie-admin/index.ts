import { createClient } from "npm:@supabase/supabase-js@2";

const ADMIN_ID = "ed0e0a0e-21c7-4ca3-950f-78416c8099cf";
const cors = {
  "Access-Control-Allow-Origin": "https://kuolie.netlify.app",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function keyFromEnv(name: string, legacy: string) {
  try {
    const keys = JSON.parse(Deno.env.get(name) ?? "{}");
    if (keys.default) return keys.default;
  } catch { /* legacy key fallback */ }
  return Deno.env.get(legacy) ?? "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "需要登录" }, 401);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const publishable = keyFromEnv("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const secret = keyFromEnv("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !publishable || !secret) return json({ error: "后台服务配置不完整" }, 500);

  const caller = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await caller.auth.getUser(token);
  if (authError || authData.user?.id !== ADMIN_ID) return json({ error: "无管理员权限" }, 403);

  const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "无效请求" }, 400); }
  const action = String(body.action ?? "");
  const targetId = typeof body.userId === "string" ? body.userId : null;
  const log = async (name: string, target: string | null, details: Record<string, unknown> = {}) => {
    const { error } = await admin.from("admin_logs").insert({ actor_id: ADMIN_ID, action: name, target_user_id: target, details });
    if (error) console.error("admin log write failed", error.message);
  };

  try {
    if (action === "dashboard") {
      const [users, profiles, reports, logs] = await Promise.all([
        admin.auth.admin.listUsers({ page: 1, perPage: 500 }),
        admin.from("profiles").select("id", { count: "exact", head: true }).eq("is_public", true),
        admin.from("reports").select("id", { count: "exact", head: true }).eq("status", "pending"),
        admin.from("admin_logs").select("id", { count: "exact", head: true }).gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString()),
      ]);
      if (users.error) throw users.error;
      return json({ users: users.data.users.length, profiles: profiles.count ?? 0, reports: reports.count ?? 0, actions: logs.count ?? 0 });
    }
    if (action === "users") {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 500 });
      if (error) throw error;
      const ids = data.users.map(u => u.id);
      const { data: profiles, error: pErr } = ids.length
        ? await admin.from("profiles").select("id,nickname,created_at,is_public").in("id", ids)
        : { data: [], error: null };
      if (pErr) throw pErr;
      const byId = new Map((profiles ?? []).map(p => [p.id, p]));
      return json({ users: data.users.map(u => ({ id: u.id, email: u.email, created_at: u.created_at, banned_until: u.banned_until ?? null, profile: byId.get(u.id) ?? null })) });
    }
    if (action === "reports") {
      const { data, error } = await admin.from("reports").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return json({ reports: data ?? [] });
    }
    if (action === "logs") {
      const { data, error } = await admin.from("admin_logs").select("id,action,target_user_id,details,created_at").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return json({ logs: data ?? [] });
    }
    if (["hide_profile", "delete_profile"].includes(action)) {
      if (!targetId || targetId === ADMIN_ID) return json({ error: "目标账号无效" }, 400);
      const result = action === "hide_profile"
        ? await admin.from("profiles").update({ is_public: false }).eq("id", targetId)
        : await admin.from("profiles").delete().eq("id", targetId);
      if (result.error) throw result.error;
      await log(action, targetId);
      return json({ ok: true });
    }
    if (["ban_user", "unban_user"].includes(action)) {
      if (!targetId || targetId === ADMIN_ID) return json({ error: "目标账号无效" }, 400);
      const { error } = await admin.auth.admin.updateUserById(targetId, { ban_duration: action === "ban_user" ? "720h" : "none" });
      if (error) throw error;
      await log(action, targetId, { duration: action === "ban_user" ? "30 days" : "none" });
      return json({ ok: true });
    }
    if (action === "send_reset") {
      if (!targetId || targetId === ADMIN_ID) return json({ error: "目标账号无效" }, 400);
      const { data: target, error: getErr } = await admin.auth.admin.getUserById(targetId);
      if (getErr || !target.user?.email) throw getErr ?? new Error("用户邮箱不存在");
      const { error } = await admin.auth.resetPasswordForEmail(target.user.email, { redirectTo: "https://kuolie.netlify.app/" });
      if (error) throw error;
      await log("send_password_reset", targetId);
      return json({ ok: true });
    }
    if (action === "resolve_report") {
      const reportId = String(body.reportId ?? "");
      const status = String(body.status ?? "");
      if (!reportId || !["reviewed", "dismissed", "actioned"].includes(status)) return json({ error: "举报参数无效" }, 400);
      const { error } = await admin.from("reports").update({ status, resolved_at: new Date().toISOString() }).eq("id", reportId);
      if (error) throw error;
      await log("resolve_report", null, { reportId, status });
      return json({ ok: true });
    }
    return json({ error: "不支持的操作" }, 400);
  } catch (err) {
    console.error("admin action failed", err);
    return json({ error: err instanceof Error ? err.message : "后台操作失败" }, 500);
  }
});
