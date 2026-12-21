# 007 — Read documents in the browser

Accepted. Extends ADR 001.

Keep the PDF canvas. For DOCX, PPTX and EPUB, unpack selected archive entries with fflate and read XML in memory. Follow slide relationships and the EPUB spine. Use Marked tokens for Markdown. Build the reading view from text and embedded raster images. Never mount source markup or fetch remote illustrations. Revoke image URLs on removal.

Reuse sentence navigation, narration and notes. Cite a PDF page, slide, EPUB spine entry or paragraph. Reflow text when pagination depends on fonts or screen size. Approximate slide placement when coordinates are present and stack content on small screens. This trades exact Office formatting for offline reading without a conversion service.
