import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vendor = path.join(root, 'vendor');
fs.mkdirSync(vendor, {recursive:true});
const require = createRequire(import.meta.url);
const pdfRoot = path.dirname(require.resolve('pdfjs-dist/package.json'));
const pdfOut = path.join(vendor,'pdfjs');
fs.mkdirSync(pdfOut,{recursive:true});
for (const file of ['pdf.min.mjs','pdf.worker.min.mjs','pdf.renderer.min.mjs']) {
  const source = path.join(pdfRoot,'build',file);
  if (fs.existsSync(source)) fs.copyFileSync(source,path.join(pdfOut,file));
}
for (const dir of ['cmaps','standard_fonts','wasm']) {
  if(fs.existsSync(path.join(pdfRoot,dir))) fs.cpSync(path.join(pdfRoot,dir),path.join(pdfOut,dir),{recursive:true});
}
fs.copyFileSync(path.join(pdfRoot,'LICENSE'),path.join(pdfOut,'LICENSE'));
const markedRoot = path.dirname(require.resolve('marked/package.json'));
fs.copyFileSync(path.join(markedRoot,'lib','marked.esm.js'),path.join(vendor,'marked.mjs'));
fs.copyFileSync(path.join(markedRoot,'LICENSE.md'),path.join(vendor,'MARKED_LICENSE.md'));
console.log('Prepared local PDF.js and Markdown assets. No CDN is used by the app.');
