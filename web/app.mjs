import { analyze, LIMITS } from '../src/core.mjs';
import { loadPDF, renderPDFPage, PDF_LIMITS } from '../src/pdf.mjs';
import { exportJSON, renderHTMLReport, validateReviewBundle } from '../src/report.mjs';

const strings = {
  en: {
    skip: 'Skip to review workspace', brandCaption: 'PDF → Markdown review', localBadge: 'Local · no uploads', help: 'What this checks', workspaceTitle: 'A closer look at your conversion.', intro: 'Check unaligned text against the original page, then record your review.', syntheticDemo: 'Synthetic sample', loadDemo: 'Try a sample', clear: 'Clear', sourcePdf: 'Source PDF', choosePdf: 'Choose or drop a PDF', pdfHint: 'The original document', convertedMarkdown: 'Converted Markdown', chooseMarkdown: 'Choose a file or paste below', markdownHint: 'From any converter', check: 'Check conversion', recheck: 'Recheck', checking: 'Checking…', ignoreEdges: 'Skip page headers & footers', edgeHint: 'top / bottom 5%', scopeNote: 'Text alignment, not a correctness score.', dismiss: 'Dismiss message', summaryLabel: 'Review summary', readyWhenYouAre: 'Ready when you are', summaryHint: 'Add both documents to start.', readyToCheck: 'Ready to check', readyHint: 'Check the conversion to locate review candidates.', checkComplete: 'Check complete', outOfDate: 'Inputs changed', notMeasured: 'Not measured', resultMeta: '{tokens} text occurrences · {open} open findings', excludedMeta: ' · {count} excluded', noTextMeasured: 'No source text was checked. Unverified areas remain outside this check.', unmatchedNumbers: 'Numbers to review', unalignedPassages: 'Unaligned passages', ambiguousNumbers: 'Of these, ambiguous', unverifiedPages: 'Unverified pages', saveReview: 'Save review', exportReport: 'Export report', importReview: 'Import review', reportPrivacy: 'Reports contain text excerpts. Check before sharing.', staleMessage: 'The inputs changed. Run the check again to refresh findings and review decisions.', workspaceLabel: 'Document review workspace', reviewQueue: 'Review queue', findings: 'Findings', searchFindings: 'Search findings', kindFilter: 'Finding kind', allKinds: 'All kinds', numbers: 'Numbers', text: 'Text', ambiguous: 'Ambiguous', unverified: 'Unverified', pageFilter: 'Page', allPages: 'All pages', show: 'Show', allDecisions: 'All decisions', open: 'Open', checked: 'Checked', ignored: 'Ignored', findingsEmptyTitle: 'Start with the evidence.', findingsEmpty: 'Unaligned passages and numbers will appear here after a check.', noMatchesTitle: 'No matching findings.', noMatches: 'Try another filter or a different search.', noFindingsTitle: 'No unaligned text found.', noFindings: 'No candidates were found in the text checked. Images, formulas, table relationships, and reading order still need review.', nothingCheckedTitle: 'No source text was checked.', nothingChecked: 'The text may have been excluded or unavailable. Check the options and the unverified pages.', showMore: 'Show more', listCount: '{shown} of {total}', yourReview: 'Your review', viewSource: 'View PDF', viewMarkdown: 'Go to Markdown', decision: 'Decision', reviewNote: 'Note (optional)', reviewNoteRequired: 'Reason (required)', reviewNotePlaceholder: 'What did you find on the original page?', saveDecision: 'Save decision', sessionNote: 'Kept in this tab. Save review to keep your decisions.', originalDocument: 'Original document', sourcePage: 'Source page', pdfSource: 'PDF source', previousPage: 'Previous page', nextPage: 'Next page', page: 'Page', pageNumber: 'Page number', zoomOut: 'Zoom out', zoomIn: 'Zoom in', fit: 'Fit', pdfViewer: 'PDF viewer. Use left and right arrow keys to change pages.', pdfEmptyTitle: 'Keep the original in sight.', pdfEmpty: 'Add a PDF to inspect its pages. Findings will take you straight to the source.', renderingPage: 'Rendering page…', sourceFooter: 'Highlights mark extracted text spans.', reviewCandidate: 'Review candidate', conversionOutput: 'Conversion output', editable: 'Editable', edited: 'Edited · recheck', editorContext: 'Select a finding to locate its nearest context.', focusLine: 'Focus line', markdownEditor: 'Markdown editor', editorPlaceholder: '# Your converted document\n\nPaste Markdown here, or choose a file above.', downloadMd: 'Download .md', footerLimit: 'A review aid, not proof of accuracy. Images, formulas, table relationships, and reading order need a human check.', whatIsChecked: 'What is checked?', close: 'Close', helpLead: 'ExtractLens compares text extracted from a PDF with the visible text in Markdown. It helps you decide where to look.', helpFindingsTitle: 'Read a finding as a question', helpFindings: '“Unmatched” means an occurrence could not be aligned. It may be missing, deliberately omitted, or written in a different order. Repeated numbers can be ambiguous. Ambiguous numbers are included in the number total. Check the original page before deciding.', helpLimitsTitle: 'What remains unverified', helpLimits: 'This check does not verify images, handwriting, formula meaning, table relationships, reading order, or whether a PDF’s text layer accurately represents its page. Pages with no extractable text are marked unverified. Highlights can include nearby characters because they follow PDF text spans.', helpPrivacyTitle: 'Your files, your review', helpPrivacy: 'Files are processed in this browser tab and are not uploaded. There is no automatic saving. JSON and HTML exports include text excerpts; review them before sharing. Imported decisions must match the exact inputs and check options.', helpKeyboardTitle: 'Keyboard shortcuts', helpKeyboard: 'Ctrl / ⌘ + Enter runs the check. Use ↑ / ↓ in the finding list to move between findings, and ← / → in the PDF viewer to change pages.', warnings: 'Check notes', gotIt: 'Got it', openingPdf: 'Reading the PDF text layer…', openingMarkdown: 'Reading Markdown…', openingDemo: 'Opening the synthetic sample…', comparing: 'Aligning the extracted text…', pageProgress: 'Reading page {page} of {total}…', pdfMeta: '{pages} pages · {extractor}', mdMeta: '{chars} characters · editable below', editorStats: '{chars} chars · {lines} lines', pageShort: 'p. {page}', lineShort: 'Line {line}', nearestContext: 'Nearest aligned context · line {line}', noAlignedContext: 'No aligned Markdown context for this finding.', selectedSource: 'Selected: {text}', numberKind: 'Number', textKind: 'Text passage', ambiguousKind: 'Ambiguous number', unverifiedKind: 'Unverified page', unverifiedText: 'This page could not be checked.', noContext: 'No aligned context', needBoth: 'Add a PDF and Markdown before running the check.', reasonRequired: 'Add a reason before ignoring this finding.', decisionSaved: 'Review decision saved in this tab.', reviewImported: 'Imported {count} review decisions for these exact inputs.', recheckFirst: 'Run the check again before using review results.', sampleReady: 'Synthetic sample: a number and a passage were omitted. Page 3 has no extractable text.', noCandidatesNotice: 'No review candidates were found in the text checked. This is not a guarantee of conversion accuracy.', cleared: 'Workspace cleared.', pdfOnly: 'Choose a PDF for the source document.', dropHint: 'Drop a PDF or Markdown file onto its input card.', checkFailed: 'The check could not finish: {message}', pdfFailed: 'The PDF could not be opened: {message}', markdownFailed: 'The Markdown file could not be read: {message}', demoFailed: 'The sample could not be opened: {message}', reviewFailed: 'The review could not be imported: {message}', exportFailed: 'The export could not be created: {message}', renderFailed: 'This page could not be rendered: {message}', pageRange: 'Enter a page between 1 and {total}.', fileReadError: 'Please choose the file again.', secureContext: 'Fingerprinting needs a secure browser context. Open ExtractLens on HTTPS or localhost.', checkNotes: '{count} check notes', reportSaved: 'Report downloaded. It includes excerpts from your documents.', reviewSaved: 'Review downloaded. It includes excerpts and your decisions.', markdownSaved: 'Markdown downloaded.', pdfChooseAria: 'Choose source PDF', mdChooseAria: 'Choose Markdown file', reviewChooseAria: 'Import saved review', currentPdfPage: 'Original PDF, page {page}', selectionAria: '{kind}: {text}, page {page}', headerExcluded: 'Page edges excluded', checkingText: 'Checking the text layer', unknownError: 'An unexpected error occurred. Please try again.'
  },
  ja: {
    skip: 'レビュー画面へ移動', brandCaption: 'PDF → Markdown の確認', localBadge: 'ローカル処理 · 送信なし', help: '確認できること', workspaceTitle: '変換した文書を、原本と見比べる。', intro: '対応を確認できなかった箇所を原ページで確かめ、判断を記録します。', syntheticDemo: '架空のサンプル', loadDemo: 'サンプルを試す', clear: 'クリア', sourcePdf: '元の PDF', choosePdf: 'PDF を選択・ドロップ', pdfHint: '変換前の文書', convertedMarkdown: '変換後の Markdown', chooseMarkdown: 'ファイルを選ぶか、下に貼り付け', markdownHint: 'どの変換ツールの出力でも', check: '変換結果を確認', recheck: '再チェック', checking: '確認中…', ignoreEdges: 'ヘッダー・フッターを除外', edgeHint: '上下それぞれ 5%', scopeNote: '文字の対応を確認します。正確性の採点ではありません。', dismiss: 'メッセージを閉じる', summaryLabel: '確認結果の概要', readyWhenYouAre: '文書を待っています', summaryHint: 'PDF と Markdown を追加してください。', readyToCheck: '準備できました', readyHint: 'チェックを実行して、確認候補を見つけましょう。', checkComplete: 'チェック完了', outOfDate: '入力が変更されました', notMeasured: '未計測', resultMeta: '文字の出現 {tokens} 件 · 未確認 {open} 件', excludedMeta: ' · 除外 {count} 件', noTextMeasured: '照合した原文はありません。未検証の部分は、このチェックの対象外です。', unmatchedNumbers: '要確認の数字', unalignedPassages: '未対応の文章', ambiguousNumbers: 'うち対応があいまい', unverifiedPages: '未検証のページ', saveReview: 'レビューを保存', exportReport: 'レポート出力', importReview: '読込', reportPrivacy: '出力には文書の抜粋を含みます。共有前にご確認ください。', staleMessage: '入力が変わりました。再チェックして、指摘とレビュー判断を更新してください。', workspaceLabel: '文書レビュー画面', reviewQueue: '確認する箇所', findings: '指摘一覧', searchFindings: '指摘を検索', kindFilter: '指摘の種類', allKinds: 'すべての種類', numbers: '数字', text: '文章', ambiguous: 'あいまい', unverified: '未検証', pageFilter: 'ページ', allPages: 'すべてのページ', show: '表示', allDecisions: 'すべての判断', open: '未確認', checked: '確認済み', ignored: '除外判断', findingsEmptyTitle: '原文を手がかりに。', findingsEmpty: 'チェックすると、対応を確認できなかった文章や数字がここに並びます。', noMatchesTitle: '該当する指摘はありません。', noMatches: 'フィルターや検索語を変えてください。', noFindingsTitle: '未対応の文字は見つかりませんでした。', noFindings: '照合した文字に確認候補はありません。画像、数式、表の関係、読み順は別途確認が必要です。', nothingCheckedTitle: '照合した原文がありません。', nothingChecked: '文字が除外されたか、抽出できなかった可能性があります。設定と未検証ページをご確認ください。', showMore: 'さらに表示', listCount: '{shown} / {total} 件', yourReview: 'あなたの確認', viewSource: 'PDF を見る', viewMarkdown: 'Markdown へ', decision: '判断', reviewNote: 'メモ（任意）', reviewNoteRequired: '理由（必須）', reviewNotePlaceholder: '原ページで何を確認しましたか？', saveDecision: '判断を保存', sessionNote: 'このタブ内に保持します。残すにはレビューを保存してください。', originalDocument: '変換前の文書', sourcePage: '原ページ', pdfSource: 'PDF 原本', previousPage: '前のページ', nextPage: '次のページ', page: 'ページ', pageNumber: 'ページ番号', zoomOut: '縮小', zoomIn: '拡大', fit: '幅に合わせる', pdfViewer: 'PDF ビューアー。左右の矢印キーでページを移動できます。', pdfEmptyTitle: 'いつでも原本を見ながら。', pdfEmpty: 'PDF を追加するとページを表示します。指摘を選べば、原文の位置に移動できます。', renderingPage: 'ページを表示中…', sourceFooter: 'ハイライトは抽出した文字の範囲です。', reviewCandidate: '確認候補', conversionOutput: '変換後の内容', editable: '編集できます', edited: '編集済み · 再チェック', editorContext: '指摘を選ぶと、近くの対応箇所へ移動します。', focusLine: '行を編集', markdownEditor: 'Markdown エディター', editorPlaceholder: '# 変換後の文書\n\nMarkdown を貼り付けるか、上でファイルを選択してください。', downloadMd: '.md を保存', footerLimit: '確認を助けるツールです。正確性の証明ではありません。画像、数式、表の関係、読み順は人による確認が必要です。', whatIsChecked: '確認できることは？', close: '閉じる', helpLead: 'PDF から抽出した文字と、Markdown の表示内容を照合します。どこを見直すかを決めるための道具です。', helpFindingsTitle: '指摘は、確認のきっかけです', helpFindings: '「未対応」は、その出現箇所を照合できなかったという意味です。欠落、意図した省略、読み順の違いなどが考えられます。同じ数字が別の場所にある場合は、あいまいと表示します。あいまいな数字は「要確認の数字」に含まれます。判断前に原ページをご確認ください。', helpLimitsTitle: '検証できないこと', helpLimits: '画像、手書き、数式の意味、表の行列の関係、読み順、PDF の文字層が紙面と合っているかは確認しません。文字を抽出できないページは未検証です。ハイライトは PDF の文字のまとまりを使うため、周辺の文字も含むことがあります。', helpPrivacyTitle: '文書とレビューの扱い', helpPrivacy: 'ファイルはこのブラウザーのタブ内で処理し、アップロードしません。自動保存はしません。JSON・HTML 出力には文書の抜粋を含むため、共有前にご確認ください。レビューの再読込には、入力ファイルとチェック設定の一致が必要です。', helpKeyboardTitle: 'キーボード操作', helpKeyboard: 'Ctrl / ⌘ + Enter でチェックを実行。指摘一覧では ↑ / ↓ で指摘を移動し、PDF ビューアーでは ← / → でページを切り替えます。', warnings: 'チェックの注記', gotIt: 'わかりました', openingPdf: 'PDF の文字層を読み取っています…', openingMarkdown: 'Markdown を読み込んでいます…', openingDemo: '架空のサンプルを開いています…', comparing: '抽出した文字を照合しています…', pageProgress: '{total} ページ中 {page} ページを読み取り中…', pdfMeta: '{pages} ページ · {extractor}', mdMeta: '{chars} 文字 · 下で編集できます', editorStats: '{chars} 文字 · {lines} 行', pageShort: 'p. {page}', lineShort: '{line} 行目', nearestContext: '近くの対応箇所 · {line} 行目', noAlignedContext: 'この指摘に対応する Markdown の位置は不明です。', selectedSource: '選択中: {text}', numberKind: '数字', textKind: '文章', ambiguousKind: 'あいまいな数字', unverifiedKind: '未検証ページ', unverifiedText: 'このページは確認できませんでした。', noContext: '対応位置は不明', needBoth: 'PDF と Markdown を追加してからチェックしてください。', reasonRequired: '除外判断には理由を入力してください。', decisionSaved: '判断をこのタブ内に保存しました。', reviewImported: '同じ入力に対する {count} 件の判断を読み込みました。', recheckFirst: 'レビュー結果を使う前に再チェックしてください。', sampleReady: '架空のサンプルです。数字と短い文章を意図的に省略しています。3 ページ目には抽出できる文字がありません。', noCandidatesNotice: '照合した文字には確認候補がありませんでした。変換の正確性を保証するものではありません。', cleared: '作業画面をクリアしました。', pdfOnly: '元の文書には PDF を選択してください。', dropHint: 'PDF または Markdown を、それぞれの入力欄へドロップしてください。', checkFailed: 'チェックを完了できませんでした: {message}', pdfFailed: 'PDF を開けませんでした: {message}', markdownFailed: 'Markdown を読み込めませんでした: {message}', demoFailed: 'サンプルを開けませんでした: {message}', reviewFailed: 'レビューを読み込めませんでした: {message}', exportFailed: '出力を作成できませんでした: {message}', renderFailed: 'ページを表示できませんでした: {message}', pageRange: '1〜{total} のページ番号を入力してください。', fileReadError: 'もう一度ファイルを選択してください。', secureContext: 'ファイルの照合情報を作るには、安全なブラウザー環境が必要です。HTTPS または localhost で開いてください。', checkNotes: '注記 {count} 件', reportSaved: 'レポートを保存しました。文書の抜粋を含みます。', reviewSaved: 'レビューを保存しました。文書の抜粋と判断を含みます。', markdownSaved: 'Markdown を保存しました。', pdfChooseAria: '元の PDF を選択', mdChooseAria: 'Markdown ファイルを選択', reviewChooseAria: '保存したレビューを読込', currentPdfPage: '元の PDF、{page} ページ目', selectionAria: '{kind}: {text}、{page} ページ', headerExcluded: 'ページの上下を除外', checkingText: '文字層を確認中', unknownError: '予期しないエラーが起きました。もう一度お試しください。'
  }
};

