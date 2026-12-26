"use strict";

if (window.__bailingSplitState === "starting")
  window.__bailingStartTestApp = () => {
    authGate();
    initTestInterface();
    usage.start();
  };
