import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, function (char) {
    const entities: Record<string, string> = {
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    };
    return entities[char];
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse(405, { error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("INVITE_FROM_EMAIL");
  const appUrl = Deno.env.get("APP_URL");
  const authorization = request.headers.get("Authorization");

  if (!supabaseUrl || !anonKey || !resendApiKey || !fromEmail || !appUrl || !authorization) {
    return jsonResponse(500, { error: "Thiếu cấu hình Edge Function hoặc phiên đăng nhập." });
  }

  let inviteId = "";
  try {
    const body = await request.json();
    inviteId = String(body.invite_id || "");
  } catch (_error) {
    return jsonResponse(400, { error: "Dữ liệu yêu cầu không hợp lệ." });
  }
  if (!inviteId) return jsonResponse(400, { error: "Thiếu invite_id." });

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("get_invite_email_payload", {
    p_invite_id: inviteId,
  }).maybeSingle();
  if (error || !data) return jsonResponse(403, { error: "Không có quyền gửi email cho lời mời này." });

  const roleName = data.invited_role === "lecturer" ? "giảng viên" : "thành viên";
  const safeProject = escapeHtml(data.project_name || "Đồ án Spider Web");
  const safeInviter = escapeHtml(data.inviter_name || "Một thành viên Spider Web");
  const safeRole = escapeHtml(roleName);
  const inviteUrl = appUrl.replace(/\/$/, "") + "/#/invited";

  const emailResponse = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [data.invited_email],
      subject: `Lời mời tham gia đồ án: ${data.project_name}`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.6;color:#172033"><h2>Bạn có lời mời trên Spider Web</h2><p>${safeInviter} đã mời bạn tham gia đồ án <strong>${safeProject}</strong> với vai trò ${safeRole}.</p><p>Đăng nhập Spider Web bằng đúng email nhận thư, sau đó mở mục <strong>Đồ án được mời</strong> để chấp nhận hoặc từ chối.</p><p><a href="${escapeHtml(inviteUrl)}">Mở Spider Web</a></p><p>Nếu bạn không mong đợi lời mời này, có thể bỏ qua email.</p></div>`,
    }),
  });

  if (!emailResponse.ok) {
    const detail = await emailResponse.text();
    return jsonResponse(502, { error: "Nhà cung cấp email từ chối gửi thư.", detail });
  }
  return jsonResponse(200, { sent: true });
});
