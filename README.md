# DeSignForge Studio 1.0 RC3

**[Studio Windows icon update](StudioIcon/README.md)** · Close Studio, download the repository ZIP, extract it and run StudioIcon/Install-Icon.cmd against the installed app. [Standalone Windows icon](StudioIcon/DeSignForge.ico)

**[Chrome 1.4.3 for Start Job](FollowUps/README.md)** supports Design Needed on estimates alongside In Design on paid orders. The Studio RC3 installer below remains separate.

Created by Allen Dannhaeuser. Windows x64 and Illustrator 2026 release candidate.

[Download the complete installer](https://github.com/Pastabellum/DeSignForge/releases/download/v1.0.0-rc.3/DeSignForge-1.0-RC3.zip) · [Release files](https://github.com/Pastabellum/DeSignForge/releases/tag/v1.0.0-rc.3)

Extract the full ZIP, close Studio and Illustrator, then run **Install or Update.cmd**. Choose 1 for both, 2 for the panel or 3 for Studio. The bundled RC3 Chrome extension stays at 0.1.8. Use the release ZIP for installation. GitHub's automatic source archives omit the bundled runtime and catalog.

## Changes since the pilot

- Studio includes symbol packs, texture management, artwork placement, and an installer with backups.
- ProofPress 0.3.0 and panel 0.9.10 share the same proof script. Large Canvas correction applies to measured artwork. Keep source scale at 1 for full-size designs. Imported finished sizes remain unchanged.
- Proof rulers follow the source document. The script checks and restores General units on exit. Reset any previously changed preference once before testing.
- Check a 300 × 100 inch rectangle for 208.333 square feet per face. Verify General units after generating and cancelling a proof. Live Illustrator and Windows checks remain necessary.

## Source and verification

The root tracks editable files. layout.json maps package paths to these files. Copy the full release ZIP beside Assemble.ps1 and run that script in Windows PowerShell to reconstruct and verify the unmodified release. Preserve original bytes when checking out files. SHA256SUMS.txt covers the four release ZIPs. Package.json covers the extracted contents.

Run node units.js, node dimensions.js and node library-test.js from the root for simulated checks. For changes, rebuild the panel and manual copy, update the installer checksum and regenerate the package manifest before distribution. Keep signing keys, personal libraries and customer orders out of Git.
