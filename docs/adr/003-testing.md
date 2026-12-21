# 003 — Separate deterministic logic from browser checks

Accepted

Use Node's built-in test runner for pure transformations and Playwright for browser journeys against a built static site. Use a real PDF fixture. Substitute speech APIs in automated tests because CI cannot verify audible output or microphone quality. Check those manually on supported devices.
