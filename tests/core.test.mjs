import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, extractMarkdownText, LIMITS } from '../src/core.mjs';

function page(text, number = 1, overrides = {}) {
  let offset = 0;
  const items = text.split('\n').flatMap((str, index) => {
    const start = offset;
    offset += str.length + 1;
    return str ? [{ start, end: start + str.length, str, x: 40, y: 80 + index * 15, width: Math.min(500, str.length * 5), height: 12 }] : [];
  });
  return { number, width: 600, height: 900, rotation: 0, status: 'text', text, items, warnings: [], ...overrides };
}

function doc(textOrPages) {
  return { schemaVersion: 1, name: 'fixture.pdf', sha256: 'a'.repeat(64), extractor: { name: 'Fixture', version: '1' },
    pages: typeof textOrPages === 'string' ? [page(textOrPages)] : textOrPages, warnings: [] };
}

const check = (source, target, options) => analyze(doc(source), target, options);
const numeric = result => result.findings.filter(finding => finding.kind === 'number' || finding.kind === 'ambiguous');

test('native text in Markdown headings, tables, lists and code has complete observed coverage', () => {
  const source = 'Inventory\nHarbor 42 units\nMeadow 17 units\nTotal 59 units\nstatus ready';
  const markdown = '# Inventory\n\n| Site | Count | Unit |\n|---|---:|---|\n| Harbor | **42** | units |\n| Meadow | 17 | units |\n\n- Total 59 units\n\n```text\nstatus ready\n```';
  const result = check(source, markdown);
  assert.equal(result.summary.matchedTokens, result.summary.sourceTokens);
  assert.equal(result.summary.findings, 0);
  assert.equal(result.summary.numericTokens, 3);
});

test('numbers cannot borrow an equal occurrence from a different context', () => {
  const result = check('North has 41 seats. South has 41 seats.', 'North has 41 seats. South has seats.');
  assert.equal(result.summary.numericTokens, 2);
  assert.equal(result.summary.unmatchedNumericTokens, 1);
  assert.equal(numeric(result)[0].kind, 'ambiguous');
});

test('an undersupplied identical number group leaves each occurrence open for review', () => {
  const result = check('Measurements 7 7 units.', 'Measurements 7 units.');
  assert.equal(numeric(result).length, 2);
  assert.ok(numeric(result).every(finding => finding.kind === 'ambiguous'));
  assert.equal(result.summary.matchedTokens, 2);
});

test('extra equal target occurrences do not establish a unique source number', () => {
  const result = check('Measurements 7 units.', 'Measurements 7 7 units.');
  assert.equal(numeric(result)[0].kind, 'ambiguous');
});

test('numeric order inside a shared word gap must agree', () => {
  const result = check('Measurements 17 41 units.', 'Measurements 41 17 units.');
  assert.equal(numeric(result).length, 2);
  assert.ok(numeric(result).every(finding => finding.kind === 'ambiguous'));
});

test('absent context words prevent a numeric match based only on a repeated digit', () => {
  const result = check('North reserve 40 seats.', 'South reserve 40 seats.');
  // The immediate textual context "reserve ... seats" is retained; this is an
  // occurrence heuristic, not a claim that the North/South relation is correct.
  assert.ok(result.findings.some(finding => finding.kind === 'text' && finding.sourceText === 'North'));
  assert.ok(result.warnings.some(warning => /not accuracy/.test(warning)));
  const changedAdjacent = check('North 40 seats.', 'South 40 seats.');
  assert.equal(numeric(changedAdjacent)[0].kind, 'ambiguous');
});

test('symbol, decimal, exponent and unit differences remain observable', () => {
  for (const [source, target] of [['- 12', '12'], ['.5', '5'], ['+8', '8'], ['1e-3', '1e3'], ['5‰', '5'], ['1,000', '1000'], ['$17', '17']]) {
    const result = check(`Measured ${source} units.`, `Measured ${target} units.`);
    assert.ok(result.summary.unmatchedNumericTokens > 0, `${source} must differ from ${target}`);
  }
});

test('compatibility forms, ligatures, composed accents and minus glyphs retain original evidence', () => {
  const source = 'The oﬃce Café measured −１２％ units.';
  const result = check(source, 'The office Cafe\u0301 measured -12% units.');
  assert.equal(result.summary.unmatchedTokens, 0);
  const missing = check(source, 'The office Cafe\u0301 measured units.');
  const finding = numeric(missing)[0];
  assert.equal(finding.sourceText, '−１２％');
  assert.equal(source.slice(finding.sourceStart, finding.sourceEnd), '−１２％');
});

test('intra-word Markdown markup does not split a visible word', () => {
  assert.equal(check('Reassembled characters remain.', 'Re**assembled** char*acters* remain.').summary.unmatchedTokens, 0);
  assert.equal(check('Capacity 730 seats.', 'Capacity **7**30 seats.').summary.unmatchedTokens, 0);
});

