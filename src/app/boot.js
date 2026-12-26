"use strict";

if (window.__bailingSplitState === "starting")
  window.__bailingStartTestApp = () => {
    const link = location.hash; // 从邮件链接进来的先办完那件事
    authGate();
    initTestInterface();
    usage.start();
    if (!link) void startRemembered();
  };
