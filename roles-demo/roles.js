"use strict";
const role=new URLSearchParams(location.search).get("role");
location.replace("../v3-test/?entry="+(role==="owner"?"owner":"warehouse"));
