"use strict";

const warehouseAuth = (() => {
  function makeWarehouseAuth({ url, key, request = fetch }) {
    let token = "",
      appearanceUid = "";
    async function post(path, body, bearer = "") {
      const response = await request(url + path, {
        method: "POST",
        headers: {
          apikey: key,
          "Content-Type": "application/json",
          ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
      });
      if (!response.ok) throw Object.assign(new Error("库房请求未通过"), { status: response.status });
      return response.status === 204 ? null : response.json();
    }
    async function login(username, password) {
      const name = username.trim().toLowerCase();
      if (!name || !password) throw Error("请输入用户名和密码。");
      if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(name)) throw Error("用户名或密码不正确。");
      token = "";
      appearanceUid = "";
      let bearer = "",
        verifiedUid = "";
      try {
        const session = await post("/auth/v1/token?grant_type=password", {
          email: "warehouse-test." + name + "@accounts.invalid",
          password,
        });
        bearer = session?.access_token;
        verifiedUid = session?.user?.id || "";
        if (!bearer || (await post("/rest/v1/rpc/inventory_v3_warehouse_test_session", {}, bearer)) !== true)
          throw Error("denied");
      } catch (e) {
        if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
        throw Error(e.status === 429 ? "尝试次数太多，请稍后重试。" : "无法登录，请核对账号和密码。");
      }
      token = bearer;
      appearanceUid = verifiedUid;
    }
    async function logout() {
      const bearer = token;
      token = "";
      appearanceUid = "";
      if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
    }
    async function rpc(name, args, guest = false) {
      if (
        !["read", "ship", "ship_evidence", "ship_logistics", "evidence", "tracking", "search_logistics"].includes(name)
      )
        throw Error("不支持的库房操作。");
      if (guest) {
        if (!["read", "ship", "ship_logistics", "evidence", "search_logistics"].includes(name))
          throw Error("请使用库房账号登录。");
        const safe = { read: "read_display", evidence: "display_evidence", search_logistics: "display_search" };
        return post("/rest/v1/rpc/inventory_v3_guest_warehouse_" + (safe[name] || name), args);
      }
      if (!token) throw Error("请重新登录。");
      try {
        return await post("/rest/v1/rpc/inventory_v3_warehouse_test_" + name, args, token);
      } catch (error) {
        if ([401, 403].includes(error.status)) {
          await logout();
          throw Error("库房账号已退出，请重新登录。");
        }
        throw error;
      }
    }
    return { login, logout, rpc, appearanceUid: () => (token ? appearanceUid : "") };
  }

  return makeWarehouseAuth({
    url: "https://pswtuqtasfkthpahyudq.supabase.co",
    key: "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S",
  });
})();

const warehouseLogisticsFields = [
  ["carrier", "物流公司", 80],
  ["tracking_no", "物流单号", 80],
  ["freight_fen", "实际运费（元）", 11, "decimal"],
  ["courier_name", "快递员姓名", 60],
  ["courier_phone", "快递员电话", 40, "tel"],
];

const testOwnerApiUrl = "https://pswtuqtasfkthpahyudq.supabase.co",
  testOwnerApiKey = "sb_publishable_ZskWXyC_UcCShIikoFM2lw_eOezP87S";

let testOwnerToken = "",
  testOwnerLoginLock = false;

// 正式账套、临时试用或免登录体验
const callTestWarehouseOwner = makeWarehouseOwnerApi({
  url: testOwnerApiUrl,
  key: testOwnerApiKey,
  getAccessToken: () => testOwnerToken,
});
