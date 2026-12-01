#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyze, LIMITS } from '../src/core.mjs';
import { loadPDF, PDF_LIMITS, sha256 } from '../src/pdf.mjs';
import { exportJSON, renderHTMLReport, validateReviewBundle } from '../src/report.mjs';

const HELP=`ExtractLens 0.1.0 — inspect PDF-to-Markdown text loss

Usage:
  extractlens check original.pdf converted.md [options]

Options:
  --format text|json|html       Output format (default: text)
  --output PATH                Write a new file instead of standard output
  --force                      Allow replacing an existing regular output file
  --reviews PATH               Restore decisions for exactly these inputs/options
  --ignore-page-edges           Exclude text runs wholly in the top/bottom 5%
  --ignore-pages 1,3            Explicitly exclude these source pages
  --fail-on never|numbers|any|unverified
                               Exit 1 when the selected condition is present
                               (default: never; decisions do not change this gate)
  --help, -h                   Show this help
  --version, -v                Show version

Exit codes: 0 completed, 1 selected review condition, 2 invalid input or error.
No OCR or conversion. This compares text layers, not semantic correctness.
Limits: 25 MiB PDF, 100 pages, 200,000 source / 400,000 Markdown characters.
Reports contain document names and excerpts. Check them before sharing.
`;

function optionsFrom(args) {
  const options={format:'text',failOn:'never',ignorePages:[],ignorePageEdges:false,force:false,files:[]};
  const seen=new Set();
  for(let i=0;i<args.length;i++){
    const arg=args[i];
    if(arg==='--'){options.files.push(...args.slice(i+1));break;}
    if(!arg.startsWith('-')){options.files.push(arg);continue;}
    if(seen.has(arg))throw new Error(`Repeated option: ${arg}`);seen.add(arg);
    if(arg==='--force'){options.force=true;continue;}
    if(arg==='--ignore-page-edges'){options.ignorePageEdges=true;continue;}
    const key={'--format':'format','--output':'output','--reviews':'reviews','--fail-on':'failOn','--ignore-pages':'pages'}[arg];
    if(!key)throw new Error(`Unknown option: ${arg}. Use --help.`);
    const value=args[++i];if(!value||value.startsWith('--'))throw new Error(`Missing value for ${arg}.`);
    if(key==='pages'){
      if(!/^[1-9]\d*(,[1-9]\d*)*$/.test(value))throw new Error('--ignore-pages needs comma-separated positive page numbers, such as 1,3.');
      options.ignorePages=[...new Set(value.split(',').map(Number))];
    }else options[key]=value;
  }
  if(options.files.length!==2)throw new Error('Provide one original PDF and one converted Markdown file. Use --help.');
  if(!['text','json','html'].includes(options.format))throw new Error('--format must be text, json, or html.');
  if(!['never','numbers','any','unverified'].includes(options.failOn))throw new Error('--fail-on must be never, numbers, any, or unverified.');
  if(options.force&&!options.output)throw new Error('--force requires --output.');
  return options;
}

async function readInput(file,max,label){
  const handle=await fs.open(file,'r');
  try{
    const stat=await handle.stat();
    if(!stat.isFile())throw new Error(`${label} must be a regular file.`);
    if(stat.size>max)throw new Error(`${label} exceeds the supported size limit.`);
    const data=await handle.readFile();
    if(data.length>max)throw new Error(`${label} exceeds the supported size limit.`);
    return data;
  }finally{await handle.close();}
}

function utf8(bytes,label){
  try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
  catch{throw new Error(`${label} must be valid UTF-8 text.`);}
}

