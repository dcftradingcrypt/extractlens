import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { analyze, extractMarkdownText, LIMITS } from '../src/core.mjs';
import { loadPDF } from '../src/pdf.mjs';
import { createReviewBundle, exportJSON, validateReviewBundle, renderHTMLReport } from '../src/report.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const numericFindings = result => result.findings.filter(f => ['number', 'ambiguous'].includes(f.kind));

function page(text, number = 1, status = 'text') {
  let offset = 0;
  const items = text.split('\n').flatMap((str, index) => {
    const start = offset;
    offset += str.length + 1;
    return str ? [{ start, end: start + str.length, str, x: 50, y: 80 + index * 22, width: Math.min(500, Math.max(1, str.length * 5)), height: 14 }] : [];
  });
  return { number, width: 600, height: 1000, rotation: 0, status, text, items, warnings: [] };
}

function document(textOrPages) {
  const pages = Array.isArray(textOrPages) ? textOrPages : [page(textOrPages)];
  return { schemaVersion: 1, name: 'synthetic.pdf', sha256: digest(JSON.stringify(pages)), extractor: { name: 'Synthetic native runs', version: '1' }, pages, warnings: [] };
}

function resultFor(source, markdown, options = {}) {
  const result = analyze(document(source), markdown, options);
  result.target.sha256 = digest(markdown);
  return result;
}

async function withPDF(name, run) {
  const bytes = new Uint8Array(await readFile(new URL(`../examples/${name}`, import.meta.url)));
  const loaded = await loadPDF(bytes, { name });
  try { return await run(loaded.document, loaded.pdf); }
  finally { await loaded.destroy(); }
}

test('Markdown masking retains exact UTF-16 offsets and physical line breaks', () => {
  const markdown = '# 😀 Capacity\r\n[seats](https://example.invalid/730)\r\n\n`count 12`\n';
  const { text } = extractMarkdownText(markdown);
  assert.equal(text.length, markdown.length);
  for (let index = 0; index < markdown.length; index++) {
    if (markdown[index] === '\n' || markdown[index] === '\r') assert.equal(text[index], markdown[index]);
  }
  assert.equal(text.indexOf('seats'), markdown.indexOf('seats'));
  assert.equal(text.indexOf('count 12'), markdown.indexOf('count 12'));
});

test('Markdown destinations, titles, definitions, HTML attributes and inert blocks cannot supply numbers', () => {
  const markdown = [
    '[Visible 12](https://example.invalid/730 "title 731")',
    '![Alt 13](https://example.invalid/732 "image 733")',
    '[Reference 14][ref]',
    '',
    '[ref]: https://example.invalid/734 "reference 735"',
    '',
    '<span data-count="736">Visible 15</span>',
    '<!-- hidden 737 -->',
    '<script>const hidden = 738;</script>',
    '<style>.a { width: 739px; }</style>',
    '',
    '| Count | Value |',
    '| --- | --- |',
    '| shown | 16 |',
    '',
    '`inline 17`',
    '```text',
    'body 18',
    '```',
  ].join('\n');
  const { text } = extractMarkdownText(markdown);
  for (const hidden of ['730', '731', '732', '733', '734', '735', '736', '737', '738', '739']) {
    assert.ok(!text.includes(hidden), `Hidden markup value ${hidden} must be masked.`);
  }
  for (const visible of ['Visible 12', 'Alt 13', 'Reference 14', 'Visible 15', '16', 'inline 17', 'body 18']) {
    assert.ok(text.includes(visible), `Visible text ${visible} must survive.`);
  }
});

test('a number present only inside a Markdown URL remains a missing source number', () => {
  const result = resultFor('Reserve 730 seats.', 'Reserve [seats](https://example.invalid/730).');
  const findings = numericFindings(result);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].sourceText, '730');
  assert.equal(findings[0].kind, 'number');
});

test('minus, decimal punctuation and percent signs are not erased to force a match', async t => {
  for (const [source, target] of [['-12', '12'], ['−12', '12'], ['12', '-12'], ['1.25', '125'], ['1,25', '1.25'], ['80%', '80']]) {
    await t.test(`${source} versus ${target}`, () => {
      const result = resultFor(`Observed value ${source} units.`, `Observed value ${target} units.`);
      assert.ok(numericFindings(result).some(f => f.sourceText === source));
      assert.ok(result.summary.unmatchedNumericTokens >= 1);
    });
  }
});

