# DeSignForge Studio 1.0 RC6

[Download DeSignForge-1.0-RC6.zip](https://github.com/Pastabellum/DeSignForge/releases/download/v1.0.0-rc.6/DeSignForge-1.0-RC6.zip) · [Release notes and checksum](https://github.com/Pastabellum/DeSignForge/releases/tag/v1.0.0-rc.6)

One Windows x64 installer for Studio 1.0 RC6, Illustrator 2026 panel 0.9.13, ProofPress 0.3.2 and Chrome 1.4.6. Created by Allen Dannhaeuser. The complete ZIP includes the runtime and catalog. GitHub’s automatic source archives omit them.

## Appearance

Choose **Theme** at the bottom of the Studio sidebar. Forge uses the red, black and white of the app icon. Light uses white navigation, Dark uses charcoal work surfaces, and Classic brings back navy and teal. The selection is saved with your Studio preferences. The Illustrator panel has its own theme menu with Forge, Light and Classic. Chrome uses a fixed Forge palette.

The library categories are in the sidebar. Press **Ctrl+F** to search names or tags. Choose an item to see a larger preview when available. In the PDF splitter, click the preview area, drop a file or press **Ctrl+O** to open a PDF.

## Update this PC from Studio

From RC5 or newer, open the installed **DeSignForge Studio** shortcut. The sidebar checks GitHub in the background. When a newer complete release is available, finish transfers, save your work, close Illustrator and click **Update everything**. Studio verifies the download, backs up the managed installations, installs all components for this Windows user and reopens. Keep Illustrator closed until Studio restarts. A button on one computer updates that computer only.

After updating, open or switch to a CoreBridge tab. Chrome 1.4.5 or later checks the installed extension files and requests a reload when it is safe. Refresh open CoreBridge tabs when prompted. If Chrome still shows an older version, reload DeSignForge at `chrome://extensions` and refresh those tabs.

**Check for updates** retries the check without restarting. A failed connection leaves Studio usable. GitHub receives the request and Studio version. Customer, order and artwork data stay out of update requests. Published release candidates and stable releases are eligible. A commit by itself never triggers an installation.

## One-time setup for new PCs and RC4 or earlier

If setup keeps asking you to extract the ZIP, download [Install-DeSignForge-RC6.cmd](tools/Install-DeSignForge-RC6.cmd) using **Download raw file**. Finish transfers and close Studio and Illustrator. Double-click the launcher and choose **4**, then continue at step 3. The launcher checks its folder and Downloads for the complete RC6 ZIP, downloads it from GitHub if needed, verifies its checksum and extracts a fresh temporary copy.

1. Sign in as the designer on Windows. Extract the complete ZIP into a fresh local folder. Finish Start Job transfers and close Studio and Illustrator.
2. Run **Install or Update.cmd** and enter **4**. Setup uses the .NET Framework 4.8 compiler and backs up previous managed installations, including RC2 through RC4. Options 1–3 support partial installs.
3. Open `chrome://extensions`. Reload DeSignForge if it already uses the installed folder. For a new install, disable legacy ProofPress, enable Developer mode, choose **Load unpacked** and select `%LOCALAPPDATA%\DeSignForge\StartJob12\Chrome`. Verify 1.4.6 and refresh CoreBridge tabs. [Chrome and Start Job instructions](FollowUps/README.md)
4. Launch **DeSignForge Studio** from Start. In Illustrator choose **Window → Extensions → DeSignForge**. Check the panel and ProofPress versions. Confirm the designer and store mailbox for each login. Start Job needs the shop Google Drive mounted at G:.
5. If an old version appears, run **Check Versions.cmd** in the extracted installer or installed RC6 folder. It checks installed versions, both proof scripts, backgrounds and the Chrome reader, and flags duplicate panel folders. Open `%LOCALAPPDATA%\DeSignForge\Studio\DeSignForge.exe` directly and re-pin that copy if needed. Portable installs stay in place.

## Proofs and banners

- **Create proof** offers Quick Proof for internal review and Customer Proof for the redesigned portrait and landscape forms. Scale and square footage remain in the design dialog. Notes have their own cell, separate from color targets.
- **Copy Proof Data** uses the banner stock and selected finishing modifiers. A selected grommet option defaults to 24 inches unless the order specifies another spacing. Double-sided banners omit hems. Vinyl specifications omit ARLON branding.
- **Banner setup → Create banner in Illustrator** sends the current setup directly. For selected artwork, first select a grouped logo in Illustrator. With a linked file or no logo, Studio can launch Illustrator. Confirm once to create a new CMYK document.
- **Save setup for Illustrator panel** stores a plan without creating artwork. Use **Create banner from saved setup** in the panel. Each confirmation creates a new document.
- Grommet marks default to 0.25 inches across. Crosses use 1 pt at print size, or 0.1 pt in 1:10 artwork. Solid dots have no stroke. This leaves hardware size, offsets and spacing alone. An exact RC4/RC5 default of 0.75 or legacy default of 0.125 becomes 0.25 once. Save another value to override it. Reopen Banner setup and save a fresh plan to update a previously saved setup. Studio remembers the last linked logo per Windows user when picked and flags unavailable paths.
- For banner proofs use Active artboard with the original finished-edge guide intact. Set source scale to 10 for artwork produced at 1:10.

## First workstation check

Before rollout, test a hem-only and a custom-grommet banner, a double-sided job and both proof orientations. Confirm the 0.25-inch marks, 1 pt printed strokes and linked logo after reopening Studio. Check that 300 × 100 inches reads 208.333 sq ft per face in the dialog. Generate a proof, cancel another and check General units. Inspect the PDF, fonts, colors and cut dimensions. Automated checks cover simulated Illustrator calls. Final Windows and live Illustrator checks are still required.

See [source and release instructions](ARCHITECTURE.md) and [test status](STATE.md).
