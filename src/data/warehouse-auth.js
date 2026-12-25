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
      }).catch(() => {
        throw Object.assign(Error("连不上服务器，请检查网络后再试。"), { offline: true });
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
          email: "warehouse-prod." + name + "@accounts.invalid",
          password,
        });
        bearer = session?.access_token;
        verifiedUid = session?.user?.id || "";
        if (!bearer || (await post("/rest/v1/rpc/inventory_v3_wh_prod_session", {}, bearer)) !== true)
          throw Error("denied");
      } catch (e) {
        if (bearer) await post("/auth/v1/logout?scope=local", {}, bearer).catch(() => {});
        if (e.offline) throw e;
        throw Error(e.status === 429 ? "尝试次数太多，请稍后重试。" : "用户名或密码不正确。可以勾「显示密码」核对。");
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
    async function rpc(name, args) {
      if (!["read", "ship_logistics", "evidence", "search_logistics"].includes(name)) throw Error("不支持的库房操作。");
      if (!token) throw Error("请重新登录。");
      try {
        return await post("/rest/v1/rpc/inventory_v3_wh_prod_" + name, args, token);
      } catch (error) {
        if ([401, 403].includes(error.status)) {
          await logout();
          throw Error("库房账号已退出，请重新登录。");
        }
        throw error;
      }
    }
    const usageLogin = () => (token && appearanceUid ? { who: appearanceUid, token } : null);
    return { login, logout, rpc, usageLogin, active: () => !!token, appearanceUid: () => (token ? appearanceUid : "") };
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