test('identical numeric text in distinct complete contexts can align once per occurrence', () => {
  const content = 'Harbor seats 40 available.\nMeadow seats 40 available.';
  const result = resultFor(content, content);
  assert.equal(result.summary.numericTokens, 2);
  assert.equal(result.summary.unmatchedNumericTokens, 0);
  assert.equal(numericFindings(result).length, 0);
});

test('a repeated number cannot be reused to cover a missing occurrence in another row', () => {
  const source = 'Harbor seats 40 available.\nMeadow seats 40 available.';
  const target = 'Harbor seats 40 available.\nMeadow seats available.';
  const result = resultFor(source, target);
  assert.ok(result.summary.unmatchedNumericTokens >= 1);
  assert.ok(numericFindings(result).some(f => f.kind === 'ambiguous' && f.sourceText === '40'));
  assert.ok(result.summary.matchedTokens < result.summary.sourceTokens);
});

test('numbers swapped between clear row contexts remain ambiguous candidates', () => {
  const result = resultFor('Harbor reserve 40 available.\nMeadow reserve 17 available.',
    'Harbor reserve 17 available.\nMeadow reserve 40 available.');
  for (const value of ['40', '17']) {
    assert.ok(numericFindings(result).some(f => f.kind === 'ambiguous' && f.sourceText === value));
  }
});

test('matching digits without any text context do not establish a verified numeric alignment', () => {
  const result = resultFor('40', '40');
  assert.ok(numericFindings(result).some(f => f.kind === 'ambiguous'));
});

test('one target word occurrence cannot cover duplicate source words', () => {
  const result = resultFor('alpha alpha omega', 'alpha omega');
  assert.equal(result.summary.sourceTokens, 3);
  assert.ok(result.summary.matchedTokens <= 2);
  assert.ok(result.summary.unmatchedTokens >= 1);
});

test('blank target text keeps missing source content visible', () => {
  const result = resultFor('Harbor reserve 730 seats.', '');
  assert.equal(result.summary.matchedTokens, 0);
  assert.equal(result.summary.unmatchedTokens, result.summary.sourceTokens);
  assert.ok(numericFindings(result).some(f => f.sourceText === '730'));
});

test('no-text and extraction-error pages are explicitly unverified even with a target transcript', () => {
  const result = resultFor([page('', 1, 'no-text'), page('', 2, 'error')], 'Transcript 730 seats.');
  assert.equal(result.summary.unverifiedPages, 2);
  assert.equal(result.summary.sourceTokens, 0);
  const findings = result.findings.filter(f => f.kind === 'unverified');
  assert.equal(findings.length, 2);
  for (const finding of findings) {
    assert.equal(finding.sourceText, '');
    assert.equal(finding.targetLine, null);
    assert.deepEqual(finding.boxes, []);
  }
});

test('ignoring a page is explicit and reports excluded source tokens', () => {
  const pages = [page('Excluded reserve 730 seats.', 1), page('Visible reserve 19 seats.', 2)];
  const baseline = resultFor(pages, 'Visible reserve 19 seats.');
  const ignored = resultFor(pages, 'Visible reserve 19 seats.', { ignorePages: [1] });
  assert.ok(baseline.findings.some(f => f.page === 1));
  assert.ok(ignored.summary.excludedTokens > 0);
  assert.ok(!ignored.findings.some(f => f.page === 1));
  assert.ok(ignored.summary.sourceTokens < baseline.summary.sourceTokens);
});

test('excluding every native-text page leaves zero checked tokens with exclusions visible', () => {
  const result = resultFor('Excluded reserve 730 seats.', '', { ignorePages: [1] });
  assert.equal(result.summary.sourceTokens, 0);
  assert.equal(result.summary.matchedTokens, 0);
  assert.equal(result.summary.unmatchedTokens, 0);
  assert.ok(result.summary.excludedTokens > 0);
  assert.deepEqual(result.options.ignorePages, [1]);
  assert.equal(numericFindings(result).length, 0);
});

test('edge exclusions remove only wholly contained edge runs', () => {
  const sourcePage = page('Header 77\nCrossing 66\nBody 88\nFooter 99');
  sourcePage.items[0].y = 10;
  sourcePage.items[1].y = 45;
  sourcePage.items[2].y = 200;
  sourcePage.items[3].y = 970;
  const result = resultFor([sourcePage], 'Body 88', { ignorePageEdges: true });
  const numeric = numericFindings(result);
  assert.ok(result.summary.excludedTokens > 0);
  assert.ok(numeric.some(f => f.sourceText === '66'));
  assert.ok(!numeric.some(f => ['77', '99'].includes(f.sourceText)));
});

