import fs from 'node:fs';
import path from 'node:path';
const assets={};
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else assets['/'+f.slice(4)]=fs.readFileSync(f).toString('base64');}}
walk('web');
fs.mkdirSync('dist/server',{recursive:true});
fs.writeFileSync('dist/server/index.js','const ASSETS = '+JSON.stringify(assets)+';\n'+fs.readFileSync('server/worker.js','utf8'));
