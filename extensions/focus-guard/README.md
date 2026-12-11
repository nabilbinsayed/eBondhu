# eBondhu Focus Guard (Browser Extension)

A minimal Manifest V3 extension that blocks distracting websites while an eBondhu desktop focus session is active.

- **Zero root / no `/etc/hosts` hacks** — works identically on Linux, Windows, and macOS.
- **Strictly local** — reads only `http://127.0.0.1:47831/status` from your local eBondhu desktop app. Does nothing when eBondhu isn't running.

## Install (Developer / Unpacked)

- **Chrome / Brave / Edge:** open `chrome://extensions`, turn on *Developer mode*, click *Load unpacked*, and select this `extensions/focus-guard/` folder.
- **Firefox:** open `about:debugging#/runtime/this-firefox`, click *Load Temporary Add-on…*, and pick `manifest.json`.