Object.assign(strings.en, { pdfTooLarge: 'This PDF exceeds the {size} MB limit. Split it into a smaller document.', markdownTooLarge: 'Markdown exceeds the {count}-character limit. Split it into a smaller document; the input was not truncated.', reviewTooLarge: 'This review file exceeds the 64 MB import limit.', invalidUtf8: 'This file is not valid UTF-8. Save it with UTF-8 encoding and try again.' });
Object.assign(strings.ja, { fit: '全幅', pdfTooLarge: 'この PDF は上限の {size} MB を超えています。文書を小さく分割してください。', markdownTooLarge: 'Markdown が上限の {count} 文字を超えています。小さく分割してください。入力を途中で切り捨てることはしません。', reviewTooLarge: 'このレビューは読込上限の 64 MB を超えています。', invalidUtf8: 'このファイルは正しい UTF-8 ではありません。UTF-8 形式で保存し直してください。' });

const $ = (id) => document.getElementById(id);
const emptyMap = () => Object.create(null);
const state = {
  locale: 'en', generation: 0, pdfTicket: 0, mdTicket: 0, analysisTicket: 0, renderTicket: 0, importTicket: 0,
  session: null, source: null, markdown: '', targetName: 'converted.md', hasMarkdown: false,
  result: null, stale: false, reviews: emptyMap(), drafts: emptyMap(), selectedId: null,
  page: 1, zoom: 1, renderInfo: null, renderedPage: null, focusLine: null,
  kind: 'all', pageFilter: 'all', reviewFilter: 'all', search: '', listLimit: 100,
  loadingPDF: false, loadingMarkdown: false, demoLoading: false, analyzing: false, demo: false,
  pdfController: null, renderController: null, demoController: null, progress: '',
  pendingPDFName: '', pendingMarkdownName: '', lineCount: 1
};

