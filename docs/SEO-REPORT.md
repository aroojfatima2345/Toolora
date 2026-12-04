# Toolora — Keyword Research & SEO Plan

**Data source:** OpenSEO keyword metrics (DataForSEO / Google Ads volumes), **United States, English**, pulled 14 Nov 2026.
Raw data: [`keyword-data-us-2026-11.csv`](keyword-data-us-2026-11.csv). Volumes are US monthly searches; KD is keyword
difficulty 0–100. Global demand is higher; Pakistan/India volumes were not pulled (low credit balance).
No Search Console query data was available (GSC is not connected to any tool here), so none is quoted.

## What the data says

Most head terms (image compressor KD 77, QR code generator KD 79, resize image KD 59–86) are dominated by
large sites. A new domain wins first on **low-KD terms with real volume**:

| Opportunity | Volume | KD | Page |
|---|---:|---:|---|
| youtube transcript | 110,000 | **0** | /youtube-transcript-generator |
| youtube to transcript | 110,000 | **2** | /youtube-transcript-generator |
| pdf to jpg converter | 12,100 | **3** | /pdf-to-jpg |
| chronological age calculator | 49,500 | 17 | /age-calculator |
| percent calculator | 49,500 | 24 | /percentage-calculator |
| jpg to png | 49,500 | 25 | /jpg-to-png |
| transparent background maker | 22,200 | 25 | /background-remover |
| png to jpg | 60,500 | 28 | /png-to-jpg |
| jpg vs png | 18,100 | 28 | /blog/jpg-vs-png |
| how to calculate percentage | 74,000 | 30 | /blog/how-to-calculate-percentage |
| percentage calculator | 550,000 | 32 | /percentage-calculator |
| percentage increase calculator | 165,000 | 33 | /percentage-calculator |
| how to reduce pdf file size | 27,100 | 33 | /blog/how-to-reduce-pdf-file-size |
| remove watermark from photo | 22,200 | 37 | /watermark-remover |
| compress jpeg | 22,200 | 37 | /image-compressor |
| resize image to 20kb · compress image to 100kb | 390 · 210 | **0** | /image-resizer · /image-compressor |

## Keyword mapping (one primary keyword per page — no cannibalization)

| Tool | Primary keyword (vol / KD) | Secondary keywords | Intent | Priority |
|---|---|---|---|---|
| YouTube Transcript Generator | youtube transcript (110K / 0) | youtube transcript generator, youtube to transcript, youtube transcript extractor, get transcript of youtube video | Tool use | **P1** |
| Percentage Calculator | percentage calculator (550K / 32) | percent calculator, percentage increase calculator, percentage change calculator | Tool use | **P1** |
| Age Calculator | age calculator (673K / 40) | age calculator by date of birth, chronological age calculator, calculate age | Tool use | **P1** |
| PNG to JPG *(new page)* | png to jpg (60.5K / 28) | png to jpg converter, convert png to jpg | Tool use | **P1** |
| JPG to PNG | jpg to png (49.5K / 25) | jpg to png converter, convert jpg to png | Tool use | **P1** |
| PDF to JPG | pdf to jpg converter (12.1K / 3) | pdf to jpg, convert pdf to jpg, pdf to image | Tool use | **P1** |
| Watermark Remover | watermark remover (135K / 47) | remove watermark from photo, remove watermark from image, ai watermark remover | Tool use | P2 (needs backend live) |
| Background Remover | background remover (1M / 66) | transparent background maker, remove background, remove background from image | Tool use | P2 |
| Word Counter | word counter (1.2M / 65) | word count, character counter, word count tool | Tool use | P2 |
| JPG to PDF | jpg to pdf (201K / 52) | convert jpg to pdf, jpg to pdf converter, image to pdf | Tool use | P2 |
| PDF Compressor | compress pdf (135K / 62) | pdf compressor, reduce pdf size, compress pdf to 100kb | Tool use | P3 |
| BMI Calculator | bmi calculator (2.2M / 58) | body mass index calculator, bmi calculator women/men | Tool use | P3 |
| Image Compressor | image compressor (60.5K / 77) | compress image, compress jpeg, compress image to 100kb | Tool use | P3 (win long-tail first) |
| Image Resizer | image resizer (246K / 65) | resize image, resize image online, resize image to 20kb | Tool use | P3 (long-tail first) |
| QR Code Generator | qr code generator (823K / 79) | free qr code generator, qr code maker | Tool use | P4 |
| Homepage | free online tools (880 / 7) | online tools | Navigational/brand | P2 |

Informational intent is served by the blog, so guides never compete with tool pages:
"how to compress an image" → blog, "image compressor" → tool; "jpg vs png" → blog, "jpg to png" → tool.
"image to pdf" is assigned only to /jpg-to-pdf and "pdf to image" only to /pdf-to-jpg.

## Implemented

* Unique title (≤ 60 chars) and meta description (≤ 155 chars) for every page, built from the primary keyword —
  all defined in one place: `src/data/routes.js`.
* Canonical, Open Graph, Twitter and robots tags for every page, **written into the static HTML** at build time.
* Structured data: WebSite + Organization (home), BreadcrumbList + WebApplication (tools), Article (blog),
  existing FAQPage schemas kept (now rendered as valid JSON in the HTML).
* `<meta name="keywords">` removed (Google ignores it); keywords are stored in the admin panel for planning.
* Homepage title: *Free Online Tools for Images, PDFs & Calculators | Toolora* plus a short intro paragraph with
  links to priority tools.
* Internal linking: global header on every page (tool pages had no navigation before), category footer
  columns, a "Related tools" block on every tool and blog page, and tool ↔ guide links.
* New social preview image `public/og-image.png` (1200×630) — the old tags pointed to a file that did not exist.

## Next content opportunities (not built — no new tools added)

1. A "percentage increase" section/anchor already exists in the percentage calculator; add a worked example table.
2. Guides: "how to get a transcript of a YouTube video", "compress image to 100KB", "resize image to 20KB" (KD 0).
3. Pakistan/India-specific long-tails (e.g. "compress image to 50kb for online form") — pull country data
   when OpenSEO credits allow, and connect Search Console to OpenSEO to use real query data.