async function writeOutput(output,content,inputs,force){
  const destination=path.resolve(output);
  const parent=await fs.realpath(path.dirname(destination));
  const resolved=path.join(parent,path.basename(destination));
  const protectedInputs=await Promise.all(inputs.map(p=>fs.realpath(p)));
  if(protectedInputs.includes(resolved))throw new Error('Output cannot replace an input file.');
  let existing;
  try{existing=await fs.lstat(destination);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(existing){
    if(existing.isSymbolicLink()||!existing.isFile())throw new Error('Output must be a regular file, not a link or directory.');
    const real=await fs.realpath(destination);
    if(protectedInputs.includes(real))throw new Error('Output cannot replace an input file.');
    // Hard links to an input must also be protected.
    for(const input of protectedInputs){const stat=await fs.stat(input);if(stat.dev===existing.dev&&stat.ino===existing.ino)throw new Error('Output cannot replace an input file.');}
    if(!force)throw new Error('Output already exists. Choose a new path or use --force.');
  }
  if(!existing){await fs.writeFile(destination,content,{flag:'wx'});return;}
  // Rename a fresh sibling so a failed write cannot truncate the previous report.
  const temporary=path.join(parent,`.extractlens-${process.pid}-${Date.now()}.tmp`);
  try{await fs.writeFile(temporary,content,{flag:'wx'});await fs.rename(temporary,destination);}
  finally{await fs.rm(temporary,{force:true}).catch(()=>{});}
}

function textReport(result,reviews){
  const s=result.summary;
  const lines=[`ExtractLens 0.1.0: ${result.source.name} → ${result.target.name}`,
    `Aligned text tokens: ${s.matchedTokens} / ${s.sourceTokens}${s.sourceTokens===0?' (no checked text)':''}`,
    `Unaligned number occurrences: ${s.unmatchedNumericTokens} (${s.ambiguousNumericTokens} ambiguous)`,
    `Unverified pages: ${s.unverifiedPages}; explicitly excluded tokens: ${s.excludedTokens}`,
    `Findings: ${s.findings}`, '',
    'Text-layer evidence only. Images, OCR, formulas, table relationships and reading order are not verified.',
    'Decisions are notes for human review; they do not change matching counts or the exit-code gate.', ''];
  for(const finding of result.findings.slice(0,30)){
    const decision=reviews[finding.id];
    lines.push(`[${finding.kind}] Page ${finding.page??'?'}${finding.targetLine?` · Markdown line ${finding.targetLine}`:''} · ${decision?.status||'open'}`,
      `  ${finding.reason}`,`  ${finding.sourceText.replace(/\s+/g,' ').slice(0,220)||'(no extractable text)'}`);
  }
  if(result.findings.length>30)lines.push(`… ${result.findings.length-30} more findings. Use --format json or html for the complete report.`);
  if(result.warnings?.length)lines.push('','Scope notes:',...result.warnings.map(w=>`- ${w}`));
  return lines.join('\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'')+'\n';
}

export async function main(args=process.argv.slice(2)){
  if(args.length===1&&['--help','-h'].includes(args[0])){process.stdout.write(HELP);return 0;}
  if(args.length===1&&['--version','-v'].includes(args[0])){process.stdout.write('0.1.0\n');return 0;}
  if(args[0]!=='check')throw new Error('Use "extractlens check original.pdf converted.md" or --help.');
  const options=optionsFrom(args.slice(1));
  const [pdfFile,markdownFile]=options.files;
  const [bytes,mdBytes]=await Promise.all([
    readInput(pdfFile,PDF_LIMITS.bytes,'PDF'),
    readInput(markdownFile,LIMITS.maxMarkdownChars*4+3,'Markdown')
  ]);
  const markdown=utf8(mdBytes,'Markdown');
  const loaded=await loadPDF(bytes,{name:path.basename(pdfFile)});
  try{
    const result=analyze(loaded.document,markdown,{targetName:path.basename(markdownFile),ignorePages:options.ignorePages,ignorePageEdges:options.ignorePageEdges});
    result.target.sha256=await sha256(markdown);
    let reviews={};
    if(options.reviews){
      const reviewBytes=await readInput(options.reviews,64*1024*1024,'Review JSON');
      let bundle;try{bundle=JSON.parse(utf8(reviewBytes,'Review JSON'));}catch{throw new Error('Review file is not valid JSON.');}
      reviews=validateReviewBundle(bundle,result);
    }
    const report=options.format==='json'?exportJSON(result,reviews):options.format==='html'?renderHTMLReport(result,reviews):textReport(result,reviews);
    if(options.output)await writeOutput(options.output,report,[...options.files,...(options.reviews?[options.reviews]:[])],options.force);
    else process.stdout.write(report);
    const fails=options.failOn==='numbers'?result.summary.unmatchedNumericTokens>0:
      options.failOn==='any'?result.findings.length>0:
      options.failOn==='unverified'?result.summary.unverifiedPages>0:false;
    return fails?1:0;
  }finally{await loaded.destroy();}
}

if(process.argv[1]&&await fs.realpath(process.argv[1]).catch(()=>null)===fileURLToPath(import.meta.url)){
  try{process.exitCode=await main();}
  catch(error){process.stderr.write(`ExtractLens: ${String(error?.message||'Unknown error').replace(/[\r\n\x00-\x1f]+/g,' ').slice(0,600)}\n`);process.exitCode=2;}
}