test('findings preserve source offsets, nearby physical target line, and stable identifiers', () => {
  const source = document('😀 Introduction.\nCapacity 730 seats.');
  const markdown = '# 😀 Introduction.\n\nCapacity seats.\n';
  const original = structuredClone(source);
  const result = analyze(source, markdown);
  const finding = numericFindings(result).find(f => f.sourceText === '730');
  assert.ok(finding);
  assert.equal(source.pages[0].text.slice(finding.sourceStart, finding.sourceEnd), '730');
  assert.equal(finding.targetLine, 3);
  assert.ok(finding.boxes.length >= 1);
  assert.equal(finding.boxes[0].page, 1);
  assert.deepEqual(result, analyze(source, markdown));
  assert.deepEqual(source, original);
});

test('source, Markdown, page and finding limits fail explicitly without partial success', () => {
  assert.throws(() => analyze(document('x'), 'x'.repeat(LIMITS.maxMarkdownChars + 1)), /limit|large|characters|maximum|exceed/i);
  assert.throws(() => analyze(document('x'.repeat(LIMITS.maxSourceChars + 1)), 'x'), /limit|large|characters|maximum|exceed/i);
  const pages = Array.from({ length: LIMITS.maxPages + 1 }, (_, index) => page('', index + 1, 'no-text'));
  assert.throws(() => analyze(document(pages), ''), /limit|large|pages|maximum|exceed/i);
  const numbers = Array.from({ length: LIMITS.maxFindings + 1 }, (_, index) => String(index + 100)).join(' ');
  assert.throws(() => analyze(document(numbers), ''), /limit|large|findings|maximum|exceed/i);
});

test('non-finite source geometry and inconsistent source ranges cannot become valid evidence', () => {
  const geometry = document('Reserve 730 seats.');
  geometry.pages[0].items[0].x = Number.NaN;
  assert.throws(() => analyze(geometry, 'Reserve seats.'));
  const ranges = document('Reserve 730 seats.');
  ranges.pages[0].items[0].end = ranges.pages[0].text.length + 20;
  assert.throws(() => analyze(ranges, 'Reserve seats.'));
});

test('review JSON round trips and binds to the exact input fingerprints and options', () => {
  const result = resultFor('Reserve 730 seats.', 'Reserve seats.');
  const finding = numericFindings(result)[0];
  const reviews = { [finding.id]: { status: 'ignored', reason: 'Synthetic exception inspected.' } };
  const exported = JSON.parse(exportJSON(result, reviews));
  assert.deepEqual({ ...validateReviewBundle(exported, result) }, reviews);
  const wrongTarget = structuredClone(result);
  wrongTarget.target.sha256 = digest('Changed content.');
  assert.throws(() => validateReviewBundle(exported, wrongTarget), /different|match|input|belong/i);
  const wrongSource = structuredClone(result);
  wrongSource.source.sha256 = digest('Changed PDF bytes.');
  assert.throws(() => validateReviewBundle(exported, wrongSource), /different|match|input|belong/i);
  const wrongOptions = structuredClone(result);
  wrongOptions.options.ignorePageEdges = !wrongOptions.options.ignorePageEdges;
  assert.throws(() => validateReviewBundle(exported, wrongOptions), /different|match|input|belong/i);
});

test('review imports reject orphan decisions, unknown states, and ignored findings without a reason', () => {
  const result = resultFor('Reserve 730 seats.', 'Reserve seats.');
  const id = numericFindings(result)[0].id;
  for (const reviews of [{ orphan: { status: 'checked' } }, { [id]: { status: 'approved' } }, { [id]: { status: 'ignored', reason: '  ' } }]) {
    assert.throws(() => createReviewBundle(result, reviews));
  }
  const bundle = createReviewBundle(result);
  bundle.reviews = JSON.parse('{"__proto__":{"status":"checked","reason":"x"}}');
  assert.throws(() => validateReviewBundle(bundle, result));
  assert.equal({}.status, undefined);
});

