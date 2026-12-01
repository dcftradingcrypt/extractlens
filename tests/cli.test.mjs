import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const cli=path.join(root,'bin','extractlens.mjs');
function run(args){
 return new Promise((resolve,reject)=>{
   const child=spawn(process.execPath,[cli,...args],{cwd:root,windowsHide:true});
   let stdout='',stderr='';
   child.stdout.on('data',data=>stdout+=data);child.stderr.on('data',data=>stderr+=data);
   child.on('error',reject);child.on('close',code=>resolve({code,stdout,stderr}));
 });
}
const pair=['check','examples/demo.pdf','examples/demo.md'];

test('CLI emits valid complete JSON and separate exit-code gates from real PDF Buffer input',async()=>{
 const result=await run([...pair,'--format','json','--fail-on','numbers']);
 assert.equal(result.code,1,result.stderr);
 const bundle=JSON.parse(result.stdout);
 assert.equal(bundle.kind,'extractlens-review');
 assert.ok(bundle.analysis.findings.some(f=>f.kind==='number'&&f.sourceText==='842'));
 assert.equal(bundle.analysis.summary.unverifiedPages,1);
 assert.match(bundle.binding.sourceSha256,/^[a-f0-9]{64}$/);
 const complete=await run(['check','examples/demo.pdf','examples/demo-complete.md','--fail-on','numbers']);
 assert.equal(complete.code,0,complete.stderr);
 assert.match(complete.stdout,/Unverified pages: 1/);
 const scan=await run(['check','examples/scanned.pdf','examples/scanned.md','--fail-on','unverified']);
 assert.equal(scan.code,1,scan.stderr);
});

test('CLI review restoration, safe HTML export and overwrite protection form a usable workflow',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'extractlens-cli-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const jsonFile=path.join(temp,'review.json');
 const htmlFile=path.join(temp,'review.html');
 const created=await run([...pair,'--format','json','--output',jsonFile]);
 assert.equal(created.code,0,created.stderr);assert.equal(created.stdout,'');
 const bundle=JSON.parse(await fs.readFile(jsonFile,'utf8'));
 const id=bundle.analysis.findings.find(f=>f.sourceText==='842').id;
 bundle.reviews[id]={status:'ignored',reason:'<img src=x onerror=alert(1)> inspected'};
 await fs.writeFile(jsonFile,JSON.stringify(bundle));
 const exported=await run([...pair,'--reviews',jsonFile,'--format','html','--output',htmlFile]);
 assert.equal(exported.code,0,exported.stderr);
 const html=await fs.readFile(htmlFile,'utf8');
 assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt; inspected'));
 assert.ok(!html.includes('<img src=x'));
 const overwrite=await run([...pair,'--format','html','--output',htmlFile]);
 assert.equal(overwrite.code,2);assert.match(overwrite.stderr,/already exists/i);
 assert.equal(await fs.readFile(htmlFile,'utf8'),html);
 const forced=await run([...pair,'--format','html','--output',htmlFile,'--force']);
 assert.equal(forced.code,0,forced.stderr);
 const other=await run(['check','examples/demo.pdf','examples/demo-complete.md','--reviews',jsonFile]);
 assert.equal(other.code,2);assert.match(other.stderr,/different inputs/i);
});

test('CLI refuses input overwrites, bad UTF-8, unknown flags, and invalid PDF files',async t=>{
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'extractlens-input-'));
 t.after(()=>fs.rm(temp,{recursive:true,force:true}));
 const markdown=path.join(temp,'original.md');
 const original=await fs.readFile(path.join(root,'examples/demo.md'));
 await fs.writeFile(markdown,original);
 const overwrite=await run(['check','examples/demo.pdf',markdown,'--output',markdown,'--force']);
 assert.equal(overwrite.code,2);assert.match(overwrite.stderr,/cannot replace an input/i);
 assert.deepEqual(await fs.readFile(markdown),original);
 await fs.writeFile(markdown,Buffer.from([0xff,0xfe,0x61]));
 const invalid=await run(['check','examples/demo.pdf',markdown]);
 assert.equal(invalid.code,2);assert.match(invalid.stderr,/UTF-8/);
 const unknown=await run([...pair,'--accuracy','100']);
 assert.equal(unknown.code,2);assert.match(unknown.stderr,/Unknown option/);
 const broken=await run(['check','examples/malformed.pdf','examples/demo.md']);
 assert.equal(broken.code,2);assert.equal(broken.stdout,'');
});
