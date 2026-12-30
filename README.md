# DeSignForge Studio

DeSignForge is a Windows toolkit for sign production. It connects Illustrator and CoreBridge to prepare proofs, set up banners, manage artwork, and draft customer emails.

Created by Allen Dannhaeuser.

## Download

**[DeSignForge 1.0 RC6 for Windows x64](https://github.com/Pastabellum/DeSignForge/releases/download/v1.0.0-rc.6/DeSignForge-1.0-RC6.zip)** · [Release notes and checksum](https://github.com/Pastabellum/DeSignForge/releases/tag/v1.0.0-rc.6)

The complete ZIP includes Studio 1.0 RC6, Illustrator 2026 panel 0.9.13, ProofPress 0.3.2, Chrome 1.4.6, the runtime and catalog. Do not use GitHub's automatic source archives for installation.

## Install on a new PC or upgrade RC4 and earlier

1. Sign in to Windows as the designer. Extract the complete ZIP to a fresh local folder. Finish any Start Job transfers, then close Studio and Illustrator.
2. Run **Install or Update.cmd** and enter **4** to install everything. Options 1–3 install individual components. Setup uses the .NET Framework 4.8 compiler and backs up previous managed installations, including RC2 through RC4.
3. Open `chrome://extensions`. Reload DeSignForge if it already uses the installed folder. For a new installation, disable legacy ProofPress, enable Developer mode, click **Load unpacked**, and select `%LOCALAPPDATA%\DeSignForge\StartJob12\Chrome`. Verify version 1.4.6 and refresh your CoreBridge tabs. See the [Chrome and Start Job instructions](FollowUps/README.md).
4. Launch DeSignForge Studio from the Start menu. In Illustrator, open **Window → Extensions → DeSignForge**. Check the panel and ProofPress versions. Confirm the designer and store mailbox for each login. Start Job requires the shop's Google Drive at G:.

### If the installer keeps asking you to extract the ZIP

Download [Install-DeSignForge-RC6.cmd](tools/Install-DeSignForge-RC6.cmd) using **Download raw file**. Finish transfers and close Studio and Illustrator. Double-click the launcher, choose **4**, and continue at step 3 above.

The launcher looks in its own folder and Downloads for the complete RC6 ZIP. If needed, it downloads the ZIP from GitHub, verifies the checksum, and extracts a fresh temporary copy.

### If an old version still appears

Run **Check Versions.cmd** from the extracted installer or installed RC6 folder. It checks component versions, both proof scripts, backgrounds, the Chrome reader, and duplicate panel folders.

Open `%LOCALAPPDATA%\DeSignForge\Studio\DeSignForge.exe` directly and re-pin that copy if needed. Portable installations are left in place.

## Update from Studio

RC5 and newer check GitHub for releases in the background. When an update is available:

1. Finish transfers, save your work, and close Illustrator.
2. Click **Update everything** in the Studio sidebar.
3. Keep Illustrator closed until Studio restarts.

Studio verifies the download, backs up managed installations, updates all components for the current Windows user, and reopens. Each workstation updates separately.

Chrome 1.4.5 and newer check their installed extension files when you open or switch to a CoreBridge tab. Refresh the tabs when prompted. If Chrome still shows an old version, reload DeSignForge at `chrome://extensions` and refresh the tabs.

Use **Check for updates** to retry without restarting. Studio remains usable if the connection fails. The check sends GitHub the request and Studio version, not customer, order, or artwork data. Published release candidates and stable releases are eligible; a source commit alone does not trigger an update.

## Proofs and banners

- **Create proof** offers Quick Proof for internal review and Customer Proof for portrait or landscape customer forms. Scale and square footage are set in the design dialog. Notes have a separate cell from color targets.
- **Copy Proof Data** uses the selected banner stock and finishing options. Grommets default to 24-inch spacing when selected, unless the order specifies otherwise. Double-sided banners omit hems. Vinyl specifications omit ARLON branding.
- Open **Banner setup → Create banner in Illustrator** to send the current setup. For artwork already in Illustrator, select a grouped logo first. Studio can launch Illustrator if you use a linked file or no logo. Confirm once to create a new CMYK document.
- **Save setup for Illustrator panel** saves a plan without creating artwork. In the panel, use **Create banner from saved setup**. Each confirmation creates a new document.
- For banner proofs, use Active artboard with the original finished-edge guide intact. Set the source scale to 10 for artwork produced at 1:10.

### Grommet marks

The default mark width is 0.25 inches. Crosses print at 1 pt, or 0.1 pt in 1:10 artwork. Solid dots have no stroke. Hardware size, offsets, and spacing are unchanged.

The previous 0.75-inch RC4/RC5 default and legacy 0.125-inch default are migrated to 0.25 once. Save another width to override it. Reopen Banner setup and save a new plan to update any previously saved setup.

Studio remembers the last linked logo selected by the current Windows user and flags missing paths.

## Appearance and navigation

Choose a **Theme** at the bottom of Studio's sidebar:

- Forge: the app icon's red, black, and white.
- Light: white navigation.
- Dark: charcoal work surfaces.
- Classic: navy and teal.

Studio saves your theme preference. The Illustrator panel has separate Forge, Light, and Classic options. Chrome uses Forge.

The sidebar contains the library categories. Press **Ctrl+F** to search names or tags, or select an item for a larger preview when available. In the PDF splitter, click the preview area, drop a file, or press **Ctrl+O** to open a PDF.

## First workstation check

Before rolling out an update, test a hem-only banner, a custom-grommet banner, a double-sided job, and both proof orientations.

- Reopen Studio and check 0.25-inch grommet marks, 1 pt printed strokes, and the linked logo.
- Confirm that a 300 × 100-inch banner reads 208.333 sq ft per face.
- Generate a proof, cancel another, and check Illustrator's General units.
- Inspect the PDF, fonts, colors, and cut dimensions.

Automated checks use simulated Illustrator calls. A final test in Windows and live Illustrator is still required.

See [source and release instructions](ARCHITECTURE.md) and [test status](STATE.md).
