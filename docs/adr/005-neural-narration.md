# 005 — Use local neural narration by default

Accepted. Revises synthesis in ADR 002 and testing in ADR 003.

Installed voices vary in quality. Share one full-precision Kokoro model between six English voice presets. Prepare the pinned model at build time and run inference inside a browser worker. Only the next passage is prefetched. Clear audio and terminate the worker when the PDF is removed. Device synthesis remains an explicit fallback. Startup and generation time depend on the CPU. A browser test exercises real synthesis and playback without a remote service. Microphone tests remain simulated.

## Voice quality and comparison

Use the full-precision model to avoid quantization loss. The trade-off is a larger local download and higher memory use. Each preset specifies its own synthesis pace. Browser playback speed remains a separate user control. Spell out a small set of technical initialisms in audio only. Generate short comparison clips from the same model at build time so listeners can switch immediately. The samples contain only the built-in passage. These presets do not reproduce identifiable people.

## Voice groups and phrasing

New sessions start with The Visionary, a female voice available without the optional local helper. A two-position slider selects the last active preset in each group for this tab. Each group contains three original synthetic voices. The narrator chooser still exposes all six previews and the device fallback.

Synthesize adjacent short sentences from the same paragraph together. Prefer clause boundaries for longer text. Retain sentence offsets for navigation and highlighting. Trim excess leading and trailing silence while preserving quiet margins and internal pauses. Synthesis can still take longer than playback on slower devices.

## Hosting

Publish the tested static build to GitHub Pages. PDF rendering and built-in narration run in the visitor's browser. The optional native worker in ADR 006 stays local.
