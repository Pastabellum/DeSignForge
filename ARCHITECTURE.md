# Source and release instructions

The public release repository is Pastabellum/DeSignForge. Keep customer pages, editable shop masters, personal logo files, user settings and signing keys out of Git.

- `layout.json` maps release paths to sources. `read.js` drives both Chrome and offline import. `FollowUps/` contains the UI and `StartJob/` contains the worker, native helper and setup. `manifest.json` keeps the existing extension ID.
- `ProofPress.jsx` drives the panel and desktop. `tools/export_templates.py` exports only static PDF layers from the two PDF-compatible 2027 Illustrator masters with PyMuPDF. Run it with the folder holding both masters. Check cell geometry in `draw()` after a redesign.
- `Banner.cs` stores settings and the last plan in Documents\SignForge. `Transfer.cs` runs the same banner script through Illustrator COM that the CEP panel loads via `host.jsx`. The ZXP calls it CreateBanner.jsx. The optional legacy palette embeds the generator and is checked for parity.
- `Setup.py` stages replacements, compiles the app with the StudioIcon artwork, updates managed shortcuts and checks versions. The complete option also installs Start Job and Chrome. The panel lives in `%APPDATA%\Adobe\CEP\extensions\com.designforge.proof`.
- To verify an existing release in PowerShell, place the full RC4 ZIP beside `Assemble.ps1` and run that script with original file bytes. It compares the mapped source and actual package against `Package.json`.

## Rebuild

Use Python 3.12, cryptography 42 or later and lxml. Run commands from the root. Keep release inputs and generated ZIPs outside the checkout.

1. Run `node units.js`, `node dimensions.js`, `node library-test.js`, `node banner-test.js`, `node proof-layout-test.cjs`, and `node StartJob/check.cjs`. Run `python -B StudioIcon/test_icon.py`. Use Playwright and Chromium for `node panel-test.cjs`, `node banner-intake-test.cjs` and the three FollowUps tests. CHROME can select the executable.
2. After a panel edit, run `python -B tools/panel.py build` once. It uses a fresh in-memory local signing certificate and updates the installer pin. It provides no third-party publisher attestation. Use `python -B tools/panel.py verify` to verify the tracked package without re-signing.
3. Run `python -B tools/release.py ../DeSignForge-1.0-RC3.zip ../dist --refresh` for intentional release changes. Only the verified RC3 PDF runtime, starter files and catalog are reused. Source files, the manual panel and all proof copies come from the current checkout. Omit --refresh for verification. ZIP bytes can depend on the zlib version.
4. Extract and run `python -B tools/installer_test.py ../dist/DeSignForge-1.0-RC4` and `node ../dist/DeSignForge-1.0-RC4/ProofPress/check.cjs`. Check Windows setup, shortcuts, Chrome registration and Illustrator before deployment.
