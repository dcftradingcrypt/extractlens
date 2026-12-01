# Third-party notices

ExtractLens application code is MIT licensed. The names of other projects below identify dependencies and references; they do not imply endorsement.

## Shipped browser dependencies

- **PDF.js / pdfjs-dist 6.5.438**, Mozilla and contributors, Apache License 2.0. [Source](https://github.com/mozilla/pdf.js), [distribution](https://www.npmjs.com/package/pdfjs-dist). The build copies the unmodified parser, worker, optional renderer, CMaps, standard fonts and WebAssembly assets. PDF.js's license is copied to `vendor/pdfjs/LICENSE`; asset-specific notices are preserved in their original directories.
- **Marked 17.0.5**, Christopher Jeffrey and contributors, MIT License. [Source](https://github.com/markedjs/marked). Used only to identify visible Markdown text and preserve original offsets. The unmodified ESM build and its license are copied to `vendor/marked.mjs` and `vendor/MARKED_LICENSE.md`.

## Node runtime dependencies

The locked dependency graph also includes PDF.js's optional `@napi-rs/canvas` package and its selected platform binary. Their licenses and notices remain in the installed npm packages. No native canvas binary is copied into the browser build. See `package-lock.json` for exact resolved versions and integrity hashes.

## Fixtures and research

The demo documents and small test fixtures are original synthetic documents created for this project. They contain no customer documents. Their embedded DejaVu font subsets retain the notice in [examples/FONT_LICENSE.txt](examples/FONT_LICENSE.txt). The fixture-generation script uses ReportLab, Pillow and pypdf as development tools; those tools are not bundled in the app. A standard PDF CJK font is referenced by the CJK test document and handled by PDF.js's bundled font/CMap assets.

Research snapshots contain public GitHub repository metadata, with a source URL for each row. Project names and descriptions belong to their respective authors. No source code from the researched tools is incorporated into ExtractLens.