const t = (key, values = {}) => (strings[state.locale][key] ?? strings.en[key] ?? key).replace(/\{(\w+)\}/g, (match, name) => Object.hasOwn(values, name) ? String(values[name]) : match);
const number = (value) => new Intl.NumberFormat(state.locale === 'ja' ? 'ja-JP' : 'en-US').format(Number.isFinite(Number(value)) ? Number(value) : 0);
const asText = (value) => value == null ? '' : String(value);
const shortText = (value, max = 170) => {
  const text = asText(value).replace(/\s+/gu, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};
const errorText = (error) => error instanceof Error && error.message ? error.message : t('unknownError');
function decodeUTF8(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error(t('invalidUtf8')); }
}
const isAbort = (error) => error?.name === 'AbortError';
const busy = () => state.loadingPDF || state.loadingMarkdown || state.demoLoading || state.analyzing;
const usable = () => Boolean(state.result && !state.stale && !busy());
const findings = () => state.result?.findings ?? [];
const selectedFinding = () => findings().find((finding) => finding.id === state.selectedId) ?? null;
const reviewFor = (id) => Object.hasOwn(state.reviews, id) ? state.reviews[id] : { status: 'open', reason: '' };
const kindLabel = (kind) => t(({ number: 'numberKind', text: 'textKind', ambiguous: 'ambiguousKind', unverified: 'unverifiedKind' })[kind] ?? 'textKind');

function makeElement(tag, className = '', text = null) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== null) element.textContent = asText(text);
  return element;
}

function setNotice(message, kind = 'info') {
  $('noticeText').textContent = message;
  $('notice').dataset.kind = kind;
  $('notice').hidden = !message;
}

function clearNotice() { setNotice(''); }

function destroySession(session) {
  if (!session) return;
  try { Promise.resolve(session.destroy()).catch(() => {}); } catch { /* Already destroyed. */ }
}

function updateLanguage() {
  document.documentElement.lang = state.locale;
  document.title = state.locale === 'ja' ? 'ExtractLens — PDF と Markdown の確認' : 'ExtractLens — PDF to Markdown review';
  for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = t(element.dataset.i18n);
  for (const element of document.querySelectorAll('[data-i18n-placeholder]')) element.placeholder = t(element.dataset.i18nPlaceholder);
  for (const element of document.querySelectorAll('[data-i18n-aria]')) element.setAttribute('aria-label', t(element.dataset.i18nAria));
  $('langEn').setAttribute('aria-pressed', String(state.locale === 'en'));
  $('langJa').setAttribute('aria-pressed', String(state.locale === 'ja'));
  $('helpButton').title = t('help');
  $('pdfFile').setAttribute('aria-label', t('pdfChooseAria'));
  $('mdFile').setAttribute('aria-label', t('mdChooseAria'));
  $('reviewFile').setAttribute('aria-label', t('reviewChooseAria'));
  updatePageOptions();
  renderAll();
}

function updateInputLabels() {
  $('pdfName').textContent = state.loadingPDF && state.pendingPDFName ? state.pendingPDFName : state.source?.name || t('choosePdf');
  $('pdfName').title = state.source?.name || '';
  $('pdfMeta').textContent = state.loadingPDF ? t('openingPdf') : state.source ? t('pdfMeta', { pages: number(state.source.pages.length), extractor: state.source.extractor?.name || 'PDF text' }) : t('pdfHint');
  $('mdName').textContent = state.loadingMarkdown && state.pendingMarkdownName ? state.pendingMarkdownName : state.hasMarkdown ? state.targetName : t('chooseMarkdown');
  $('mdName').title = state.hasMarkdown ? state.targetName : '';
  $('mdMeta').textContent = state.loadingMarkdown ? t('openingMarkdown') : state.hasMarkdown ? t('mdMeta', { chars: number(state.markdown.length) }) : t('markdownHint');
  $('demoBadge').hidden = !state.demo;
}