test('HTML reports escape input names, excerpts and review reasons and contain no active resources', () => {
  const result = resultFor('Reserve 730 seats.', 'Reserve seats.');
  const payload = '<img src=x onerror="alert(1)"><script>alert(2)</script>';
  result.source.name = payload;
  result.target.name = payload;
  result.findings[0].sourceText = payload;
  result.findings[0].targetText = payload;
  result.findings[0].reason = payload;
  const html = renderHTMLReport(result, { [result.findings[0].id]: { status: 'checked', reason: payload } });
  assert.ok(html.includes('&lt;img'));
  assert.doesNotMatch(html, /<(?:script|img|iframe|object|embed|link)\b/i);
  assert.doesNotMatch(html, /<[a-z][^>]*\son[a-z]+\s*=/i);
});

test('untrusted report statistics and page fields cannot inject active HTML', () => {
  const result = resultFor('Reserve 730 seats.', 'Reserve seats.');
  const payload = '<svg onload="alert(1)"></svg>';
  result.summary.sourceTokens = payload;
  result.pages[0].number = payload;
  let html;
  try { html = renderHTMLReport(result); }
  catch (error) { assert.ok(error instanceof Error); return; }
  assert.doesNotMatch(html, /<svg\b/i);
});

test('real demo joins split numeric runs and exposes the intended omissions and image-only page', async () => {
  const [flawed, complete] = await Promise.all(['demo.md', 'demo-complete.md'].map(name => readFile(new URL(`../examples/${name}`, import.meta.url), 'utf8')));
  await withPDF('demo.pdf', source => {
    assert.deepEqual(source.pages.map(p => p.status), ['text', 'text', 'no-text']);
    assert.match(source.pages[0].text, /Reserve capacity:\s*480\s*requests/);
    const before = analyze(source, flawed);
    const after = analyze(source, complete);
    assert.ok(numericFindings(before).some(f => f.page === 1 && f.sourceText === '842'));
    assert.ok(before.findings.some(f => f.kind === 'text' && f.page === 1 && /fallback|regional|handover/.test(f.sourceText)));
    assert.equal(numericFindings(after).length, 0);
    assert.equal(after.summary.unmatchedTokens, 0);
    assert.equal(before.summary.unverifiedPages, 1);
    assert.equal(after.summary.unverifiedPages, 1);
  });
});

test('real rotated PDF evidence stays within its rotated viewport', async () => {
  await withPDF('rotated.pdf', source => {
    const sourcePage = source.pages[0];
    assert.equal(sourcePage.rotation, 90);
    assert.ok(sourcePage.width > sourcePage.height);
    assert.match(sourcePage.text, /376/);
    const result = analyze(source, sourcePage.text.replace('376', ''));
    const finding = numericFindings(result).find(f => f.sourceText === '376');
    assert.ok(finding?.boxes.length);
    for (const box of finding.boxes) {
      assert.ok(box.x >= 0 && box.y >= 0);
      assert.ok(box.width > 0 && box.height > 0);
      assert.ok(box.x + box.width <= sourcePage.width + 1);
      assert.ok(box.y + box.height <= sourcePage.height + 1);
    }
  });
});

test('real Japanese CID-font PDF exposes Unicode text and aligns its complete transcript', async () => {
  const markdown = await readFile(new URL('../examples/cjk.md', import.meta.url), 'utf8');
  await withPDF('cjk.pdf', source => {
    assert.equal(source.pages[0].status, 'text');
    assert.match(source.pages[0].text, /東京拠点の予備席は37席です/);
    const result = analyze(source, markdown);
    assert.equal(result.summary.unmatchedTokens, 0);
    assert.equal(numericFindings(result).length, 0);
    const missing = analyze(source, markdown.replace('37', ''));
    assert.ok(numericFindings(missing).some(f => f.sourceText === '37'));
  });
});

test('real scanned PDF remains unverified, and malformed or locked PDF fails clearly', async () => {
  await withPDF('scanned.pdf', source => {
    const result = analyze(source, 'Batch 219 / Recorded amount 58');
    assert.equal(result.summary.unverifiedPages, 1);
    assert.equal(result.summary.sourceTokens, 0);
    assert.ok(result.findings.some(f => f.kind === 'unverified'));
  });
  for (const name of ['malformed.pdf', 'encrypted.pdf']) {
    const bytes = new Uint8Array(await readFile(new URL(`../examples/${name}`, import.meta.url)));
    await assert.rejects(() => loadPDF(bytes, { name }), name === 'encrypted.pdf' ? /password|unlock/i : /invalid|malformed|read|structure|pdf/i);
  }
});
