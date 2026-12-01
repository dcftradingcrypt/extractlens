import { lexer } from '../vendor/marked.mjs';

/** All limits are hard failures: a partial comparison is never returned as success. */
export const LIMITS = Object.freeze({
  maxSourceChars: 200000,
  maxMarkdownChars: 400000,
  maxSourceTokens: 50000,
  maxTargetTokens: 100000,
  maxPages: 100,
  maxItems: 100000,
  maxTokenChars: 2048,
  maxNormalizedChars: 1600000,
  maxMarkdownDepth: 64,
  maxMarkdownNodes: 200000,
  maxAlignmentCells: 4000000,
  maxAlignmentWork: 8000000,
  maxFindings: 5000,
  maxExcerptChars: 300,
  maxTextGroupTokens: 48,
  maxBoxesPerFinding: 64,
  maxNumericWindowTokens: 32,
});

const TOOL = Object.freeze({ name: 'ExtractLens', version: '0.1.0' });
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const fail = message => { throw new Error(`ExtractLens: ${message}`); };
const limit = (value, maximum, label) => { if (value > maximum) fail(`${label} exceeds the limit of ${maximum}. Split the input into smaller documents.`); };

function record(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be an object.`);
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(`${label} must be a plain data object.`);
  return value;
}

function field(object, key, label, fallback) {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor) {
    if (arguments.length === 4) return fallback;
    fail(`${label}.${key} is required.`);
  }
  if (!own(descriptor, 'value')) fail(`${label}.${key} must be a data property, not an accessor.`);
  return descriptor.value;
}

function string(value, label, maximum = 2048) {
  if (typeof value !== 'string') fail(`${label} must be a string.`);
  limit(value.length, maximum, `${label} characters`);
  return value;
}

function integer(value, label, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) fail(`${label} must be an integer between ${minimum} and ${maximum}.`);
  return value;
}

function finite(value, label, minimum = -1000000, maximum = 1000000) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(`${label} must be a finite number between ${minimum} and ${maximum}.`);
  return value;
}

function array(value, label, maximum) {
  if (!Array.isArray(value)) fail(`${label} must be an array.`);
  limit(value.length, maximum, label);
  for (let i = 0; i < value.length; i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(i));
    if (!descriptor || !own(descriptor, 'value')) fail(`${label} must contain only data entries, without holes or accessors.`);
  }
  return value;
}

function warningList(value, label) {
  return array(value, label, 1000).map((warning, index) => string(warning, `${label}[${index}]`, 4000));
}

function validateDocument(input) {
  const object = record(input, 'document');
  if (field(object, 'schemaVersion', 'document') !== 1) fail('Unsupported source document schemaVersion.');
  const name = string(field(object, 'name', 'document'), 'document.name', 512);
  const sha256 = string(field(object, 'sha256', 'document'), 'document.sha256', 128);
  if (!/^[a-f\d]{64}$/i.test(sha256)) fail('document.sha256 must be a 64-character SHA-256 hex digest.');
  const extractor = record(field(object, 'extractor', 'document'), 'document.extractor');
  const extractorCopy = {
    name: string(field(extractor, 'name', 'document.extractor'), 'document.extractor.name', 256),
    version: string(field(extractor, 'version', 'document.extractor'), 'document.extractor.version', 128),
  };
  const pages = array(field(object, 'pages', 'document'), 'document.pages', LIMITS.maxPages);
  if (!pages.length) fail('The source document must contain at least one page.');
  let characters = 0;
  let itemCount = 0;
  const copies = pages.map((value, index) => {
    const label = `document.pages[${index}]`;
    const page = record(value, label);
    const number = integer(field(page, 'number', label), `${label}.number`, 1, LIMITS.maxPages);
    if (number !== index + 1) fail('Source pages must be consecutive and numbered from 1.');
    const width = finite(field(page, 'width', label), `${label}.width`, 0.01);
    const height = finite(field(page, 'height', label), `${label}.height`, 0.01);
    const rotation = integer(field(page, 'rotation', label), `${label}.rotation`, -360, 360);
    if (rotation % 90 !== 0) fail(`${label}.rotation must be a multiple of 90 degrees.`);
    const status = field(page, 'status', label);
    if (!['text', 'no-text', 'error'].includes(status)) fail(`${label}.status is unsupported.`);
    const text = string(field(page, 'text', label), `${label}.text`, LIMITS.maxSourceChars);
    characters += text.length;
    limit(characters, LIMITS.maxSourceChars, 'Total source characters');
    const items = array(field(page, 'items', label), `${label}.items`, LIMITS.maxItems);
    itemCount += items.length;
    limit(itemCount, LIMITS.maxItems, 'Total source text items');
    let previousEnd = 0;
    const copiedItems = items.map((value, itemIndex) => {
      const itemLabel = `${label}.items[${itemIndex}]`;
      const item = record(value, itemLabel);
      const start = integer(field(item, 'start', itemLabel), `${itemLabel}.start`, 0, text.length);
      const end = integer(field(item, 'end', itemLabel), `${itemLabel}.end`, start, text.length);
      if (start < previousEnd) fail(`${itemLabel} overlaps a previous text item or is out of extraction order.`);
      previousEnd = end;
      const str = string(field(item, 'str', itemLabel), `${itemLabel}.str`, LIMITS.maxSourceChars);
      if (str !== text.slice(start, end)) fail(`${itemLabel} text does not agree with its source offsets.`);
      return {
        start, end, str,
        x: finite(field(item, 'x', itemLabel), `${itemLabel}.x`),
        y: finite(field(item, 'y', itemLabel), `${itemLabel}.y`),
        width: finite(field(item, 'width', itemLabel), `${itemLabel}.width`, 0),
        height: finite(field(item, 'height', itemLabel), `${itemLabel}.height`, 0),
      };
    });
    return { number, width, height, rotation, status, text, items: copiedItems,
      warnings: warningList(field(page, 'warnings', label, []), `${label}.warnings`) };
  });
  return { name, sha256, extractor: extractorCopy, pages: copies,
    warnings: warningList(field(object, 'warnings', 'document', []), 'document.warnings') };
}

function validateOptions(input, pageCount) {
  const options = record(input, 'options');
  for (const key of Reflect.ownKeys(options)) {
    if (!['ignorePageEdges', 'ignorePages', 'targetName'].includes(key)) fail('Unknown analysis option. Allowed options are ignorePageEdges, ignorePages, and targetName.');
  }
  const ignorePageEdges = field(options, 'ignorePageEdges', 'options', false);
  if (typeof ignorePageEdges !== 'boolean') fail('options.ignorePageEdges must be a boolean.');
  const ignorePages = array(field(options, 'ignorePages', 'options', []), 'options.ignorePages', LIMITS.maxPages)
    .map(page => integer(page, 'Ignored page number', 1, pageCount));
  if (new Set(ignorePages).size !== ignorePages.length) fail('options.ignorePages must not contain duplicate page numbers.');
  return { ignorePageEdges, ignorePages: [...ignorePages].sort((a, b) => a - b),
    targetName: string(field(options, 'targetName', 'options', 'converted.md'), 'options.targetName', 512) };
}

const ENTITIES = Object.freeze({
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ',
  minus: '−', plus: '+', percnt: '%', permil: '‰', dollar: '$', euro: '€', pound: '£', yen: '¥',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…',
  copy: '©', reg: '®', trade: '™', times: '×', divide: '÷', laquo: '«', raquo: '»',
  eacute: 'é', Eacute: 'É', egrave: 'è', Egrave: 'È', aacute: 'á', Aacute: 'Á',
  agrave: 'à', Agrave: 'À', acirc: 'â', Acirc: 'Â', auml: 'ä', Auml: 'Ä',
  ouml: 'ö', Ouml: 'Ö', uuml: 'ü', Uuml: 'Ü', szlig: 'ß', ntilde: 'ñ', Ntilde: 'Ñ',
});
const BLOCK_TAGS = new Set(['address', 'article', 'aside', 'blockquote', 'br', 'caption', 'dd', 'details', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table', 'tbody', 'td', 'th', 'thead', 'tr', 'ul']);

/** Use marked's grammar; every retained character is mapped back to its original UTF-16 offset. */
function markdownProjection(markdown) {
  string(markdown, 'Markdown', LIMITS.maxMarkdownChars);
  const normalized = [];
  const originalStarts = [];
  const originalEnds = [];
  for (let i = 0; i < markdown.length; i++) {
    const start = i;
    if (markdown[i] === '\r') {
      if (markdown[i + 1] === '\n') i++;
      normalized.push('\n');
    } else normalized.push(markdown[i]);
    originalStarts.push(start);
    originalEnds.push(i + 1);
  }
  const input = normalized.join('');
  const keep = new Uint8Array(input.length);
  const replacements = new Map();
  const boundaries = new Set();
  const warnings = new Set();
  let work = 0;
  let nodes = 0;
  const htmlState = { hiddenTag: null };
  const charge = amount => { work += amount; limit(work, LIMITS.maxAlignmentWork, 'Markdown mapping work'); };
  const top = { text: input, map: Int32Array.from({ length: input.length }, (_, i) => i) };
  const slice = (view, start = 0, end = view.text.length) => ({ text: view.text.slice(start, end), map: view.map.subarray(start, end) });

  function project(text, view, from = 0) {
    if (!text) return { text: '', map: new Int32Array(), after: from };
    const direct = view.text.indexOf(text, from);
    if (direct !== -1) {
      charge(direct - from + text.length);
      return { ...slice(view, direct, direct + text.length), after: direct + text.length };
    }
    charge(view.text.length - from);
    // Container indentation and escaped table pipes are removed by the lexer.
    // A monotonic subsequence mapping retains exact provenance of every character.
    const map = new Int32Array(text.length);
    let cursor = from;
    for (let i = 0; i < text.length; i++) {
      const position = view.text.indexOf(text[i], cursor);
      if (position === -1) fail('This Markdown construct could not be mapped to source offsets. Simplify the markup and try again.');
      charge(position - cursor + 1);
      map[i] = view.map[position];
      cursor = position + 1;
    }
    return { text, map, after: cursor };
  }

  function reveal(view, start = 0, end = view.text.length, entities = true) {
    if (htmlState.hiddenTag) return;
    if (!entities) {
      for (let i = start; i < end; i++) keep[view.map[i]] = 1;
      return;
    }
    for (let i = start; i < end; i++) {
      if (view.text[i] === '&') {
        const entity = /^(?:&#(?:x[\da-f]+|\d+);?|&[a-z][a-z\d]{1,31};)/i.exec(view.text.slice(i, Math.min(end, i + 40)));
        if (entity) {
          const raw = entity[0];
          let decoded;
          if (raw[1] === '#') {
            const hex = raw[2]?.toLowerCase() === 'x';
            const value = Number.parseInt(raw.slice(hex ? 3 : 2).replace(/;$/, ''), hex ? 16 : 10);
            decoded = value > 0 && value <= 0x10ffff && !(value >= 0xd800 && value <= 0xdfff) ? String.fromCodePoint(value) : '�';
          } else decoded = own(ENTITIES, raw.slice(1, -1)) ? ENTITIES[raw.slice(1, -1)] : undefined;
          if (decoded === undefined) {
            warnings.add('Some named HTML entities are unsupported and were excluded. Review those characters manually.');
            boundaries.add(view.map[i]);
          } else {
            keep[view.map[i]] = 1;
            replacements.set(view.map[i], { text: decoded, end: view.map[i + raw.length - 1] + 1 });
          }
          i += raw.length - 1;
          continue;
        }
      }
      keep[view.map[i]] = 1;
    }
  }

  function html(view) {
    const text = view.text;
    let cursor = 0;
    while (cursor < text.length) {
      if (htmlState.hiddenTag) {
        const expression = new RegExp(`</${htmlState.hiddenTag}\\s*>`, 'ig');
        expression.lastIndex = cursor;
        const close = expression.exec(text);
        if (!close) return;
        cursor = close.index + close[0].length;
        htmlState.hiddenTag = null;
        continue;
      }
      if (text.startsWith('<!--', cursor)) {
        const end = text.indexOf('-->', cursor + 4);
        cursor = end === -1 ? text.length : end + 3;
        continue;
      }
      if (text[cursor] === '<' && /^<(?:\/?[a-z][\w:-]*(?=[\s/>])|[!?])/i.test(text.slice(cursor, cursor + 80))) {
        const start = cursor;
        let quote = '';
        cursor++;
        for (; cursor < text.length; cursor++) {
          const char = text[cursor];
          if (quote) { if (char === quote) quote = ''; }
          else if (char === '"' || char === "'") quote = char;
          else if (char === '>') { cursor++; break; }
        }
        const tag = /^<(\/?)\s*([a-z][\w:-]*)/i.exec(text.slice(start, cursor));
        if (tag) {
          const name = tag[2].toLowerCase();
          if (BLOCK_TAGS.has(name)) boundaries.add(view.map[start]);
          if (!tag[1] && ['script', 'style', 'template', 'head'].includes(name)) htmlState.hiddenTag = name;
        }
        continue;
      }
      const start = cursor++;
      while (cursor < text.length && text[cursor] !== '<') cursor++;
      reveal(view, start, cursor);
    }
  }

  function withoutPrefixes(view, type) {
    const chars = [];
    const positions = [];
    let offset = 0;
    let first = true;
    for (const line of view.text.split('\n')) {
      let remove = 0;
      if (type === 'quote') remove = /^ {0,3}>[ \t]?/.exec(line)?.[0].length || 0;
      if (type === 'list' && first) remove = /^ {0,3}(?:[*+-]|\d{1,9}[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/.exec(line)?.[0].length || 0;
      if (type === 'code') remove = /^(?: {4}|\t)/.exec(line)?.[0].length || 0;
      for (let i = remove; i < line.length; i++) { chars.push(line[i]); positions.push(view.map[offset + i]); }
      offset += line.length;
      if (offset < view.text.length) { chars.push('\n'); positions.push(view.map[offset++]); }
      first = false;
    }
    return { text: chars.join(''), map: Int32Array.from(positions) };
  }

  function labelView(token, view) {
    const open = view.text[0] === '!' ? 1 : 0;
    if (view.text[open] !== '[') return project(token.text, view);
    let depth = 1;
    let end = open + 1;
    for (; end < view.text.length; end++) {
      if (view.text[end] === '\\') { end++; continue; }
      if (view.text[end] === '[') depth++;
      if (view.text[end] === ']' && --depth === 0) break;
    }
    if (end >= view.text.length) fail('A Markdown link label could not be mapped safely.');
    return project(token.text, slice(view, open + 1, end));
  }

  function walk(tokens, view, depth = 0) {
    limit(depth, LIMITS.maxMarkdownDepth, 'Markdown nesting depth');
    let cursor = 0;
    for (const token of tokens) {
      nodes++;
      limit(nodes, LIMITS.maxMarkdownNodes, 'Markdown tokens');
      if (token.type === 'checkbox') continue;
      const located = project(token.raw || '', view, cursor);
      cursor = located.after;
      switch (token.type) {
        case 'space': case 'hr': case 'def': case 'br': break;
        case 'html': html(located); break;
        case 'paragraph': case 'heading': case 'text': {
          if (token.tokens) walk(token.tokens, project(token.text, located), depth + 1);
          else reveal(located);
          break;
        }
        case 'escape': reveal(project(token.text, located), 0, token.text.length, false); break;
        case 'strong': case 'em': case 'del':
          walk(token.tokens, project(token.text, located), depth + 1); break;
        case 'link': case 'image':
          walk(token.tokens || [{ type: 'text', raw: token.text, text: token.text }], labelView(token, located), depth + 1); break;
        case 'codespan': {
          const count = /^`+/.exec(located.text)?.[0].length || 0;
          reveal(located, count, located.text.length - count, false);
          break;
        }
        case 'code': {
          const opening = /^ {0,3}(`{3,}|~{3,})[^\n]*(?:\n|$)/.exec(located.text);
          if (opening) {
            let end = located.text.length;
            const lastNewline = located.text.lastIndexOf('\n', located.text.endsWith('\n') ? end - 2 : end - 1);
            const closingStart = lastNewline + 1;
            const last = located.text.slice(closingStart).trim();
            if (last.length >= opening[1].length && [...last].every(char => char === opening[1][0])) end = closingStart;
            reveal(located, opening[0].length, Math.max(opening[0].length, end), false);
          } else {
            const body = project(token.text, withoutPrefixes(located, 'code'));
            reveal(body, 0, body.text.length, false);
          }
          break;
        }
        case 'blockquote':
          walk(token.tokens, project(token.text, withoutPrefixes(located, 'quote')), depth + 1); break;
        case 'list': {
          let itemCursor = 0;
          for (const item of token.items) {
            const itemView = project(item.raw, located, itemCursor);
            itemCursor = itemView.after;
            const body = project(item.text, withoutPrefixes(itemView, 'list'));
            walk(item.tokens, body, depth + 1);
          }
          break;
        }
        case 'table': {
          const lines = [];
          let start = 0;
          for (let i = 0; i <= located.text.length; i++) {
            if (i === located.text.length || located.text[i] === '\n') { lines.push(slice(located, start, i)); start = i + 1; }
          }
          const rows = [token.header, ...token.rows];
          for (let r = 0; r < rows.length; r++) {
            const line = lines[r === 0 ? 0 : r + 1];
            if (!line) fail('A Markdown table row could not be mapped to its source line.');
            let cellCursor = 0;
            for (const cell of rows[r]) {
              const cellView = project(cell.text, line, cellCursor);
              cellCursor = cellView.after;
              walk(cell.tokens, cellView, depth + 1);
              if (cellView.map.length) boundaries.add(cellView.map[cellView.map.length - 1] + 1);
            }
          }
          break;
        }
        default: fail('This Markdown token is unsupported. Simplify the markup and try again.');
      }
    }
  }

  let tokens;
  try { tokens = lexer(input, { gfm: true }); }
  catch { fail('Markdown parsing failed or exceeded the supported nesting depth. Simplify the markup and try again.'); }
  walk(tokens, top);
  if (htmlState.hiddenTag) warnings.add('An unclosed inert HTML element was excluded through the end of the document.');
  const masked = Array.from({ length: markdown.length }, (_, i) => /[\r\n]/.test(markdown[i]) ? markdown[i] : ' ');
  const compact = [];
  const starts = [];
  const ends = [];
  function append(text, start, end) {
    compact.push(text);
    for (let j = 0; j < text.length; j++) { starts.push(start); ends.push(end); }
  }
  for (let i = 0; i < input.length; i++) {
    if (boundaries.has(i)) append(' ', originalStarts[i], originalStarts[i]);
    if (input[i] === '\n') { append('\n', originalStarts[i], originalEnds[i]); continue; }
    if (!keep[i]) continue;
    const replacement = replacements.get(i);
    if (replacement) {
      const end = originalEnds[replacement.end - 1];
      append(replacement.text, originalStarts[i], end);
      for (let j = 0; j < replacement.text.length; j++) masked[originalStarts[i] + j] = replacement.text[j];
    } else {
      masked[originalStarts[i]] = input[i];
      append(input[i], originalStarts[i], originalEnds[i]);
    }
  }
  return { text: masked.join(''), compact: compact.join(''), starts, ends, warnings: [...warnings] };
}

/** A length-preserving, non-rendering view of visible Markdown text. */
export function extractMarkdownText(markdown) {
  const { text, warnings } = markdownProjection(markdown);
  return { text, warnings };
}

const CLUSTERS = /(?:\P{M}\p{M}*|\p{M}+)/gu;
const NUMERIC = /[+\-]?[ \t]*[$€£¥]?[ \t]*(?:\p{Nd}+(?:[.,:/_'\-]\p{Nd}+)*|[.,]\p{Nd}+)(?:e[+\-]?\p{Nd}+)?(?:[ \t]*[%‰٪])?/uy;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
const WORD = /[\p{L}\p{M}]+(?:'[\p{L}\p{M}]+)*/uy;
const LETTER = /[\p{L}\p{M}]/u;

function tokenize(text, maximum, projection) {
  const parts = [];
  const starts = [];
  const ends = [];
  CLUSTERS.lastIndex = 0;
  let cluster;
  let length = 0;
  while ((cluster = CLUSTERS.exec(text))) {
    const normalized = cluster[0].normalize('NFKC').toLowerCase().replace(/[’‘ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[−﹣－]/g, '-');
    length += normalized.length;
    limit(length, LIMITS.maxNormalizedChars, 'Normalized text characters');
    parts.push(normalized);
    const start = projection ? projection.starts[cluster.index] : cluster.index;
    const endIndex = cluster.index + cluster[0].length - 1;
    const end = projection ? projection.ends[endIndex] : endIndex + 1;
    for (let i = 0; i < normalized.length; i++) { starts.push(start); ends.push(end); }
  }
  const normalized = parts.join('');
  const result = [];
  for (let cursor = 0; cursor < normalized.length;) {
    const code = normalized.codePointAt(cursor);
    const char = String.fromCodePoint(code);
    let raw = '';
    let kind;
    if (/[+\-.$€£¥,\p{Nd}]/u.test(char)) {
      NUMERIC.lastIndex = cursor;
      const number = NUMERIC.exec(normalized);
      if (number) { raw = number[0]; kind = 'number'; }
    }
    if (!raw && CJK.test(char)) { raw = char; kind = 'word'; }
    if (!raw && LETTER.test(char)) {
      WORD.lastIndex = cursor;
      raw = WORD.exec(normalized)?.[0] || char;
      // Do not merge a Japanese sentence into a single, all-or-nothing word.
      let boundary = 0;
      for (const letter of raw) { if (CJK.test(letter)) break; boundary += letter.length; }
      raw = raw.slice(0, boundary) || char;
      kind = 'word';
    }
    if (!raw) { cursor += char.length; continue; }
    const start = starts[cursor];
    const end = ends[cursor + raw.length - 1];
    limit(end - start, LIMITS.maxTokenChars, 'A text token length');
    result.push({ kind, norm: kind === 'number' ? raw.replace(/[ \t]/g, '') : raw, start, end });
    limit(result.length, maximum, 'Text tokens');
    cursor += raw.length;
  }
  return result;
}

/** Patience anchors plus exact LCS within bounded gaps. All matches are monotonic and one-to-one. */
function alignWords(source, target) {
  const matches = new Int32Array(source.length).fill(-1);
  const ranges = [[0, source.length, 0, target.length]];
  let work = 0;
  const charge = value => { work += value; limit(work, LIMITS.maxAlignmentWork, 'Alignment work'); };
  while (ranges.length) {
    let [a, ae, b, be] = ranges.pop();
    while (a < ae && b < be && source[a].norm === target[b].norm) { matches[a++] = b++; charge(1); }
    while (a < ae && b < be && source[ae - 1].norm === target[be - 1].norm) { matches[--ae] = --be; charge(1); }
    if (a === ae || b === be) continue;
    charge(ae - a + be - b);
    const countA = new Map();
    const countB = new Map();
    for (let i = a; i < ae; i++) countA.set(source[i].norm, countA.has(source[i].norm) ? -1 : i);
    for (let j = b; j < be; j++) countB.set(target[j].norm, countB.has(target[j].norm) ? -1 : j);
    const pairs = [];
    for (const [norm, index] of countA) {
      const other = countB.get(norm);
      if (index >= 0 && other !== undefined && other >= 0) pairs.push([index, other]);
    }
    if (pairs.length) {
      const tails = [];
      const previous = new Int32Array(pairs.length).fill(-1);
      for (let i = 0; i < pairs.length; i++) {
        let lo = 0;
        let hi = tails.length;
        while (lo < hi) { const middle = (lo + hi) >>> 1; if (pairs[tails[middle]][1] < pairs[i][1]) lo = middle + 1; else hi = middle; }
        if (lo) previous[i] = tails[lo - 1];
        tails[lo] = i;
      }
      const anchors = [];
      for (let i = tails[tails.length - 1]; i !== -1; i = previous[i]) anchors.push(pairs[i]);
      anchors.reverse();
      let nextA = a;
      let nextB = b;
      for (const [ai, bi] of anchors) {
        matches[ai] = bi;
        ranges.push([nextA, ai, nextB, bi]);
        nextA = ai + 1;
        nextB = bi + 1;
      }
      ranges.push([nextA, ae, nextB, be]);
      continue;
    }
    // When the vocabulary is disjoint, even a large gap needs no quadratic work.
    let shared = false;
    for (const norm of countA.keys()) if (countB.has(norm)) { shared = true; break; }
    if (!shared) continue;
    const rows = ae - a + 1;
    const columns = be - b + 1;
    const cells = rows * columns;
    limit(cells, LIMITS.maxAlignmentCells, 'Ambiguous alignment matrix cells');
    charge(cells);
    const dp = new Uint32Array(cells);
    for (let i = rows - 2; i >= 0; i--) {
      for (let j = columns - 2; j >= 0; j--) {
        dp[i * columns + j] = source[a + i].norm === target[b + j].norm
          ? 1 + dp[(i + 1) * columns + j + 1]
          : Math.max(dp[(i + 1) * columns + j], dp[i * columns + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < rows - 1 && j < columns - 1) {
      if (source[a + i].norm === target[b + j].norm) { matches[a + i++] = b + j++; }
      else if (dp[(i + 1) * columns + j] >= dp[i * columns + j + 1]) i++;
      else j++;
    }
  }
  return matches;
}

function sourceTokens(document, options) {
  const ignored = new Set(options.ignorePages);
  const tokens = [];
  const pageStats = [];
  let total = 0;
  for (const page of document.pages) {
    const all = tokenize(page.text, LIMITS.maxSourceTokens);
    total += all.length;
    limit(total, LIMITS.maxSourceTokens, 'Total source tokens');
    const excluded = new Uint8Array(page.text.length);
    if (options.ignorePageEdges) {
      for (const item of page.items) {
        if ((item.y >= 0 && item.y + item.height <= page.height * 0.05) ||
            (item.y >= page.height * 0.95 && item.y + item.height <= page.height)) excluded.fill(1, item.start, item.end);
      }
    }
    let excludedTokens = 0;
    const from = tokens.length;
    for (const token of all) {
      let edge = options.ignorePageEdges;
      if (edge) for (let i = token.start; i < token.end; i++) if (!excluded[i] && !/\s/u.test(page.text[i])) { edge = false; break; }
      if (ignored.has(page.number) || edge) { excludedTokens++; continue; }
      if (page.status === 'text') tokens.push({ ...token, page: page.number, index: tokens.length });
    }
    pageStats.push({ number: page.number, status: ignored.has(page.number) ? 'excluded' : page.status,
      sourceTokens: tokens.length - from, matchedTokens: 0, unmatchedTokens: 0,
      unmatchedNumericTokens: 0, findings: 0, excludedTokens });
  }
  return { tokens, pages: pageStats };
}

function nearestWordIndices(tokens) {
  const left = new Int32Array(tokens.length).fill(-1);
  const right = new Int32Array(tokens.length).fill(-1);
  let previous = -1;
  for (let i = 0; i < tokens.length; i++) { left[i] = previous; if (tokens[i].kind === 'word') previous = i; }
  previous = -1;
  for (let i = tokens.length - 1; i >= 0; i--) { right[i] = previous; if (tokens[i].kind === 'word') previous = i; }
  return { left, right };
}

function matchNumbers(source, target, matches) {
  const { left, right } = nearestWordIndices(source);
  const allTargetNumbers = new Map();
  for (let i = 0; i < target.length; i++) if (target[i].kind === 'number') {
    if (!allTargetNumbers.has(target[i].norm)) allTargetNumbers.set(target[i].norm, []);
    allTargetNumbers.get(target[i].norm).push(i);
  }
  const groups = new Map();
  for (let i = 0; i < source.length; i++) {
    if (source[i].kind !== 'number') continue;
    let l = left[i];
    let r = right[i];
    if (l !== -1 && (source[l].page !== source[i].page || i - l > 8)) l = -1;
    if (r !== -1 && (source[r].page !== source[i].page || r - i > 8)) r = -1;
    // A nearby word that itself failed to align invalidates the numeric context.
    const trusted = (l !== -1 || r !== -1) && (l === -1 || matches[l] !== -1) && (r === -1 || matches[r] !== -1);
    const key = `${source[i].page}:${l}:${r}:${trusted}`;
    if (!groups.has(key)) groups.set(key, { left: l, right: r, trusted, indices: [] });
    groups.get(key).indices.push(i);
  }
  const used = new Set();
  for (const group of groups.values()) {
    if (!group.trusted) continue;
    const start = group.left === -1 ? Math.max(0, matches[group.right] - LIMITS.maxNumericWindowTokens) : matches[group.left] + 1;
    const end = group.right === -1 ? Math.min(target.length, start + LIMITS.maxNumericWindowTokens) : matches[group.right];
    if (end < start || end - start > LIMITS.maxNumericWindowTokens) continue;
    // A missing side may only extend to the nearest target word; do not reach into another sentence/row.
    const candidateIndices = [];
    for (let i = start; i < end; i++) {
      if (target[i].kind === 'word') {
        if (group.left === -1) candidateIndices.length = 0;
        else if (group.right === -1) break;
        else { candidateIndices.length = 0; break; }
      } else candidateIndices.push(i);
    }
    const sourceCounts = new Map();
    const targetCounts = new Map();
    for (const i of group.indices) sourceCounts.set(source[i].norm, (sourceCounts.get(source[i].norm) || 0) + 1);
    for (const i of candidateIndices) targetCounts.set(target[i].norm, (targetCounts.get(target[i].norm) || 0) + 1);
    const balanced = new Set([...sourceCounts].filter(([norm, count]) => targetCounts.get(norm) === count).map(([norm]) => norm));
    const sourceSequence = group.indices.filter(i => balanced.has(source[i].norm));
    const targetSequence = candidateIndices.filter(i => balanced.has(target[i].norm));
    if (sourceSequence.length !== targetSequence.length || sourceSequence.some((i, index) => source[i].norm !== target[targetSequence[index]].norm || used.has(targetSequence[index]))) continue;
    for (let j = 0; j < sourceSequence.length; j++) { matches[sourceSequence[j]] = targetSequence[j]; used.add(targetSequence[j]); }
  }
  return allTargetNumbers;
}

function evidenceBoxes(page, start, end) {
  const result = [];
  // Text items are validated in offset order; binary search avoids scanning a page per finding.
  let lo = 0;
  let hi = page.items.length;
  while (lo < hi) { const middle = (lo + hi) >>> 1; if (page.items[middle].end <= start) lo = middle + 1; else hi = middle; }
  for (let i = lo; i < page.items.length && page.items[i].start < end; i++) {
    const item = page.items[i];
    if (item.end <= start || !item.width || !item.height) continue;
    result.push({ page: page.number, x: item.x, y: item.y, width: item.width, height: item.height });
    limit(result.length, LIMITS.maxBoxesPerFinding, 'Source evidence boxes per finding');
  }
  return result;
}

function lineIndex(markdown) {
  const starts = [0];
  for (let i = 0; i < markdown.length; i++) {
    if (markdown[i] === '\r') { if (markdown[i + 1] === '\n') i++; starts.push(i + 1); }
    else if (markdown[i] === '\n') starts.push(i + 1);
  }
  return starts;
}

function targetEvidence(markdown, lines, token) {
  if (!token) return { targetLine: null, targetText: '', targetStart: null, targetEnd: null };
  let lo = 0;
  let hi = lines.length;
  while (lo + 1 < hi) { const middle = (lo + hi) >>> 1; if (lines[middle] <= token.start) lo = middle; else hi = middle; }
  const lineStart = lines[lo];
  let lineEnd = lo + 1 < lines.length ? lines[lo + 1] : markdown.length;
  while (lineEnd > lineStart && /[\r\n]/.test(markdown[lineEnd - 1])) lineEnd--;
  const start = Math.max(lineStart, Math.min(token.start - Math.floor(LIMITS.maxExcerptChars / 2), lineEnd - LIMITS.maxExcerptChars));
  const end = Math.min(lineEnd, start + LIMITS.maxExcerptChars);
  return { targetLine: lo + 1, targetText: markdown.slice(start, end), targetStart: start, targetEnd: end };
}

/** Compare observed text occurrences, not semantic correctness or visual fidelity. */
export function analyze(input, markdown, inputOptions = {}) {
  const document = validateDocument(input);
  const options = validateOptions(inputOptions, document.pages.length);
  const projection = markdownProjection(markdown);
  const target = tokenize(projection.compact, LIMITS.maxTargetTokens, projection);
  const prepared = sourceTokens(document, options);
  const source = prepared.tokens;
  const matches = new Int32Array(source.length).fill(-1);
  const sourceWords = source.filter(token => token.kind === 'word');
  const targetWords = target.map((token, index) => ({ ...token, index })).filter(token => token.kind === 'word');
  const wordMatches = alignWords(sourceWords, targetWords);
  for (let i = 0; i < sourceWords.length; i++) if (wordMatches[i] !== -1) matches[sourceWords[i].index] = targetWords[wordMatches[i]].index;
  const allTargetNumbers = matchNumbers(source, target, matches);
  const nearestLeft = new Int32Array(source.length).fill(-1);
  const nearestRight = new Int32Array(source.length).fill(-1);
  let previous = -1;
  for (let i = 0; i < source.length; i++) { if (i && source[i].page !== source[i - 1].page) previous = -1; nearestLeft[i] = previous; if (source[i].kind === 'word' && matches[i] !== -1) previous = i; }
  previous = -1;
  for (let i = source.length - 1; i >= 0; i--) { if (i < source.length - 1 && source[i].page !== source[i + 1].page) previous = -1; nearestRight[i] = previous; if (source[i].kind === 'word' && matches[i] !== -1) previous = i; }
  const lines = lineIndex(markdown);
  const findings = [];
  const add = finding => { findings.push(finding); limit(findings.length, LIMITS.maxFindings, 'Review findings'); prepared.pages[finding.page - 1].findings++; };
  let numericTokens = 0;
  let unmatchedNumericTokens = 0;
  let ambiguousNumericTokens = 0;
  for (let i = 0; i < source.length; i++) {
    const token = source[i];
    const stats = prepared.pages[token.page - 1];
    if (token.kind === 'number') numericTokens++;
    if (matches[i] !== -1) { stats.matchedTokens++; continue; }
    const first = i;
    let last = i;
    if (token.kind === 'word') {
      while (last + 1 < source.length && source[last + 1].page === token.page && source[last + 1].kind === 'word' && matches[last + 1] === -1 && last - first < LIMITS.maxTextGroupTokens - 1 && source[last + 1].end - token.start <= LIMITS.maxExcerptChars) last++;
      i = last;
    }
    const page = document.pages[token.page - 1];
    const left = nearestLeft[first];
    const right = nearestRight[last];
    const nearest = left === -1 ? right : right === -1 ? left : first - left <= right - last ? left : right;
    const kind = token.kind === 'number' ? allTargetNumbers.has(token.norm) ? 'ambiguous' : 'number' : 'text';
    if (token.kind === 'number') {
      unmatchedNumericTokens++;
      stats.unmatchedNumericTokens++;
      if (kind === 'ambiguous') ambiguousNumericTokens++;
    }
    const sourceStart = token.start;
    const sourceEnd = source[last].end;
    add({
      id: `f-${token.page}-${sourceStart}-${sourceEnd}-${kind}`,
      kind, severity: 'review', page: token.page,
      sourceText: page.text.slice(sourceStart, sourceEnd), sourceStart, sourceEnd,
      ...targetEvidence(markdown, lines, nearest === -1 ? null : target[matches[nearest]]),
      reason: kind === 'ambiguous'
        ? 'The same numeric text occurs in the visible Markdown, but a unique occurrence in the surrounding text context could not be established. Review its placement and repetition.'
        : kind === 'number'
          ? 'This numeric text was not found in the visible Markdown with the same sign, punctuation, and unit markers. Review the source and the nearby target context.'
          : 'These source words could not be aligned one-to-one in extraction order. Omission, rewording, reordering, or extraction layout may explain the difference.',
      boxes: evidenceBoxes(page, sourceStart, sourceEnd),
    });
  }
  let unverifiedPages = 0;
  for (const page of document.pages) {
    const stats = prepared.pages[page.number - 1];
    stats.unmatchedTokens = stats.sourceTokens - stats.matchedTokens;
    if (stats.status === 'excluded') continue;
    if (page.status !== 'text' || (!stats.sourceTokens && !stats.excludedTokens)) {
      unverifiedPages++;
      add({ id: `f-${page.number}-unverified`, kind: 'unverified', severity: 'info', page: page.number,
        sourceText: '', sourceStart: null, sourceEnd: null, targetLine: null, targetText: '', targetStart: null, targetEnd: null, boxes: [],
        reason: page.status === 'error' ? 'Text extraction failed for this page. Its contents have not been verified.' : 'No comparable native text was extracted from this page. Images, scans, and empty pages remain unverified.' });
    }
  }
  findings.sort((a, b) => a.page - b.page || (a.sourceStart ?? -1) - (b.sourceStart ?? -1));
  const matchedTokens = prepared.pages.reduce((sum, page) => sum + page.matchedTokens, 0);
  const warnings = new Set([
    'Text coverage measures aligned occurrences, not accuracy. Images, OCR correctness, formulas, table relationships, reading order, and the PDF text layer itself require human review.',
    'Evidence boxes identify PDF text runs and may include characters around the highlighted source text. Exported reports contain source and Markdown excerpts.',
    ...document.warnings, ...projection.warnings,
  ]);
  for (const page of document.pages) for (const warning of page.warnings) warnings.add(`Page ${page.number}: ${warning}`);
  if (options.ignorePageEdges || options.ignorePages.length) warnings.add('Explicit exclusions reduce the compared source tokens. Review excluded material separately.');
  return {
    schemaVersion: 1, tool: { ...TOOL },
    source: { name: document.name, sha256: document.sha256, pageCount: document.pages.length, extractor: document.extractor },
    target: { name: options.targetName, characters: markdown.length, lines: lines.length },
    options,
    summary: { sourceTokens: source.length, matchedTokens, unmatchedTokens: source.length - matchedTokens,
      numericTokens, unmatchedNumericTokens, ambiguousNumericTokens, unverifiedPages,
      excludedTokens: prepared.pages.reduce((sum, page) => sum + page.excludedTokens, 0), findings: findings.length },
    pages: prepared.pages, findings, warnings: [...warnings],
  };
}