function updateControls() {
  const running = busy();
  const valid = usable();
  $('analyzeButton').disabled = !state.source || !state.hasMarkdown || state.markdown.length > LIMITS.maxMarkdownChars || running;
  $('analyzeButton').querySelector('[data-i18n]').textContent = state.analyzing ? t('checking') : state.stale ? t('recheck') : t('check');
  $('recheckButton').disabled = $('analyzeButton').disabled;
  $('demoButton').disabled = running;
  $('pdfDrop').disabled = state.loadingPDF || state.demoLoading || state.analyzing;
  $('mdDrop').disabled = state.loadingMarkdown || state.demoLoading || state.analyzing;
  $('pdfFile').disabled = $('pdfDrop').disabled;
  $('mdFile').disabled = $('mdDrop').disabled;
  $('markdownEditor').readOnly = state.demoLoading || state.analyzing;
  $('ignoreEdges').disabled = state.demoLoading || state.analyzing;
  for (const id of ['saveJson', 'saveHtml', 'importReview', 'findingSearch', 'kindFilter', 'pageFilter', 'reviewFilter']) $(id).disabled = !valid;
  for (const id of ['saveJson', 'saveHtml', 'importReview']) $(id).title = state.stale ? t('recheckFirst') : '';
  $('downloadMarkdown').disabled = !state.hasMarkdown || state.demoLoading;
  $('reviewFile').disabled = !valid;
  $('staleBanner').hidden = !state.stale;
  $('workspace').classList.toggle('is-stale', state.stale);
  $('workspace').setAttribute('aria-busy', String(state.analyzing));
  $('editorBadge').textContent = state.stale ? t('edited') : t('editable');
  $('editorBadge').dataset.state = state.stale ? 'stale' : 'ready';
  const pageCount = state.source?.pages.length ?? 0;
  const pageEnabled = Boolean(state.session && !state.loadingPDF && !state.demoLoading);
  $('previousPage').disabled = !pageEnabled || state.page <= 1;
  $('nextPage').disabled = !pageEnabled || state.page >= pageCount;
  $('pageInput').disabled = !pageEnabled;
  $('pageInput').value = String(state.page);
  $('pageInput').max = String(pageCount || 1);
  $('pageTotal').textContent = `/ ${pageCount ? number(pageCount) : '—'}`;
  $('zoomOut').disabled = !pageEnabled || state.zoom <= 0.6;
  $('zoomIn').disabled = !pageEnabled || state.zoom >= 2.5;
  $('fitPage').disabled = !pageEnabled;
  $('fitPage').textContent = state.zoom === 1 ? t('fit') : `${Math.round(state.zoom * 100)}%`;
  const sourcePage = state.source?.pages.find((page) => page.number === state.page);
  $('pdfTextBadge').textContent = sourcePage && sourcePage.status !== 'text' ? t('unverifiedKind') : t('pdfSource');
  const selected = selectedFinding();
  for (const id of ['reviewStatus', 'reviewReason', 'saveDecision', 'viewSource']) $(id).disabled = !valid || !selected;
  $('viewMarkdown').disabled = !valid || !selected || !selected.targetLine;
  $('progressRow').hidden = !running;
  $('progressText').textContent = state.analyzing ? t('comparing') : state.demoLoading ? t('openingDemo') : state.loadingPDF ? state.progress || t('openingPdf') : state.loadingMarkdown ? t('openingMarkdown') : '';
}

function renderSummary() {
  const result = state.result;
  const status = $('resultStatus');
  if (!result) {
    status.dataset.state = 'empty';
    status.textContent = state.source && state.hasMarkdown ? t('readyToCheck') : t('readyWhenYouAre');
    $('resultMeta').textContent = state.source && state.hasMarkdown ? t('readyHint') : t('summaryHint');
    for (const id of ['numberCount', 'textCount', 'ambiguousCount', 'unverifiedCount']) $(id).textContent = '—';
    return;
  }
  const summary = result.summary;
  const open = findings().filter((finding) => reviewFor(finding.id).status === 'open').length;
  const measured = summary.sourceTokens > 0;
  status.dataset.state = state.stale ? 'stale' : measured ? 'ready' : 'empty';
  status.textContent = state.stale ? t('outOfDate') : measured ? t('checkComplete') : t('notMeasured');
  $('resultMeta').textContent = measured ? t('resultMeta', { tokens: number(summary.sourceTokens), open: number(open) }) + (summary.excludedTokens ? t('excludedMeta', { count: number(summary.excludedTokens) }) : '') : t('noTextMeasured') + (summary.excludedTokens ? t('excludedMeta', { count: number(summary.excludedTokens) }) : '');
  $('numberCount').textContent = number(summary.unmatchedNumericTokens);
  $('textCount').textContent = number(findings().filter((finding) => finding.kind === 'text').length);
  $('ambiguousCount').textContent = number(summary.ambiguousNumericTokens);
  $('unverifiedCount').textContent = number(summary.unverifiedPages);
}

function updatePageOptions() {
  const select = $('pageFilter');
  const all = makeElement('option', '', t('allPages'));
  all.value = 'all';
  const fragment = document.createDocumentFragment();
  fragment.append(all);
  for (const page of state.source?.pages ?? []) {
    const option = makeElement('option', '', `${t('page')} ${number(page.number)}`);
    option.value = String(page.number);
    fragment.append(option);
  }
  select.replaceChildren(fragment);
  if (![...select.options].some((option) => option.value === state.pageFilter)) state.pageFilter = 'all';
  select.value = state.pageFilter;
}

function filteredFindings() {
  const query = state.search.trim().toLocaleLowerCase();
  return findings().filter((finding) => {
    if (state.kind !== 'all' && finding.kind !== state.kind) return false;
    if (state.pageFilter !== 'all' && String(finding.page) !== state.pageFilter) return false;
    if (state.reviewFilter !== 'all' && reviewFor(finding.id).status !== state.reviewFilter) return false;
    if (query && ![finding.sourceText, finding.targetText, finding.reason, reviewFor(finding.id).reason, String(finding.page)].some((value) => asText(value).toLocaleLowerCase().includes(query))) return false;
    return true;
  });
}

function listEmpty(title, text) {
  const box = makeElement('div', 'empty-findings');
  box.append(makeElement('span', 'empty-rule'), makeElement('h3', '', title), makeElement('p', '', text));
  return box;
}

function renderFindings() {
  const list = $('findingList');
  const focused = list.contains(document.activeElement);
  const scroll = list.scrollTop;
  const available = filteredFindings();
  $('findingCount').textContent = number(available.length);
  $('listFooter').hidden = available.length === 0;
  $('listSummary').textContent = t('listCount', { shown: number(Math.min(available.length, state.listLimit)), total: number(available.length) });
  $('loadMore').hidden = available.length <= state.listLimit;
  $('loadMore').disabled = !usable();
  if (!state.result) {
    list.replaceChildren(listEmpty(t('findingsEmptyTitle'), t('findingsEmpty')));
    return;
  }
  if (!available.length) {
    const noSource = state.result.summary.sourceTokens === 0;
    const isFiltered = findings().length > 0;
    list.replaceChildren(listEmpty(t(isFiltered ? 'noMatchesTitle' : noSource ? 'nothingCheckedTitle' : 'noFindingsTitle'), t(isFiltered ? 'noMatches' : noSource ? 'nothingChecked' : 'noFindings')));
    return;
  }
  const fragment = document.createDocumentFragment();
  for (const finding of available.slice(0, state.listLimit)) {
    const item = makeElement('div', 'finding-item');
    item.setAttribute('role', 'listitem');
    const button = makeElement('button', 'finding-button');
    button.type = 'button';
    button.dataset.findingId = finding.id;
    button.dataset.kind = finding.kind;
    button.setAttribute('aria-current', String(state.selectedId === finding.id));
    button.setAttribute('aria-label', t('selectionAria', { kind: kindLabel(finding.kind), text: shortText(finding.sourceText || t('unverifiedText'), 120), page: finding.page }));
    button.disabled = !usable();
    const top = makeElement('span', 'finding-topline');
    const kind = makeElement('span', 'finding-kind', kindLabel(finding.kind));
    kind.dataset.kind = finding.kind;
    top.append(kind, makeElement('span', '', t('pageShort', { page: number(finding.page) })));
    const text = makeElement('span', 'finding-text', finding.sourceText || t('unverifiedText'));
    const bottom = makeElement('span', 'finding-bottomline');
    const decision = reviewFor(finding.id);
    const badge = makeElement('span', 'decision-status', t(decision.status));
    badge.dataset.status = decision.status;
    bottom.append(makeElement('span', '', finding.targetLine ? t('lineShort', { line: number(finding.targetLine) }) : t('noContext')), badge);
    button.append(top, text, bottom);
    button.addEventListener('click', () => { void selectFinding(finding.id); });
    button.addEventListener('keydown', (event) => handleFindingKey(event, finding.id));
    item.append(button);
    fragment.append(item);
  }
  list.replaceChildren(fragment);
  list.scrollTop = scroll;
  if (focused) focusFindingButton(state.selectedId, false);
}

function draftFor(finding) {
  if (!Object.hasOwn(state.drafts, finding.id)) state.drafts[finding.id] = { ...reviewFor(finding.id) };
  return state.drafts[finding.id];
}

