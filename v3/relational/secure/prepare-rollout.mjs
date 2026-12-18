import {buildPage} from './page.mjs';
import {schemaSQL} from './schema.mjs';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export async function writeCandidates(directory){
 for(const environment of ['test','prod']) {
   await writeFile(join(directory,environment+'.sql'),schemaSQL(environment));
   await writeFile(join(directory,environment+'.html'),await buildPage(environment));
 }
}
if(process.argv[2])await writeCandidates(process.argv[2]);
