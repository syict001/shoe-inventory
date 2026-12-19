/* @shoe-part authGate */
function authGate(){
 exitTestOwner();
 delete document.body.dataset.warehouse;warehouseSnapshot=null;warehouseGuest=true;void warehouseAuth.logout();
 cancelLoginDeadlineTimer();showPasskeySetup(false);V3Cloud.clear();V3Visit.hide();mode="gate";
 resetNavigation();d=null;nav.hidden=true;document.getElementById("account").hidden=true;
 document.getElementById("cloudStatus").textContent="";V3Demo.clear();
 const entry=new URL(location.href).searchParams.get("entry");
 if(entry==="warehouse"){warehouseLogin();return;}
 testOwnerGate();
}

/* @shoe-end */
