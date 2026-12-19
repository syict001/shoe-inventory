/* @shoe-part completeCloudSignIn */
async function completeCloudSignIn(user){checkLoginDeadline();prefillShopSuppliers=await matchInitialShop(user.id);const exists=await V3Cloud.status();if(exists===false)newShopGate();else unlockGate(exists);showPasskeySetup(true)}


/* @shoe-end */
