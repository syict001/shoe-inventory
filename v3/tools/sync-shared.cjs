'use strict';
// Keep the previous developer command working during the directory migration.
const {build, run}=require('../../tools/build-pages.cjs');
if(require.main===module)run(process.argv[2]);
module.exports={bundle:(_oldHtml,entry)=>build(entry)};
