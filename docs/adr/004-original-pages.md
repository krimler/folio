# 004 — Follow narration on the original page

Accepted. Revises the PDF lifetime in ADR 001.

Reflowing text lost figures and layout. Keep the PDF.js document in memory until confirmed removal or tab teardown. Draw the original pages near the viewport and release distant canvas buffers. Map sentence offsets back to PDF text runs so a highlight can follow printed lines without inserting speech pauses. Device speech uses character boundaries where available. Neural audio estimates the active line from playback progress because the model returns no word timestamps. The overlay never modifies the source PDF.

## Reading layout

The page fills the viewport above one compact toolbar. Preserve the original paper margins, remove the fixed page-width cap and hide the home header during reading. Reuse the settings and notes sections in a native popover so opening them leaves the reading position unchanged. Print styles expose the notes independently. Browser tests measure the available document space at desktop and mobile sizes.
