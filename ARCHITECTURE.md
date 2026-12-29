# Source map

The editable RC3 files are flat at the root. Use layout.json to resolve package paths before editing. Trace CoreBridge intake through read.js, proof layout through ProofPress.jsx and library UI through Library.xaml and Library.cs. Assemble.ps1 reconstructs the baseline with the full release ZIP. Package.json describes the extracted contents. SHA256SUMS.txt covers release archives.


FollowUps/ contains the Chrome 1.4.3 extension update for Start Job 1.2.1. FollowUps/job.js handles numeric job folders and estimate versus paid selection. It keeps the archived RC3 package mapping intact. See FollowUps/README.md for installation and tests.

StudioIcon/ contains a separate Windows icon updater. It rebuilds the installed Studio sources using /win32icon and creates Start and desktop shortcuts. The RC3 package and checksum mapping remain unchanged.