function renderDecision() {
  const finding = selectedFinding();
  $('decisionPanel').hidden = !finding;
  if (!finding) return;
  const draft = draftFor(finding);
  $('decisionPage').textContent = t('pageShort', { page: number(finding.page) });
  $('findingReason').textContent = asText(finding.reason);
  $('reviewStatus').value = draft.status;
  $('reviewReason').value = draft.reason;
  $('reviewReason').required = draft.status === 'ignored';
  $('reasonLabel').textContent = t(draft.status === 'ignored' ? 'reviewNoteRequired' : 'reviewNote');
}

function renderEditorStats() {
  const value = $('markdownEditor').value;
  const lineCount = value.split('\n').length;
  if (lineCount !== state.lineCount || $('lineNumbers').textContent === '') {
    $('lineNumbers').textContent = Array.from({ length: lineCount }, (_, index) => index + 1).join('\n');
    state.lineCount = lineCount;
  }
  $('editorStats').textContent = t('editorStats', { chars: number(state.markdown.length), lines: number(lineCount) });
  syncEditorScroll();
}

function syncEditorScroll() {
  const editor = $('markdownEditor');
  $('lineNumbers').style.transform = `translateY(${-editor.scrollTop}px)`;
  if (!state.focusLine || state.stale) {
    $('gutterFocus').hidden = true;
    $('editorLineFocus').hidden = true;
    return;
  }
  const style = getComputedStyle(editor);
  const height = parseFloat(style.lineHeight) || 24.5;
  const top = parseFloat(style.paddingTop) + (state.focusLine - 1) * height - editor.scrollTop;
  const hidden = top + height < 0 || top > editor.clientHeight;
  for (const id of ['gutterFocus', 'editorLineFocus']) {
    $(id).hidden = hidden;
    $(id).style.top = `${top}px`;
    $(id).style.height = `${height}px`;
  }
}

function updateTargetContext() {
  const finding = selectedFinding();
  const hasLine = Boolean(finding?.targetLine && !state.stale);
  $('targetContext').textContent = hasLine ? t('nearestContext', { line: number(finding.targetLine) }) : finding && !state.stale ? t('noAlignedContext') : t('editorContext');
  $('focusLine').hidden = !hasLine;
}

function collectWarnings() {
  const values = [...(state.source?.warnings ?? []), ...(state.result?.warnings ?? [])];
  for (const page of state.source?.pages ?? []) for (const warning of page.warnings ?? []) values.push(`${t('page')} ${page.number}: ${typeof warning === 'string' ? warning : warning?.message || JSON.stringify(warning)}`);
  return [...new Set(values.map((warning) => typeof warning === 'string' ? warning : warning?.message || JSON.stringify(warning)).filter(Boolean))];
}

function renderWarnings() {
  const warnings = collectWarnings();
  $('warningsButton').hidden = !warnings.length;
  $('warningsSection').hidden = !warnings.length;
  $('warningsButton').textContent = t('checkNotes', { count: number(warnings.length) });
  const fragment = document.createDocumentFragment();
  for (const warning of warnings) fragment.append(makeElement('li', '', warning));
  $('warningList').replaceChildren(fragment);
}

function renderAll() {
  updateInputLabels();
  updateControls();
  renderSummary();
  renderFindings();
  renderDecision();
  renderEditorStats();
  updateTargetContext();
  renderHighlights();
  renderWarnings();
}

function resetAnalysis() {
  state.result = null;
  state.stale = false;
  state.reviews = emptyMap();
  state.drafts = emptyMap();
  state.selectedId = null;
  state.focusLine = null;
  state.kind = 'all';
  state.pageFilter = 'all';
  state.reviewFilter = 'all';
  state.search = '';
  state.listLimit = 100;
  $('findingSearch').value = '';
  $('kindFilter').value = 'all';
  $('reviewFilter').value = 'all';
  updatePageOptions();
}

function markStale() {
  state.analysisTicket++;
  state.analyzing = false;
  state.focusLine = null;
  if (state.result) {
    state.stale = true;
    state.reviews = emptyMap();
    state.drafts = emptyMap();
  }
  $('reviewReason').setCustomValidity('');
}

function clearWorkspace({ announce = true } = {}) {
  state.generation++;
  state.pdfTicket++;
  state.mdTicket++;
  state.analysisTicket++;
  state.renderTicket++;
  state.importTicket++;
  state.pdfController?.abort();
  state.renderController?.abort();
  state.demoController?.abort();
  destroySession(state.session);
  Object.assign(state, { session: null, source: null, markdown: '', targetName: 'converted.md', hasMarkdown: false, page: 1, zoom: 1, renderInfo: null, renderedPage: null, loadingPDF: false, loadingMarkdown: false, demoLoading: false, analyzing: false, demo: false, pdfController: null, renderController: null, demoController: null, pendingPDFName: '', pendingMarkdownName: '', progress: '' });
  $('markdownEditor').value = '';
  $('markdownEditor').scrollTop = 0;
  $('ignoreEdges').checked = false;
  for (const id of ['pdfFile', 'mdFile', 'reviewFile']) $(id).value = '';
  $('pageSurface').hidden = true;
  $('pdfEmpty').hidden = false;
  $('pageLoading').hidden = true;
  $('pdfCanvas').width = 1;
  $('pdfCanvas').height = 1;
  $('highlightLayer').replaceChildren();
  $('pdfViewport').scrollTop = 0;
  resetAnalysis();
  clearNotice();
  renderAll();
  if (announce) setNotice(t('cleared'), 'success');
}

function setMarkdown(text, name) {
  state.markdown = text;
  state.targetName = name || 'converted.md';
  state.hasMarkdown = true;
  $('markdownEditor').value = text;
  $('markdownEditor').scrollTop = 0;
  state.focusLine = null;
  renderEditorStats();
}

function onPDFProgress(progress, generation, ticket) {
  if (generation !== state.generation || ticket !== state.pdfTicket) return;
  const page = progress?.page ?? progress?.currentPage;
  const total = progress?.totalPages ?? progress?.pageCount ?? progress?.total;
  if (Number.isFinite(page) && Number.isFinite(total)) state.progress = t('pageProgress', { page: number(page), total: number(total) });
  updateControls();
}

async function openPDFFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    setNotice(t('pdfOnly'), 'error');
    return;
  }
  if (file.size > PDF_LIMITS.bytes) { setNotice(t('pdfTooLarge', { size: number(PDF_LIMITS.bytes / 1024 / 1024) }), 'error'); return; }
  const generation = state.generation;
  const ticket = ++state.pdfTicket;
  state.pdfController?.abort();
  const controller = new AbortController();
  state.pdfController = controller;
  markStale();
  state.loadingPDF = true;
  state.pendingPDFName = file.name;
  state.progress = '';
  state.demo = false;
  clearNotice();
  renderAll();
  let session = null;
  try {
    const bytes = await file.arrayBuffer();
    if (generation !== state.generation || ticket !== state.pdfTicket) return;
    session = await loadPDF(bytes, { name: file.name, signal: controller.signal, onProgress: (progress) => onPDFProgress(progress, generation, ticket) });
    if (generation !== state.generation || ticket !== state.pdfTicket) { destroySession(session); return; }
    const previous = state.session;
    state.session = session;
    state.source = session.document;
    state.page = 1;
    state.zoom = 1;
    state.renderInfo = null;
    state.renderedPage = null;
    $('pageSurface').hidden = true;
    state.loadingPDF = false;
    resetAnalysis();
    destroySession(previous);
    renderAll();
    await renderCurrentPage();
  } catch (error) {
    if (generation === state.generation && ticket === state.pdfTicket && !isAbort(error)) setNotice(t('pdfFailed', { message: errorText(error) }), 'error');
  } finally {
    if (generation === state.generation && ticket === state.pdfTicket) {
      state.loadingPDF = false;
      state.pendingPDFName = '';
      state.progress = '';
      renderAll();
    }
  }
}

