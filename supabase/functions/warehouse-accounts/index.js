// 店主管理库房账号。先用店主自己的登录核实身份，再用服务端权限建号；归属由数据库函数检查。
const origin = "https://syict001.github.io";
const email = (name) => "warehouse-prod." + name + "@accounts.invalid";

export function makeHandler({ api, serviceKey, fetcher = fetch }) {
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, apikey",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
  async function call(path, method, token, body) {
    const r = await fetcher(api + path, {
      method,
      headers: { apikey: serviceKey, Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!r.ok) throw Error("request_failed");
    return r.status === 204 ? null : r.json();
  }
  const service = (path, method, body) => call(path, method, serviceKey, body);
  const account = (owner, action, args = {}) =>
    service("/rest/v1/rpc/inventory_v3_wh_prod_account", "POST", { p_owner: owner, p_action: action, ...args });

  return async (req) => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return reply(405, { error: "unsupported_method" });
    if (!api || !serviceKey) return reply(503, { error: "unavailable" });
    const token = req.headers.get("Authorization")?.match(/^Bearer ([^\s]+)$/)?.[1];
    if (!token || token === serviceKey) return reply(401, { error: "sign_in_required" });
    let user;
    try {
      user = await call("/auth/v1/user", "GET", token);
    } catch {
      return reply(401, { error: "sign_in_required" });
    }
    if (!user?.id || user.is_anonymous === true || (user.app_metadata?.inventory_env ?? "prod") !== "prod")
      return reply(403, { error: "owner_required" });
    let body;
    try {
      const raw = await req.text();
      if (raw.length > 4096) return reply(413, { error: "invalid_request" });
      body = JSON.parse(raw);
    } catch {
      return reply(400, { error: "invalid_request" });
    }
    const action = body?.action,
      name = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "",
      password = body?.password;
    if (!["list", "create", "reset", "disable"].includes(action)) return reply(400, { error: "invalid_request" });
    if (action !== "list" && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)) return reply(400, { error: "invalid_username" });
    if (
      ["create", "reset"].includes(action) &&
      (typeof password !== "string" ||
        password.length < 12 ||
        new TextEncoder().encode(password).length > 72 ||
        password.trim() !== password)
    )
      return reply(400, { error: "invalid_password" });
    let list;
    try {
      list = await account(user.id, "list");
    } catch {
      return reply(403, { error: "owner_required" });
    }
    const args = { p_username: name };
    try {
      if (action === "list") return reply(200, list);
      if (action === "disable") return reply(200, await account(user.id, "disable", args));
      if (action === "reset") {
        const lock = await account(user.id, "begin_reset", args);
        await service("/auth/v1/admin/users/" + encodeURIComponent(lock.actor), "PUT", { password });
        return reply(200, await account(user.id, "finish_reset", { ...args, p_reset: lock.reset }));
      }
      const check = await account(user.id, "check", args);
      if (check?.error) return reply(400, { error: check.error });
      const actor = await service("/auth/v1/admin/users", "POST", {
        email: email(name),
        password,
        email_confirm: true,
        app_metadata: { inventory_env: "warehouse_prod" },
      });
      try {
        return reply(201, await account(user.id, "create", { ...args, p_actor: actor.id }));
      } catch (error) {
        // 没有登记成功的登录名不留下，否则这个用户名以后就用不了
        await service("/auth/v1/admin/users/" + encodeURIComponent(actor.id), "DELETE").catch(() => {});
        throw error;
      }
    } catch {
      // 重置到一半失败时账号保持锁定，不会自动恢复旧密码
      return reply(409, { error: "operation_not_completed" });
    }
  };
}

if (typeof Deno !== "undefined" && import.meta.main)
  Deno.serve(makeHandler({ api: Deno.env.get("SUPABASE_URL"), serviceKey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") }));
