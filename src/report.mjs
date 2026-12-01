/** Portable reports intentionally contain excerpts. They are not anonymized. */
const VERSION='0.1.0';
const MAX_FINDINGS=20000;
const STATES=new Set(['open','checked','ignored']);
const KINDS=new Set(['number','text','ambiguous','unverified']);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&(Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function text(value,name,max=200000){if(typeof value!=='string'||value.length>max)throw new Error(`Invalid ${name}.`);return value;}
function integer(value,name,min=0,max=10000000){if(!Number.isSafeInteger(value)||value<min||value>max)throw new Error(`Invalid ${name}.`);return value;}
function canonical(value,depth=0){
 if(depth>32)throw new Error('Report data is nested too deeply.');
 if(value===null||typeof value==='string'||typeof value==='boolean')return value;
 if(typeof value==='number'&&Number.isFinite(value))return value;
 if(Array.isArray(value)){if(value.length>100000)throw new Error('Report array exceeds its size limit.');return value.map(v=>canonical(v,depth+1));}
 if(plain(value)){const keys=Object.keys(value);if(keys.length>MAX_FINDINGS)throw new Error('Report object exceeds its size limit.');const out=Object.create(null);for(const key of keys.sort()){if(['__proto__','prototype','constructor'].includes(key))throw new Error('Invalid report key.');out[key]=canonical(value[key],depth+1);}return out;}
 throw new Error('Report data must contain only JSON values.');
}
function normalizedResult(result){
 if(!plain(result)||result.schemaVersion!==1||!plain(result.source)||!plain(result.target)||!plain(result.summary)||!Array.isArray(result.pages)||!Array.isArray(result.findings))throw new Error('Invalid ExtractLens analysis.');
 if(result.findings.length>MAX_FINDINGS||result.pages.length>100)throw new Error('Report exceeds its size limit.');
 const clean=JSON.parse(JSON.stringify(canonical(result)));
 for(const side of [clean.source,clean.target]){text(side.name,'document name',512);if(!/^[a-f0-9]{64}$/i.test(side.sha256||''))throw new Error('Both exact input SHA-256 fingerprints are required for saving a review.');}
 integer(clean.source.pageCount,'source page count',1,100);
 if(!plain(clean.tool))throw new Error('Invalid analysis engine.');
 text(clean.tool.name,'tool name',100);text(clean.tool.version,'engine version',100);
 for(const key of ['sourceTokens','matchedTokens','unmatchedTokens','numericTokens','unmatchedNumericTokens','ambiguousNumericTokens','unverifiedPages','excludedTokens','findings'])integer(clean.summary[key],`summary ${key}`);
 if(clean.summary.matchedTokens+clean.summary.unmatchedTokens!==clean.summary.sourceTokens||clean.summary.unmatchedNumericTokens>clean.summary.unmatchedTokens||clean.summary.ambiguousNumericTokens>clean.summary.unmatchedNumericTokens||clean.summary.findings!==clean.findings.length)throw new Error('Inconsistent analysis totals.');
 const pageNumbers=new Set();
 for(const page of clean.pages){
   if(!plain(page)||!['text','no-text','error','excluded'].includes(page.status))throw new Error('Invalid page status.');
   integer(page.number,'page number',1,100);if(pageNumbers.has(page.number))throw new Error('Duplicate page number.');pageNumbers.add(page.number);
   for(const key of ['sourceTokens','matchedTokens','unmatchedTokens','unmatchedNumericTokens','findings'])integer(page[key],`page ${key}`);
 }
 const ids=new Set();
 for(const f of clean.findings){
   if(!plain(f)||!KINDS.has(f.kind)||!['review','info'].includes(f.severity))throw new Error('Invalid finding.');
   text(f.id,'finding identifier',160);if(!f.id||ids.has(f.id))throw new Error('Finding identifiers must be unique.');ids.add(f.id);
   text(f.sourceText,'source excerpt');text(f.reason,'finding reason',5000);
   if(f.targetText!=null)text(f.targetText,'target excerpt');
   if(f.page!=null)integer(f.page,'page',1,100);
   if(f.targetLine!=null)integer(f.targetLine,'target line',1,1000000);
 }
 return clean;
}
function binding(result){
 return {sourceSha256:result.source.sha256.toLowerCase(),targetSha256:result.target.sha256.toLowerCase(),engineVersion:result.tool?.version||VERSION,options:canonical(result.options||{}),findingIds:result.findings.map(f=>f.id)};
}
function normalizeReviews(value,ids){
 if(!plain(value)||Object.keys(value).length>MAX_FINDINGS)throw new Error('Review decisions must be an object.');
 const out=Object.create(null);
 for(const [id,entry] of Object.entries(value)){
   if(!ids.has(id))throw new Error('A saved decision refers to a finding that is not in this analysis.');
   if(!plain(entry)||!STATES.has(entry.status))throw new Error('A saved decision has an invalid state.');
   const reason=text(entry.reason??'','review reason',1000).trim();
   if(entry.status==='ignored'&&!reason)throw new Error('Ignored findings need a reason.');
   out[id]={status:entry.status,reason};
 }
 return out;
}
export function createReviewBundle(result,reviews={}){
 const analysis=normalizedResult(result);
 return {schemaVersion:1,kind:'extractlens-review',binding:binding(analysis),analysis,reviews:normalizeReviews(reviews,new Set(analysis.findings.map(f=>f.id)))};
}
export function exportJSON(result,reviews={}){return JSON.stringify(createReviewBundle(result,reviews),null,2)+'\n';}
export function validateReviewBundle(bundle,result){
 const analysis=normalizedResult(result);
 if(!plain(bundle)||bundle.schemaVersion!==1||bundle.kind!=='extractlens-review'||!plain(bundle.binding))throw new Error('Choose an ExtractLens review JSON file.');
 if(JSON.stringify(canonical(bundle.binding))!==JSON.stringify(canonical(binding(analysis))))throw new Error('This review belongs to different inputs, options, or an analysis engine version. Run the original pair with the same options.');
 return normalizeReviews(bundle.reviews,new Set(analysis.findings.map(f=>f.id)));
}

export function renderHTMLReport(result,reviews={}){
 const bundle=createReviewBundle(result,reviews), r=bundle.analysis, s=r.summary;
 const decisions=bundle.reviews;
 const counts={open:0,checked:0,ignored:0};
 for(const f of r.findings)counts[decisions[f.id]?.status||'open']++;
 const rows=r.findings.map(f=>{
   const decision=decisions[f.id]||{status:'open',reason:''};
   return `<article class="finding"><header><span class="pill ${esc(f.kind)}">${esc(f.kind)}</span><strong>${f.page?`Page ${f.page}`:'Document'}</strong><span class="state">${esc(decision.status)}</span></header><p>${esc(f.reason)}</p>${f.sourceText?`<h3>Source text layer</h3><pre>${esc(f.sourceText)}</pre>`:''}${f.targetText?`<h3>Nearby Markdown${f.targetLine?` · line ${f.targetLine}`:''}</h3><pre>${esc(f.targetText)}</pre>`:''}${decision.reason?`<p class="note"><strong>Review note:</strong> ${esc(decision.reason)}</p>`:''}</article>`;
 }).join('\n');
 const pages=r.pages.map(p=>`<tr><td>${esc(p.number)}</td><td>${esc(p.status)}</td><td>${esc(p.sourceTokens)}</td><td>${esc(p.matchedTokens)}</td><td>${esc(p.unmatchedTokens)}</td></tr>`).join('');
 return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>ExtractLens review · ${esc(r.source.name)}</title><style>
:root{color-scheme:light;font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#172a38;background:#f3f5f7}*{box-sizing:border-box}body{margin:0;line-height:1.6}main{max-width:1000px;margin:auto;padding:42px 24px}h1{font-size:34px;letter-spacing:-1px;line-height:1.2}h2{font-size:22px;margin-top:36px}h3{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#60707d;margin-bottom:5px}.eyebrow{letter-spacing:.12em;font-size:12px;font-weight:700;color:#217e79}.lede{color:#566875}.banner{border-left:4px solid #d59536;background:#fff4df;padding:14px 18px;margin:24px 0}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.stat{padding:18px;background:white;border:1px solid #dce3e8;border-radius:10px}.stat strong{display:block;font-size:27px}.stat span{font-size:13px;color:#566875}.finding{break-inside:avoid;background:white;border:1px solid #dce3e8;border-radius:10px;padding:20px;margin:14px 0}.finding header{display:flex;align-items:center;gap:12px}.pill{font-size:12px;border-radius:6px;background:#e9edf1;padding:3px 9px}.number{color:#a54425;background:#fff0e9}.ambiguous{color:#865e0d;background:#fff4d9}.unverified{color:#5e4c94;background:#f0ecfa}.state{margin-left:auto;font-size:13px;color:#566875}.note{background:#f4f7f8;padding:12px;border-radius:6px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f8fa;border:1px solid #e2e8ed;border-radius:6px;padding:12px;font:13px/1.6 ui-monospace,SFMono-Regular,Consolas,monospace}table{width:100%;border-collapse:collapse;background:white}th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #e1e6ea}th{font-size:12px;color:#566875}details{margin-top:22px}code{overflow-wrap:anywhere;font-size:12px}footer{margin-top:40px;color:#60707d;font-size:13px;border-top:1px solid #dce3e8;padding-top:18px}@media(max-width:650px){.stats{grid-template-columns:repeat(2,1fr)}main{padding:24px 14px}h1{font-size:27px}}@media print{body{background:white}main{padding:0}.finding{box-shadow:none}details{display:block}}
</style></head><body><main><div class="eyebrow">EXTRACTLENS / TEXT REVIEW</div><h1>Follow the text back to its page.</h1><p class="lede">${esc(r.source.name)} → ${esc(r.target.name)}</p><div class="banner"><strong>Review evidence, not an accuracy certificate.</strong> A match compares extracted text occurrences. It does not verify images, OCR, formulas, table relationships, or reading order. This report contains document excerpts and names; review it before sharing.</div><section class="stats"><div class="stat"><strong>${esc(s.matchedTokens)} / ${esc(s.sourceTokens)}</strong><span>Text tokens aligned</span></div><div class="stat"><strong>${esc(s.unmatchedNumericTokens)}</strong><span>Number occurrences to review</span></div><div class="stat"><strong>${esc(s.unverifiedPages)}</strong><span>Unverified pages</span></div><div class="stat"><strong>${counts.open}</strong><span>Open findings · ${counts.checked} checked · ${counts.ignored} ignored</span></div></section><h2>Findings</h2>${rows||'<p>No unmatched text candidates were found in the checked text layer. The unchecked content types above still need review.</p>'}<h2>Page coverage</h2><table><thead><tr><th>Page</th><th>Status</th><th>Source tokens</th><th>Aligned</th><th>Unmatched</th></tr></thead><tbody>${pages}</tbody></table><details><summary>Scope, options and fingerprints</summary><pre>${esc(JSON.stringify({options:r.options,warnings:r.warnings,source:r.source,target:r.target},null,2))}</pre></details><footer>ExtractLens ${esc(r.tool?.version||VERSION)} · Static report: no scripts, remote resources, or embedded PDF. Findings are review candidates. Page rectangles are tied to the PDF text runs, not pixel-level proof.</footer></main></body></html>\n`;
}