async function openMarkdownFile(file) {
  if (!file) return;
  if (file.size > LIMITS.maxMarkdownChars * 4) { setNotice(t('markdownTooLarge', { count: number(LIMITS.maxMarkdownChars) }), 'error'); return; }
  const generation = state.generation;
  const ticket = ++state.mdTicket;
  markStale();
  state.loadingMarkdown = true;
  state.pendingMarkdownName = file.name;
  state.demo = false;
  clearNotice();
  renderAll();
  try {
    const text = decodeUTF8(await file.arrayBuffer());
    if (generation !== state.generation || ticket !== state.mdTicket) return;
    if (text.length > LIMITS.maxMarkdownChars) throw new Error(t('markdownTooLarge', { count: number(LIMITS.maxMarkdownChars) }));
    setMarkdown(text, file.name);
  } catch (error) {
    if (generation === state.generation && ticket === state.mdTicket) setNotice(t('markdownFailed', { message: errorText(error) }), 'error');
  } finally {
    if (generation === state.generation && ticket === state.mdTicket) {
      state.loadingMarkdown = false;
      state.pendingMarkdownName = '';
      renderAll();
    }
  }
}

async function loadDemo() {
  clearWorkspace({ announce: false });
  const generation = state.generation;
  const ticket = ++state.pdfTicket;
  const controller = new AbortController();
  state.demoController = controller;
  state.pdfController = controller;
  state.demoLoading = true;
  updateControls();
  let session = null;
  try {
    const responses = await Promise.all([
      fetch(new URL('../examples/demo.pdf', import.meta.url), { signal: controller.signal }),
      fetch(new URL('../examples/demo.md', import.meta.url), { signal: controller.signal })
    ]);
    if (responses.some((response) => !response.ok)) throw new Error('The bundled sample files were not found.');
    const [bytes, markdown] = await Promise.all([responses[0].arrayBuffer(), responses[1].text()]);
    if (generation !== state.generation) return;
    session = await loadPDF(bytes, { name: 'demo.pdf', signal: controller.signal, onProgress: (progress) => onPDFProgress(progress, generation, ticket) });
    if (generation !== state.generation || ticket !== state.pdfTicket) { destroySession(session); return; }
    state.session = session;
    state.source = session.document;
    state.demo = true;
    setMarkdown(markdown, 'demo.md');
    resetAnalysis();
    state.demoLoading = false;
    renderAll();
    await renderCurrentPage();
    if (generation === state.generation) await runCheck({ fromDemo: true });
  } catch (error) {
    if (generation === state.generation && !isAbort(error)) setNotice(t('demoFailed', { message: errorText(error) }), 'error');
  } finally {
    if (generation === state.generation) {
      state.demoLoading = false;
      state.progress = '';
      renderAll();
    }
  }
}

async function fingerprint(text) {
  if (!globalThis.crypto?.subtle) throw new Error(t('secureContext'));
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function runCheck({ fromDemo = false } = {}) {
  if (busy()) return;
  if (!state.source || !state.hasMarkdown) { setNotice(t('needBoth'), 'info'); return; }
  if (state.markdown.length > LIMITS.maxMarkdownChars) { setNotice(t('markdownTooLarge', { count: number(LIMITS.maxMarkdownChars) }), 'error'); return; }
  const generation = state.generation;
  const ticket = ++state.analysisTicket;
  const source = state.source;
  const markdown = state.markdown;
  const targetName = state.targetName;
  const previousResult = state.result;
  const previousReviews = state.reviews;
  const options = { ignorePageEdges: $('ignoreEdges').checked, ignorePages: [], targetName };
  state.analyzing = true;
  clearNotice();
  updateControls();
  renderFindings();
  try {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const sha256 = await fingerprint(markdown);
    if (generation !== state.generation || ticket !== state.analysisTicket) return;
    const result = analyze(source, markdown, options);
    result.target = { ...result.target, sha256 };
    if (generation !== state.generation || ticket !== state.analysisTicket) return;
    state.result = result;
    state.stale = false;
    state.reviews = emptyMap();
    state.drafts = emptyMap();
    if (previousResult?.source?.sha256 === result.source.sha256 && previousResult?.target?.sha256 === sha256 && JSON.stringify(previousResult.options) === JSON.stringify(result.options)) {
      for (const finding of result.findings) if (Object.hasOwn(previousReviews, finding.id)) state.reviews[finding.id] = { ...previousReviews[finding.id] };
    }
    state.analyzing = false;
    state.listLimit = 100;
    if (!filteredFindings().some((finding) => finding.id === state.selectedId)) state.selectedId = filteredFindings()[0]?.id ?? null;
    updatePageOptions();
    renderAll();
    if (state.selectedId) await selectFinding(state.selectedId, { focusList: false });
    if (generation !== state.generation || ticket !== state.analysisTicket) return;
    if (fromDemo) setNotice(t('sampleReady'), 'info');
    else if (result.findings.length === 0 && result.summary.sourceTokens > 0) setNotice(t('noCandidatesNotice'), 'info');
  } catch (error) {
    if (generation === state.generation && ticket === state.analysisTicket) {
      state.stale = Boolean(state.result);
      setNotice(t('checkFailed', { message: errorText(error) }), 'error');
    }
  } finally {
    if (generation === state.generation && ticket === state.analysisTicket) {
      state.analyzing = false;
      renderAll();
    }
  }
}

async function renderCurrentPage() {
  if (!state.session || !state.source) return;
  const generation = state.generation;
  const ticket = ++state.renderTicket;
  const session = state.session;
  const page = state.page;
  state.renderController?.abort();
  const controller = new AbortController();
  state.renderController = controller;
  $('pageLoading').hidden = false;
  $('highlightLayer').replaceChildren();
  if (state.renderedPage !== page) {
    $('pageSurface').hidden = true;
    $('pdfEmpty').hidden = true;
  }
  const viewport = $('pdfViewport');
  const viewportStyle = getComputedStyle(viewport);
  const availableWidth = Math.max(200, viewport.clientWidth - parseFloat(viewportStyle.paddingLeft) - parseFloat(viewportStyle.paddingRight));
  const canvas = document.createElement('canvas');
  canvas.id = 'pdfCanvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', t('currentPdfPage', { page: number(page) }));
  try {
    const info = await renderPDFPage(session.pdf, page, canvas, { maxWidth: Math.floor(availableWidth * state.zoom), signal: controller.signal });
    if (generation !== state.generation || ticket !== state.renderTicket || session !== state.session) return;
    if (![info.width, info.height, info.scale].every((value) => Number.isFinite(value) && value > 0)) throw new Error('The page returned invalid dimensions.');
    canvas.style.width = `${info.width}px`;
    canvas.style.height = `${info.height}px`;
    $('pdfCanvas').replaceWith(canvas);
    $('pageSurface').style.width = `${info.width}px`;
    $('pageSurface').style.height = `${info.height}px`;
    $('pageSurface').hidden = false;
    $('pdfEmpty').hidden = true;
    if (state.renderedPage !== page) { viewport.scrollTop = 0; viewport.scrollLeft = 0; }
    state.renderInfo = info;
    state.renderedPage = page;
    renderHighlights();
    updateControls();
  } catch (error) {
    if (generation === state.generation && ticket === state.renderTicket && !isAbort(error)) {
      state.renderInfo = null;
      $('pageSurface').hidden = true;
      setNotice(t('renderFailed', { message: errorText(error) }), 'error');
    }
  } finally {
    if (generation === state.generation && ticket === state.renderTicket) $('pageLoading').hidden = true;
  }
}