test('Markdown entities are decoded without treating reference digits as content', () => {
  assert.equal(check('Capacity 12% units.', 'Capacity &#49;&#x32;&percnt; units.').summary.unmatchedTokens, 0);
  assert.equal(check('Cafés serve tea.', 'Caf&eacute;s serve tea.').summary.unmatchedTokens, 0);
  const unsupported = extractMarkdownText('Value &frac12; units.');
  assert.ok(!unsupported.text.includes('12'));
  assert.ok(unsupported.warnings.length);
});

test('inline code and fenced code preserve literal HTML and link-looking content', () => {
  const markdown = '`<script>value 71</script>`\n\n```lang99\n[body 73](url74)\n```';
  const { text } = extractMarkdownText(markdown);
  assert.ok(text.includes('<script>value 71</script>'));
  assert.ok(text.includes('[body 73](url74)'));
  assert.ok(!text.includes('lang99'));
});

test('HTML scanners honor quoted delimiters, comments and inert elements', () => {
  const markdown = '<p title="greater > 91">Visible 11</p>\n<span data-a="92">shown 12</span><!--93-->\n<STYLE>.x{z-index:94}</STYLE>\n<script>let x = 95;</script>\n<template>hidden 96</template>\n<b>Kept 13</b>';
  const { text } = extractMarkdownText(markdown);
  for (const hidden of ['91', '92', '93', '94', '95', '96']) assert.ok(!text.includes(hidden));
  for (const shown of ['Visible 11', 'shown 12', 'Kept 13']) assert.ok(text.includes(shown));
  assert.equal(check('Alpha Beta', '<p>Alpha</p><p>Beta</p>').summary.unmatchedTokens, 0);
});

test('closing an inert HTML element in a later paragraph restores visible text', () => {
  const markdown = 'Before <script>ignore 72\n\nstill ignore 73\n\n</script> After 74';
  const { text, warnings } = extractMarkdownText(markdown);
  assert.ok(!text.includes('72') && !text.includes('73'));
  assert.ok(text.includes('After 74'));
  assert.deepEqual(warnings, []);
});

test('Markdown labels survive while explicit destinations and ordered list markers do not', () => {
  const markdown = '2025. 73 **units**\n      [a [17]](target42 "title43")\n\n![plot 19](image20.png)\n\n[reserve 23][ref]\n\n[ref]: /destination24 "title25"';
  const { text } = extractMarkdownText(markdown);
  for (const hidden of ['2025', '42', '43', '20', '24', '25']) assert.ok(!text.includes(hidden), hidden);
  for (const shown of ['73', '17', 'plot 19', 'reserve 23']) assert.ok(text.includes(shown), shown);
});

test('deep containers and escaped table pipes preserve offsets through CRLF and emoji', () => {
  const markdown = '> - 😀 [capacity](url79)\r\n>   **seats**\r\n\r\n| a \\| b | 72 |\r\n|---|---|\r\n| next | 73 |';
  const { text } = extractMarkdownText(markdown);
  assert.equal(text.length, markdown.length);
  assert.equal(text.indexOf('capacity'), markdown.indexOf('capacity'));
  assert.equal(text.indexOf('72'), markdown.indexOf('72'));
  assert.ok(!text.includes('79'));
  for (let i = 0; i < markdown.length; i++) if (/[\r\n]/.test(markdown[i])) assert.equal(text[i], markdown[i]);
});

test('physical Markdown line references remain correct for lone CR and CRLF', () => {
  for (const newline of ['\n', '\r', '\r\n']) {
    const markdown = `# Overview${newline}${newline}Capacity seats.${newline}`;
    const result = check('Overview\nCapacity 730 seats.', markdown);
    const finding = numeric(result)[0];
    assert.equal(finding.targetLine, 3);
    assert.equal(finding.targetText, 'Capacity seats.');
    assert.equal(markdown.slice(finding.targetStart, finding.targetEnd), finding.targetText);
  }
});

test('source ranges and boxes are valid when a number spans multiple text runs', () => {
  const text = 'Capacity 730 seats.';
  const sourcePage = page(text);
  sourcePage.items = [
    { start: 0, end: 10, str: text.slice(0, 10), x: 40, y: 50, width: 70, height: 12 },
    { start: 10, end: text.length, str: text.slice(10), x: 110, y: 50, width: 60, height: 12 },
  ];
  const finding = numeric(check([sourcePage], 'Capacity seats.'))[0];
  assert.equal(finding.sourceText, '730');
  assert.equal(finding.boxes.length, 2);
  assert.ok(finding.boxes.every(box => box.page === 1 && box.height > 0));
});

