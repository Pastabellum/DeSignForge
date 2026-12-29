# Source and release instructions

The public release repository is Pastabellum/DeSignForge. Keep customer pages, editable shop masters, personal logo files, user settings and signing keys out of Git.

- `layout.json` maps release paths to sources. `read.js` drives both Chrome and offline import. `FollowUps/` contains the UI and `StartJob/` contains the worker, native helper and setup. `manifest.json` keeps the existing extension ID.
- `ProofPress.jsx` drives the panel and desktop. `tools/export_templates.py` exports only static PDF layers from the two PDF-compatible 2027 Illustrator masters with PyMuPDF. Run it with the folder holding both masters. Check cell geometry in `draw()` after a redesign.
- `Banner.cs` stores settings and the last plan in Documents\SignForge. `Transfer.cs` runs the same banner script through Illustrator COM that the CEP panel loads via `host.jsx`. The ZXP calls it CreateBanner.jsx. The optional legacy palette embeds the generator and is checked for parity.
- Appearance.cs loads the embedded Themes.xaml at startup. Library.xaml, Split.xaml and code-built windows use the same brush keys. The theme preference uses Documents\SignForge\theme.txt. The panel stores its own selection locally. Preserve white preview surfaces and unmodified production colors. Run python -B tools/appearance_test.py to check contrast and resource names.
- Banner settings keep the existing field order. The last value is schema 3. The mark width is the total cross span or dot diameter in inches. Keep Create Banner.jsx identical across desktop, the embedded legacy palette and the panel. Re-sign the panel after changing banner code.
- `Setup.py` stages replacements, compiles the app with the StudioIcon artwork, updates managed shortcuts and checks versions. The complete option also installs Start Job and Chrome. The panel lives in `%APPDATA%\Adobe\CEP\extensions\com.designforge.proof`.
- To verify an existing release in PowerShell, place the full RC6 ZIP beside `Assemble.ps1` and run that script with original file bytes. It compares the mapped source and actual package against `Package.json`.

## Updates and publishing

- `Updates.cs` runs the installed Python helper on a worker thread when Studio opens and on request. `Update.py --check` reads the 30 most recent GitHub releases from the public repository. Only valid newer numeric tags with complete published assets qualify. Stable releases rank above RCs of the same version. No personal data or token is needed.
- After a click, `--prepare` rechecks that tag. It checks the GitHub asset URLs, sizes and digests, checksum line, ZIP paths, package hashes and updater tag before returning a staging folder under `%LOCALAPPDATA%\DeSignForge\Updates`. The authenticated GitHub repository and release publishers are trusted. SHA-256 detects damaged or mixed files and gives no independent publisher attestation.
- The verified package's Python runs `Setup.py --update-all <pid>` outside Studio. Setup waits for the launcher, checks the managed version under a per-user lock, runs option 4 and restarts the installed copy. Build and update logs live in `%LOCALAPPDATA%\DeSignForge\Logs`. The original installer remains available offline.
- For each deployment, bump Studio, the release tag in Update.py, archive name, XAML, reports, installer and instructions together. Always bump Chrome's manifest version if any extension file changes. Preserve the extension key and installation folder. Bump the panel or ProofPress version when changing those components. Run `python -B tools/update_test.py` before packaging.
- Publish a GitHub release from the verified main commit. For example, tag `v1.0.0-rc.6` takes `DeSignForge-1.0-RC6.zip`, and `v1.0.1` takes `DeSignForge-1.0.1.zip`. Attach the ZIP and a `SHA256SUMS.txt` file containing its matching line. Verify published tag, download and checksum. Run a check and prepare from an older test profile. Source commits, incomplete releases and drafts are skipped.

## Rebuild

Use Python 3.12, cryptography 42 or later and lxml. Run commands from the root. Keep release inputs and generated ZIPs outside the checkout.

1. Run `node units.js`, `node dimensions.js`, `node library-test.js`, `node banner-test.js`, `node proof-layout-test.cjs`, and `node StartJob/check.cjs`. Run `python -B StudioIcon/test_icon.py`. Use Playwright and Chromium for `node panel-test.cjs`, `node banner-intake-test.cjs` and the four FollowUps tests. CHROME can select the executable.
2. After a panel edit, run `python -B tools/panel.py build` once. It uses a fresh in-memory local signing certificate and updates the installer pin. It provides no third-party publisher attestation. Use `python -B tools/panel.py verify` to verify the tracked package without re-signing.
3. Run `python -B tools/release.py ../DeSignForge-1.0-RC3.zip ../dist --refresh` for intentional release changes. Only the verified RC3 PDF runtime, starter files and catalog are reused. Source files, the manual panel and all proof copies come from the current checkout. Omit --refresh for verification. ZIP bytes can depend on the zlib version.
4. Extract and run `python -B tools/installer_test.py ../dist/DeSignForge-1.0-RC6` and `node ../dist/DeSignForge-1.0-RC6/ProofPress/check.cjs`. Check Windows setup, shortcuts, Chrome registration and Illustrator before deployment.