function renderHighlights() {
  const layer = $('highlightLayer');
  layer.replaceChildren();
  const finding = selectedFinding();
  $('sourceSelection').textContent = finding && finding.page === state.page && !state.stale && finding.sourceText ? t('selectedSource', { text: shortText(finding.sourceText, 100) }) : t('sourceFooter');
  if (!state.result || state.stale || !state.renderInfo || state.renderedPage !== state.page) return;
  const fragment = document.createDocumentFragment();
  const scale = state.renderInfo.scale;
  const onPage = findings().filter((item) => item.page === state.page);
  // Keep the selected evidence visible even when a page has thousands of findings.
  // The full findings remain in the list and exports; only background marks are bounded.
  onPage.sort((a, b) => Number(b.id === state.selectedId) - Number(a.id === state.selectedId));
  let backgroundBoxes = 0;
  for (const candidate of onPage) {
    let first = true;
    for (const box of candidate.boxes ?? []) {
      if (box.page !== state.page || ![box.x, box.y, box.width, box.height].every(Number.isFinite) || box.width <= 0 || box.height <= 0) continue;
      const left = Math.max(0, box.x * scale);
      const top = Math.max(0, box.y * scale);
      const width = Math.min(box.width * scale, state.renderInfo.width - left);
      const height = Math.min(box.height * scale, state.renderInfo.height - top);
      if (width <= 0 || height <= 0) continue;
      if (candidate.id !== state.selectedId && backgroundBoxes++ >= 160) continue;
      const highlight = makeElement('button', `pdf-highlight${candidate.id === state.selectedId ? ' is-selected' : ''}`);
      highlight.type = 'button';
      highlight.dataset.findingId = candidate.id;
      highlight.dataset.kind = candidate.kind;
      highlight.dataset.status = reviewFor(candidate.id).status;
      highlight.style.left = `${left}px`;
      highlight.style.top = `${top}px`;
      highlight.style.width = `${width}px`;
      highlight.style.height = `${height}px`;
      highlight.title = `${kindLabel(candidate.kind)}: ${shortText(candidate.sourceText, 140)}`;
      highlight.setAttribute('aria-label', highlight.title);
      highlight.tabIndex = first ? 0 : -1;
      highlight.disabled = !usable();
      first = false;
      highlight.addEventListener('click', () => { void selectFinding(candidate.id); });
      fragment.append(highlight);
    }
  }
  layer.append(fragment);
}

function scrollToSelectedHighlight() {
  const selected = [...$('highlightLayer').children].find((element) => element.dataset.findingId === state.selectedId);
  if (!selected) return;
  const viewport = $('pdfViewport');
  const rect = selected.getBoundingClientRect();
  const outer = viewport.getBoundingClientRect();
  if (rect.top < outer.top + 30 || rect.bottom > outer.bottom - 30) viewport.scrollTop += rect.top - outer.top - viewport.clientHeight * 0.4;
  if (rect.left < outer.left + 10 || rect.right > outer.right - 10) viewport.scrollLeft += rect.left - outer.left - viewport.clientWidth * 0.35;
}

function normalizedEditorOffset(offset) {
  return state.markdown.slice(0, Math.max(0, Math.min(state.markdown.length, offset))).replace(/\r\n?/g, '\n').length;
}

function jumpToTarget(finding, focus = false) {
  const editor = $('markdownEditor');
  if (!finding?.targetLine || state.stale) {
    state.focusLine = null;
    syncEditorScroll();
    updateTargetContext();
    return;
  }
  state.focusLine = Math.max(1, Math.min(state.lineCount, finding.targetLine));
  const lines = editor.value.split('\n');
  const lineOffset = lines.slice(0, state.focusLine - 1).reduce((sum, line) => sum + line.length + 1, 0);
  let start = Number.isFinite(finding.targetStart) ? normalizedEditorOffset(finding.targetStart) : lineOffset;
  let end = Number.isFinite(finding.targetEnd) ? normalizedEditorOffset(finding.targetEnd) : lineOffset + (lines[state.focusLine - 1]?.length ?? 0);
  start = Math.max(0, Math.min(editor.value.length, start));
  end = Math.max(start, Math.min(editor.value.length, end));
  editor.setSelectionRange(start, end);
  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 24.5;
  editor.scrollTop = Math.max(0, (state.focusLine - 1) * lineHeight - editor.clientHeight / 3);
  editor.scrollLeft = 0;
  syncEditorScroll();
  updateTargetContext();
  if (focus) {
    editor.focus({ preventScroll: true });
    $('markdownTitle').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

async function selectFinding(id, { focusList = false } = {}) {
  if (!usable()) return;
  const finding = findings().find((item) => item.id === id);
  if (!finding) return;
  const oldPage = state.page;
  state.selectedId = id;
  state.page = Math.max(1, Math.min(state.source.pages.length, finding.page));
  renderFindings();
  renderDecision();
  updateControls();
  jumpToTarget(finding);
  if (focusList) focusFindingButton(id, true);
  if (oldPage !== state.page || state.renderedPage !== state.page) await renderCurrentPage();
  else renderHighlights();
  if (state.selectedId === id && usable()) scrollToSelectedHighlight();
}

function focusFindingButton(id, scroll) {
  const button = [...$('findingList').querySelectorAll('button')].find((element) => element.dataset.findingId === id);
  if (!button) return;
  button.focus({ preventScroll: true });
  if (scroll) button.scrollIntoView({ block: 'nearest' });
}

function handleFindingKey(event, id) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const list = filteredFindings();
  const current = list.findIndex((finding) => finding.id === id);
  const index = event.key === 'Home' ? 0 : event.key === 'End' ? list.length - 1 : Math.max(0, Math.min(list.length - 1, current + (event.key === 'ArrowDown' ? 1 : -1)));
  if (!list[index]) return;
  if (index >= state.listLimit) state.listLimit = Math.ceil((index + 1) / 100) * 100;
  void selectFinding(list[index].id, { focusList: true });
}

function changeFilters() {
  state.kind = $('kindFilter').value;
  state.pageFilter = $('pageFilter').value;
  state.reviewFilter = $('reviewFilter').value;
  state.search = $('findingSearch').value;
  state.listLimit = 100;
  if (!filteredFindings().some((finding) => finding.id === state.selectedId)) {
    state.selectedId = null;
    state.focusLine = null;
  }
  renderFindings();
  renderDecision();
  updateControls();
  updateTargetContext();
  syncEditorScroll();
  renderHighlights();
}

function saveDecision() {
  if (!usable()) return;
  const finding = selectedFinding();
  if (!finding) return;
  const status = $('reviewStatus').value;
  const reason = $('reviewReason').value.trim();
  if (status === 'ignored' && !reason) {
    $('reviewReason').setCustomValidity(t('reasonRequired'));
    $('reviewReason').reportValidity();
    $('reviewReason').focus();
    return;
  }
  $('reviewReason').setCustomValidity('');
  state.reviews[finding.id] = { status, reason };
  state.drafts[finding.id] = { status, reason };
  changeFilters();
  renderSummary();
  setNotice(t('decisionSaved'), 'success');
}

async function goToPage(value) {
  if (!state.source) return;
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1 || page > state.source.pages.length) {
    $('pageInput').value = String(state.page);
    setNotice(t('pageRange', { total: number(state.source.pages.length) }), 'error');
    return;
  }
  if (page === state.page && state.renderedPage === page) return;
  state.page = page;
  updateControls();
  await renderCurrentPage();
}

async function changeZoom(zoom) {
  if (!state.session) return;
  state.zoom = Math.round(Math.min(2.5, Math.max(0.6, zoom)) * 100) / 100;
  updateControls();
  await renderCurrentPage();
}

function downloadName(suffix) {
  const stem = (state.source?.name || 'document').replace(/\.pdf$/i, '').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').slice(0, 120) || 'document';
  return `${stem}.${suffix}`;
}

