/* @shoe-part -function---var-b-document-getElementById--appBootMes */
(function(){var b=document.getElementById('appBootMessage');function show(){if(b&&document.getElementById('appBootMessage')===b)b.textContent='应用未能启动。请点重新打开；如果还不行，可从微信右上角菜单在系统浏览器打开。';}setTimeout(show,3500);window.addEventListener('error',show,false);}());
/* @shoe-end */
