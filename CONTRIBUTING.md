# Contributing

Useful contributions begin with a small, shareable PDF + Markdown pair and an explanation of the expected finding. Use synthetic text or material you have permission to publish. Do not attach a confidential document to a public issue.

1. Run `npm ci`, then `npm test` and `npm run build`.
2. For matching changes, add a regression case that distinguishes the old failure from the intended behavior. Preserve original UTF-16 offsets and one-to-one occurrence accounting.
3. For a PDF extraction failure, add a minimal fixture and document its provenance and expected text layer in `examples/README.md`.
4. For UI changes, inspect the real demo at desktop and narrow viewport sizes, try keyboard operation, and check that edits invalidate earlier analysis and decisions.

Keep the browser workflow local. Do not add analytics, remote document processing, or cloud-only dependencies to the default experience. Do not turn unverified content into a success score. If an algorithm becomes less conservative, demonstrate why its new match is supported by nearby source evidence.

The matching core, PDF adapter, report serializer, CLI, and browser controller have separate responsibilities. Avoid coupling text alignment to canvas or DOM state. The fixtures are deliberately small so CI can run on ordinary public runners.

To regenerate synthetic PDFs, install the development-only Python packages used in `scripts/make-fixtures.py`, then run `npm run fixtures`. Regeneration is not required to run the committed test suite. Render changed PDFs and inspect them before proposing a fixture update.
