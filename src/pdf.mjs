/** PDF text and page evidence adapter. Input bytes never leave this process. */
const isNode = typeof process !== 'undefined' && Boolean(process.versions?.node);
const pdfjs = isNode
  ? await import('pdfjs-dist/legacy/build/pdf.mjs')
  : await import('../vendor/pdfjs/pdf.min.mjs');

export const PDF_LIMITS = Object.freeze({bytes:25*1024*1024,pages:100,characters:200000,items:100000,canvasPixels:12000000,timeoutMs:45000});
export const PDF_VERSION = pdfjs.version;
let assetOptions;
if(isNode) {
  const {createRequire} = await import('node:module');
  const {pathToFileURL} = await import('node:url');
  const path = await import('node:path');
  const require = createRequire(import.meta.url);
  const root = path.dirname(require.resolve('pdfjs-dist/package.json'));
  // Dynamic import needs a file URL on Windows. PDF.js's Node asset factory,
  // however, passes its string straight to fs.readFile and requires a final '/'.
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(path.join(root,'legacy','build','pdf.worker.mjs')).href;
  const assetDirectory = name => path.join(root,name).split(path.sep).join('/')+'/';
  assetOptions = {cMapUrl:assetDirectory('cmaps'),standardFontDataUrl:assetDirectory('standard_fonts'),wasmUrl:assetDirectory('wasm')};
} else {
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs',import.meta.url).href;
  // Keep canvas rendering on the main thread; text parsing uses PDF.js's worker.
  assetOptions = {cMapUrl:new URL('../vendor/pdfjs/cmaps/',import.meta.url).href,standardFontDataUrl:new URL('../vendor/pdfjs/standard_fonts/',import.meta.url).href,wasmUrl:new URL('../vendor/pdfjs/wasm/',import.meta.url).href};
}

function abortError() { const e=new Error('The operation was cancelled.');e.name='AbortError';return e; }
function checkAbort(signal) {if(signal?.aborted) throw abortError();}
export async function sha256(value) {
  const bytes=typeof value==='string'?new TextEncoder().encode(value):value;
  if(globalThis.crypto?.subtle) {
    const hash=await globalThis.crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
  }
  if(isNode) {const {createHash}=await import('node:crypto');return createHash('sha256').update(bytes).digest('hex');}
  throw new Error('SHA-256 is unavailable. Open the app over HTTPS or localhost.');
}

function evidenceBox(item,styles,viewport) {
  const matrix=pdfjs.Util.transform(viewport.transform,item.transform);
  const style=styles[item.fontName]||{};
  let angle=Math.atan2(matrix[1],matrix[0]);
  if(style.vertical) angle+=Math.PI/2;
  const height=Math.max(0.5,Math.hypot(matrix[2],matrix[3]));
  const ascent=height*(Number.isFinite(style.ascent)?style.ascent:0.8);
  const width=Math.max(0.5,(style.vertical?item.height:item.width)*viewport.scale);
  const x=matrix[4]+ascent*Math.sin(angle), y=matrix[5]-ascent*Math.cos(angle);
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const points=[[x,y],[x+width*dx,y+width*dy],[x-height*dy,y+height*dx],[x+width*dx-height*dy,y+width*dy+height*dx]];
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const left=Math.max(0,Math.min(...xs)),top=Math.max(0,Math.min(...ys));
  return {x:left,y:top,width:Math.max(0.5,Math.min(viewport.width,Math.max(...xs))-left),height:Math.max(0.5,Math.min(viewport.height,Math.max(...ys))-top),angle,baselineX:matrix[4],baselineY:matrix[5],advance:width,fontHeight:height};
}

function joinContent(content,viewport) {
  let text='', previous=null;
  const items=[];
  for(const entry of content.items) {
    if(typeof entry.str!=='string') continue;
    if(entry.str.length>PDF_LIMITS.characters) throw new Error('A PDF text run exceeds the 200,000-character document limit.');
    const box=evidenceBox(entry,content.styles||{},viewport);
    if(![box.x,box.y,box.width,box.height].every(Number.isFinite)) throw new Error('The PDF contains invalid text coordinates.');
    if(previous&&text&&!/\s$/u.test(text)&&entry.str&&!/^\s/u.test(entry.str)) {
      const dx=box.baselineX-previous.box.baselineX,dy=box.baselineY-previous.box.baselineY;
      const along=dx*Math.cos(previous.box.angle)+dy*Math.sin(previous.box.angle);
      const across=-dx*Math.sin(previous.box.angle)+dy*Math.cos(previous.box.angle);
      const maxHeight=Math.max(box.fontHeight,previous.box.fontHeight);
      if(previous.eol||Math.abs(across)>maxHeight*0.55||along< -maxHeight) text+='\n';
      else if(along-previous.box.advance>Math.max(0.4,maxHeight*0.08)) text+=' ';
    }
    const start=text.length;
    text+=entry.str;
    if(entry.str) items.push({start,end:text.length,str:entry.str,x:box.x,y:box.y,width:box.width,height:box.height});
    if(entry.hasEOL&&!text.endsWith('\n')) text+='\n';
    if(text.length>PDF_LIMITS.characters||items.length>PDF_LIMITS.items) throw new Error('The PDF exceeds the text extraction limit. Use a shorter document.');
    previous={box,eol:Boolean(entry.hasEOL)};
  }
  return {text,items};
}

