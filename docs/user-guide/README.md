# Aghsan user guide

Practical instructions for using the web app, in three languages:

- **العربية:** [نص الدليل](Aghsan-User-Guide-AR.md) · [PDF](Aghsan-User-Guide-AR.pdf)
- **English:** [User guide](Aghsan-User-Guide-EN.md) · [PDF](Aghsan-User-Guide-EN.pdf)
- **Deutsch:** [Benutzerhandbuch](Aghsan-User-Guide-DE.md) · [PDF](Aghsan-User-Guide-DE.pdf)

Update all three editions when user-facing workflows change. Use the actual localized labels and update the PDFs with the text editions. The [data model references](../data-models/README.md) serve a different purpose: they enumerate models and fields, not how to use the app.

Regenerate the complete PDFs (not append release supplements) with `python scripts/render-user-guides.py --preview-directory /tmp/aghsan-guide-preview` from the project root. Requires Pandoc, PyMuPDF, lxml and Noto Sans/Noto Sans Arabic fonts. Inspect every rendered page before publishing.

The production build runs `scripts/update-quality-metrics.mjs` when the version or test suite changes. It measures the complete passing test run, updates the application and all three guide editions, and regenerates the PDFs. A failed or incomplete test run blocks the release; never manually guess the test count.