function download(content, name, mime) {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = makeElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function saveJSON() {
  if (!usable()) return;
  try {
    download(exportJSON(state.result, state.reviews), downloadName('review.json'), 'application/json');
    setNotice(t('reviewSaved'), 'success');
  } catch (error) { setNotice(t('exportFailed', { message: errorText(error) }), 'error'); }
}

function saveHTML() {
  if (!usable()) return;
  try {
    download(renderHTMLReport(state.result, state.reviews), downloadName('review.html'), 'text/html');
    setNotice(t('reportSaved'), 'success');
  } catch (error) { setNotice(t('exportFailed', { message: errorText(error) }), 'error'); }
}

async function importReview(file) {
  if (!file || !usable()) return;
  if (file.size > 64 * 1024 * 1024) { setNotice(t('reviewTooLarge'), 'error'); return; }
  const generation = state.generation;
  const result = state.result;
  const ticket = ++state.importTicket;
  try {
    const raw = decodeUTF8(await file.arrayBuffer());
    if (generation !== state.generation || ticket !== state.importTicket || state.result !== result || !usable()) return;
    const bundle = JSON.parse(raw);
    const reviews = validateReviewBundle(bundle, result);
    state.reviews = reviews;
    state.drafts = emptyMap();
    renderAll();
    setNotice(t('reviewImported', { count: number(Object.keys(reviews).length) }), 'success');
  } catch (error) {
    if (generation === state.generation && ticket === state.importTicket && state.result === result) setNotice(t('reviewFailed', { message: errorText(error) }), 'error');
  }
}

function showHelp(showWarnings = false) {
  renderWarnings();
  if (!$('helpDialog').open) $('helpDialog').showModal();
  if (showWarnings) $('warningsSection').scrollIntoView({ block: 'nearest' });
}

function wireDropzone(id, kind) {
  const zone = $(id);
  zone.addEventListener('dragover', (event) => {
    if (event.dataTransfer?.types.includes('Files')) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
      if (!zone.disabled) zone.classList.add('is-dragging');
    }
  });
  zone.addEventListener('dragleave', (event) => { if (!zone.contains(event.relatedTarget)) zone.classList.remove('is-dragging'); });
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    event.stopPropagation();
    zone.classList.remove('is-dragging');
    if (zone.disabled) return;
    const files = [...(event.dataTransfer?.files ?? [])];
    const isPDF = (file) => file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
    const file = kind === 'pdf' ? files.find(isPDF) : files.find((item) => !isPDF(item));
    if (!file) { setNotice(t(kind === 'pdf' ? 'pdfOnly' : 'dropHint'), 'error'); return; }
    if (kind === 'pdf') void openPDFFile(file);
    else void openMarkdownFile(file);
  });
}

$('langEn').addEventListener('click', () => { state.locale = 'en'; updateLanguage(); });
$('langJa').addEventListener('click', () => { state.locale = 'ja'; updateLanguage(); });
$('helpButton').addEventListener('click', () => showHelp());
$('footerHelp').addEventListener('click', () => showHelp());
$('warningsButton').addEventListener('click', () => showHelp(true));
$('helpDialog').addEventListener('click', (event) => { if (event.target === $('helpDialog')) { const rect = $('helpDialog').getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) $('helpDialog').close(); } });
$('dismissNotice').addEventListener('click', clearNotice);
$('demoButton').addEventListener('click', () => { void loadDemo(); });
$('clearButton').addEventListener('click', () => clearWorkspace());
$('pdfDrop').addEventListener('click', () => $('pdfFile').click());
$('mdDrop').addEventListener('click', () => $('mdFile').click());
$('pdfFile').addEventListener('change', (event) => { const file = event.target.files?.[0]; event.target.value = ''; void openPDFFile(file); });
$('mdFile').addEventListener('change', (event) => { const file = event.target.files?.[0]; event.target.value = ''; void openMarkdownFile(file); });
$('analyzeButton').addEventListener('click', () => { void runCheck(); });
$('recheckButton').addEventListener('click', () => { void runCheck(); });
$('ignoreEdges').addEventListener('change', () => { markStale(); renderAll(); });
$('markdownEditor').addEventListener('input', () => {
  state.mdTicket++;
  state.loadingMarkdown = false;
  state.pendingMarkdownName = '';
  state.markdown = $('markdownEditor').value;
  state.hasMarkdown = true;
  if (state.markdown.length > LIMITS.maxMarkdownChars) setNotice(t('markdownTooLarge', { count: number(LIMITS.maxMarkdownChars) }), 'error');
  const firstEdit = !state.stale;
  markStale();
  updateInputLabels();
  updateControls();
  renderEditorStats();
  updateTargetContext();
  if (firstEdit) { renderFindings(); renderDecision(); renderSummary(); renderHighlights(); }
});
$('markdownEditor').addEventListener('paste', (event) => {
  const editor = $('markdownEditor');
  const pasted = event.clipboardData?.getData('text/plain');
  if (pasted != null && editor.value.length - (editor.selectionEnd - editor.selectionStart) + pasted.length > LIMITS.maxMarkdownChars) {
    event.preventDefault();
    setNotice(t('markdownTooLarge', { count: number(LIMITS.maxMarkdownChars) }), 'error');
  }
});
$('markdownEditor').addEventListener('scroll', syncEditorScroll, { passive: true });
for (const id of ['kindFilter', 'pageFilter', 'reviewFilter']) $(id).addEventListener('change', changeFilters);
$('findingSearch').addEventListener('input', changeFilters);
$('loadMore').addEventListener('click', () => { state.listLimit += 100; renderFindings(); });
$('reviewStatus').addEventListener('change', () => {
  const finding = selectedFinding();
  if (!finding) return;
  draftFor(finding).status = $('reviewStatus').value;
  $('reviewReason').setCustomValidity('');
  $('reviewReason').required = $('reviewStatus').value === 'ignored';
  $('reasonLabel').textContent = t($('reviewStatus').value === 'ignored' ? 'reviewNoteRequired' : 'reviewNote');
});
$('reviewReason').addEventListener('input', () => { const finding = selectedFinding(); if (finding) draftFor(finding).reason = $('reviewReason').value; $('reviewReason').setCustomValidity(''); });
$('saveDecision').addEventListener('click', saveDecision);
$('viewSource').addEventListener('click', async () => { const finding = selectedFinding(); if (!finding || !usable()) return; await goToPage(finding.page); scrollToSelectedHighlight(); $('pdfTitle').scrollIntoView({ block: 'start', behavior: 'smooth' }); $('pdfViewport').focus({ preventScroll: true }); });
$('viewMarkdown').addEventListener('click', () => jumpToTarget(selectedFinding(), true));
$('focusLine').addEventListener('click', () => jumpToTarget(selectedFinding(), true));
$('previousPage').addEventListener('click', () => { void goToPage(state.page - 1); });
$('nextPage').addEventListener('click', () => { void goToPage(state.page + 1); });
$('pageInput').addEventListener('change', () => { void goToPage($('pageInput').value); });
$('pageInput').addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); void goToPage($('pageInput').value); } });
$('zoomOut').addEventListener('click', () => { void changeZoom(state.zoom - 0.2); });
$('zoomIn').addEventListener('click', () => { void changeZoom(state.zoom + 0.2); });
$('fitPage').addEventListener('click', () => { void changeZoom(1); });
$('pdfViewport').addEventListener('keydown', (event) => {
  if (event.target !== $('pdfViewport') || !state.source) return;
  if (event.key === 'ArrowLeft' && state.page > 1) { event.preventDefault(); void goToPage(state.page - 1); }
  if (event.key === 'ArrowRight' && state.page < state.source.pages.length) { event.preventDefault(); void goToPage(state.page + 1); }
});
$('saveJson').addEventListener('click', saveJSON);
$('saveHtml').addEventListener('click', saveHTML);
$('importReview').addEventListener('click', () => $('reviewFile').click());
$('reviewFile').addEventListener('change', (event) => { const file = event.target.files?.[0]; event.target.value = ''; void importReview(file); });
$('downloadMarkdown').addEventListener('click', () => {
  if (!state.hasMarkdown) return;
  let name = state.targetName.replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').slice(0, 140) || 'converted.md';
  if (!/\.(md|markdown)$/i.test(name)) name += '.md';
  download(state.markdown, name, 'text/markdown');
  setNotice(t('markdownSaved'), 'success');
});
wireDropzone('pdfDrop', 'pdf');
wireDropzone('mdDrop', 'md');
document.addEventListener('dragover', (event) => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });
document.addEventListener('drop', (event) => { if (event.dataTransfer?.files.length) { event.preventDefault(); setNotice(t('dropHint'), 'info'); } });
document.addEventListener('keydown', (event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !$('helpDialog').open) { event.preventDefault(); void runCheck(); } });

let resizeTimer;
let lastViewerWidth = 0;
if (typeof ResizeObserver === 'function') {
  new ResizeObserver((entries) => {
    const width = Math.round(entries[0]?.contentRect.width || 0);
    if (!width || Math.abs(width - lastViewerWidth) < 3) return;
    lastViewerWidth = width;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (state.session && !state.demoLoading && !state.loadingPDF) void renderCurrentPage(); }, 150);
  }).observe($('pdfViewport'));
}

updateLanguage();
