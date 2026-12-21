# 006 — Optional local narration on Apple Silicon

Accepted. Extends ADR 005 for the local development and preview servers.

Six Voice Lab presets share a local Qwen3-TTS Base model. Each uses a short original synthetic reference and its matching transcript. The server accepts only installed profiles from a fixed list. The browser sends only short passages to a same-origin loopback helper when a lab voice is selected. It processes audio in memory and returns WAV data without caching. It shares the existing playback and prefetch code. Device and browser voices remain available without the helper.

The helper requires the separate local Voice Lab environment. Neither the model nor its references is packaged in the static build. Browser tests check real audio and page progress when the helper is available. The reference recording cannot guarantee identical delivery across passages.
