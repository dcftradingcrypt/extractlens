import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const port=Number(process.env.EXTRACTLENS_PORT||4174);
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.pdf':'application/pdf','.md':'text/plain; charset=utf-8','.json':'application/json; charset=utf-8','.bcmap':'application/octet-stream','.pfb':'application/octet-stream','.ttf':'font/ttf','.wasm':'application/wasm','.svg':'image/svg+xml'};
const allowed=new Set(['index.html','LICENSE','THIRD_PARTY_NOTICES.md']);
const publicDirs=new Set(['src','web','vendor','examples']);
http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
 let relative;
 try{relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400);res.end('Bad path');return;}
 if(relative.split('/').some(s=>s==='..'||s.startsWith('.'))||(!allowed.has(relative)&&!publicDirs.has(relative.split('/')[0]))){res.writeHead(404);res.end('Not found');return;}
 const file=path.resolve(root,relative);
 if(!file.startsWith(root+path.sep)){res.writeHead(404);res.end('Not found');return;}
 try{const info=fs.lstatSync(file);if(!info.isFile()||info.isSymbolicLink())throw new Error();res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);}catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`ExtractLens: http://127.0.0.1:${port}/`));