test('long missing prose is grouped as a reviewable passage rather than a word per finding', () => {
  const source = 'The regional fallback handover procedure requires every operator to inspect the reserve panel and record a note before departure.';
  const result = check(source, '');
  assert.equal(result.findings.length, 1);
  assert.equal(result.findings[0].sourceText, source.slice(0, -1));
  assert.equal(result.summary.unmatchedTokens, result.summary.sourceTokens);
});

test('blank or punctuation-only pages have no misleading completed coverage', () => {
  for (const text of ['', ' ... — ']) {
    const result = check(text, '');
    assert.equal(result.summary.sourceTokens, 0);
    assert.equal(result.summary.unverifiedPages, 1);
    assert.equal(result.findings[0].kind, 'unverified');
  }
});

test('excluded ranges do not suppress a token crossing into the body', () => {
  const sourcePage = page('Reserve 730 seats.');
  sourcePage.items = [
    { start: 0, end: 9, str: sourcePage.text.slice(0, 9), x: 30, y: 10, width: 60, height: 10 },
    { start: 9, end: 18, str: sourcePage.text.slice(9, 18), x: 30, y: 120, width: 60, height: 10 },
  ];
  const result = check([sourcePage], 'seats', { ignorePageEdges: true });
  assert.equal(result.summary.excludedTokens, 1);
  assert.ok(numeric(result).some(finding => finding.sourceText === '730'));
});

test('prototype keys are plain content and unknown input metadata is not copied into reports', () => {
  const source = doc('__proto__ constructor 42 units.');
  source.extra = { secret: 'RAW_UNKNOWN_VALUE' };
  source.pages[0].extra = 'RAW_UNKNOWN_VALUE';
  const result = analyze(source, '__proto__ constructor units.');
  assert.ok(!JSON.stringify(result).includes('RAW_UNKNOWN_VALUE'));
  assert.equal({}.polluted, undefined);
});

test('validation rejects accessors without invoking them and rejects inconsistent provenance', () => {
  const source = doc('Capacity 730 seats.');
  let accessed = false;
  Object.defineProperty(source, 'name', { get() { accessed = true; return 'unsafe'; } });
  assert.throws(() => analyze(source, ''), /data property/);
  assert.equal(accessed, false);
  const bad = doc('Capacity 730 seats.');
  bad.pages[0].items[0].str = 'Different text';
  assert.throws(() => analyze(bad, ''), /offsets/);
  assert.throws(() => check('x', 'x', { typo: true }), /Unknown/);
  assert.throws(() => check('x', 'x', { ignorePages: [1, 1] }), /duplicate/);
  assert.throws(() => check('x', 'x', { ignorePages: [2] }), /integer/);
});

test('limits reject too many visible tokens and expensive repeated-text comparisons', () => {
  assert.throws(() => check('x '.repeat(LIMITS.maxSourceTokens + 1), ''), /limit/);
  assert.throws(() => check('x', 'x '.repeat(LIMITS.maxTargetTokens + 1)), /limit/);
  assert.throws(() => extractMarkdownText('> '.repeat(LIMITS.maxMarkdownDepth + 10) + 'word'), /depth|work|nesting/);
  const source = 'alpha '.repeat(1200) + 'beta '.repeat(1200);
  const target = 'beta '.repeat(1200) + 'alpha '.repeat(1200);
  assert.throws(() => check(source, target), /alignment matrix|Alignment work/i);
});

test('determinism, input immutability and accounting invariants hold across varied small documents', () => {
  let state = 293;
  const random = maximum => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state % maximum; };
  const vocabulary = ['harbor', 'meadow', 'north', 'south', 'seats', 'reserve', '17', '41', '80%'];
  for (let iteration = 0; iteration < 80; iteration++) {
    const parts = Array.from({ length: 5 + random(20) }, () => vocabulary[random(vocabulary.length)]);
    const source = doc(parts.join(' '));
    const target = parts.filter(() => random(4) !== 0).join(' ');
    const before = JSON.stringify(source);
    const result = analyze(source, target);
    assert.deepEqual(analyze(source, target), result);
    assert.equal(JSON.stringify(source), before);
    assert.equal(result.summary.sourceTokens, result.summary.matchedTokens + result.summary.unmatchedTokens);
    assert.equal(result.summary.findings, result.findings.length);
    assert.ok(result.summary.ambiguousNumericTokens <= result.summary.unmatchedNumericTokens);
    assert.ok(result.summary.unmatchedNumericTokens <= result.summary.numericTokens);
    assert.equal(new Set(result.findings.map(finding => finding.id)).size, result.findings.length);
    for (const finding of result.findings) if (finding.kind !== 'unverified') {
      assert.equal(source.pages[finding.page - 1].text.slice(finding.sourceStart, finding.sourceEnd), finding.sourceText);
    }
  }
});
