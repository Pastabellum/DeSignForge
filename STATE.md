# Handoff

Studio 1.0 RC4 incorporates Quick Proof 77732f5 on the d3f15fe public main baseline, the 1.1 icon, panel 0.9.11, ProofPress 0.3.2 and Chrome 1.4.4. The tested package is pinned in SHA256SUMS.txt. The tested version is the code at tag v1.0.0-rc.4. Select option 4 for a full workstation. See README.md for paths and upgrade checks.

The 2027 forms have four spec columns. Scale and calculated areas stay in the designer dialog. Banner setup can create the document directly or save the plan for the panel. Check Versions.cmd detects older managed files and changes to the script, templates and reader.

## Local checks

- Extracted and checked all 394 payload files, matched the desktop, signed panel and manual copies, verified the local panel signature and installer pin, and reproduced the release ZIP checksum. The RC2 installer bundled panel 0.9.9.
- Compiled Studio and Job.cs against .NET Framework 4.8 references in C# 5 mode. Ran managed native helper tests, 48 banner plans and simulated settings handlers. Simulated fresh installs, RC2/RC3 upgrades, shortcut handling, backups, failure rollback, unknown folders and version drift.
- Passed Node tests for units, dimension lines, library, banner drawing and both proof orientations. Chromium covered the panel with a simulated Illustrator host, banner intake, Start Job, contact detection, email drafting and both order types. The saved hem-only product produced identical PP1 data from the packaged button and offline importer. The simulated customer proof showed the expected stock, graphics, finish, size and faces without overflow. Other grommet and double-sided cases used fictional products.
- No live email, order edits or customer files were published. Real Windows installation, Chrome native registration, Illustrator UI, PDF appearance, physical output and live CoreBridge modifier variants need the first workstation check in ROADMAP.md.