/** Returns a serializable source document and a live PDF handle for canvas rendering. */
export async function loadPDF(input,{name='document.pdf',onProgress,signal}={}) {
  checkAbort(signal);
  const bytes=input instanceof Uint8Array?input:input instanceof ArrayBuffer?new Uint8Array(input):null;
  if(!bytes) throw new TypeError('PDF input must be an ArrayBuffer or Uint8Array.');
  if(bytes.length===0||bytes.length>PDF_LIMITS.bytes) throw new Error('Choose a PDF between 1 byte and 25 MiB.');
  if(!new TextDecoder('latin1').decode(bytes.subarray(0,1024)).includes('%PDF-')) throw new Error('This file does not have a PDF header. Choose the original PDF file.');
  const digest=await sha256(bytes);
  checkAbort(signal);
  const loading=pdfjs.getDocument({data:new Uint8Array(bytes),...assetOptions,cMapPacked:true,stopAtErrors:true,isEvalSupported:false,enableXfa:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true,maxImageSize:PDF_LIMITS.canvasPixels,verbosity:0});
  let destroyed=false,timedOut=false;
  const destroy=async()=>{if(!destroyed){destroyed=true;await loading.destroy();}};
  const abort=()=>{destroy().catch(()=>{});};
  signal?.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(()=>{timedOut=true;abort();},PDF_LIMITS.timeoutMs);
  try {
    const pdf=await loading.promise;
    checkAbort(signal);
    if(pdf.numPages>PDF_LIMITS.pages) throw new Error('This PDF has more than 100 pages. Split it before checking.');
    const pages=[];let totalCharacters=0,totalItems=0;
    for(let number=1;number<=pdf.numPages;number++) {
      checkAbort(signal);
      if(timedOut) throw new Error('PDF extraction exceeded 45 seconds. Split the document and try again.');
      const page=await pdf.getPage(number);
      const viewport=page.getViewport({scale:1});
      if(![viewport.width,viewport.height].every(v=>Number.isFinite(v)&&v>0&&v<=50000)) throw new Error(`Page ${number} has unsupported dimensions.`);
      const record={number,width:viewport.width,height:viewport.height,rotation:page.rotate,text:'',items:[],status:'text',warnings:[]};
      try {
        const content=await page.getTextContent({disableNormalization:false});
        const extracted=joinContent(content,viewport);
        Object.assign(record,extracted);
        totalCharacters+=record.text.length;totalItems+=record.items.length;
        if(totalCharacters>PDF_LIMITS.characters||totalItems>PDF_LIMITS.items) throw new RangeError('The PDF exceeds 200,000 extracted characters or 100,000 text runs. Split it before checking.');
        if(!record.text.trim()) {record.status='no-text';record.warnings.push('No extractable text was found. Image content and OCR are not checked.');}
        if(record.text.includes('\uFFFD')) record.warnings.push('The text layer contains replacement characters. Compare the printed page manually.');
      } catch(error) {
        if(error instanceof RangeError||/limit|exceeds|coordinates/i.test(error.message)) throw error;
        checkAbort(signal);
        record.status='error';record.text='';record.items=[];
        record.warnings.push('This page could not be extracted and remains unverified.');
      }
      pages.push(record);
      onProgress?.({page:number,total:pdf.numPages});
    }
    clearTimeout(timeout);signal?.removeEventListener('abort',abort);
    checkAbort(signal);
    if(timedOut) throw new Error('PDF extraction exceeded 45 seconds. Split the document and try again.');
    return {document:{schemaVersion:1,name:String(name).slice(0,200),sha256:digest,extractor:{name:'PDF.js',version:pdfjs.version},pages,warnings:['Checks compare the PDF text layer with visible Markdown text. Images, OCR correctness, formulas, tables and reading order require human review.']},pdf,destroy};
  } catch(error) {
    clearTimeout(timeout);signal?.removeEventListener('abort',abort);
    await destroy().catch(()=>{});
    if(signal?.aborted) throw abortError();
    if(timedOut) throw new Error('PDF extraction exceeded 45 seconds. Split the document and try again.');
    if(error?.name==='PasswordException') throw new Error('This PDF needs a password. Export an unlocked copy before using ExtractLens.');
    throw new Error(error?.message||'This PDF could not be read.');
  }
}

const renders=new WeakMap();
export async function renderPDFPage(pdf,pageNumber,canvas,{maxWidth=760,signal}={}) {
  checkAbort(signal);
  if(!Number.isInteger(pageNumber)||pageNumber<1||pageNumber>pdf.numPages) throw new Error('Choose a valid page number.');
  const previous=renders.get(canvas);
  if(previous) {previous.cancel();await previous.promise.catch(()=>{});}
  const page=await pdf.getPage(pageNumber);checkAbort(signal);
  const base=page.getViewport({scale:1});
  const density=Math.min(2,globalThis.devicePixelRatio||1);
  const width=Math.max(240,Math.min(2000,Number(maxWidth)||760));
  const scale=Math.min(width/base.width,Math.sqrt(PDF_LIMITS.canvasPixels/(base.width*base.height*density*density)));
  const viewport=page.getViewport({scale});
  canvas.width=Math.max(1,Math.floor(viewport.width*density));canvas.height=Math.max(1,Math.floor(viewport.height*density));
  if(canvas.style){canvas.style.width=`${viewport.width}px`;canvas.style.height=`${viewport.height}px`;}
  const task=page.render({canvas,canvasContext:canvas.getContext('2d'),viewport,transform:density!==1?[density,0,0,density,0,0]:null,background:'rgb(255,255,255)'});
  renders.set(canvas,task);
  const abort=()=>task.cancel();signal?.addEventListener('abort',abort,{once:true});
  try {await task.promise;checkAbort(signal);return {width:viewport.width,height:viewport.height,scale};}
  finally{signal?.removeEventListener('abort',abort);if(renders.get(canvas)===task)renders.delete(canvas);}
}
