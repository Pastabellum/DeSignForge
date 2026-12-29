# Handoff

## Release

Studio 1.0 RC5 targets public tag v1.0.0-rc.5 on the b848cdf RC4 baseline. The complete workstation includes panel 0.9.12, ProofPress 0.3.2, Chrome 1.4.5, Start Job and the Studio 1.1 icon. The tested archive is pinned in SHA256SUMS.txt. See README.md for the download and installation paths. Publish the full ZIP and checksum together and verify the tag against main.

Install option 4 once per Windows user. Reload the existing unpacked extension once or load it on a new PC. Future releases appear on Studio launch and through Check for updates. Update everything updates the current PC and user. It requires the installed shortcut, completed transfers and closed Illustrator. Studio checks published stable releases and release candidates. An offline check failure leaves all tools usable.

## Local verification

- Verified all 396 payload files and Package.json in the RC5 installer and reproduced the ZIP byte for byte. Checked the panel signature, installer pin, source parity and version guard. The panel footer shows its own version and ProofPress independently of the desktop app.
- Compiled Studio and Start Job against .NET Framework 4.8 references in C# 5 mode. Exercised the updater subprocess with Mono and local Python, including a GitHub check and a refused downgrade. Passed ten groups of Python tests covering release selection, damaged files, path checks, staging and cleanup. A simulated older client staged the full RC5 ZIP.
- Simulated all four installation modes, RC2 through RC4 upgrades, version checks from the installed copy, shortcuts, backups, setup handoff, busy apps, failure rollback, restart and downgrade refusal. Windows process and registry operations were mocked.
- Passed the units, dimensions, library, 48 banner plans, banner setup, two 2027 layouts, panel and Chrome suites. In Chromium with simulated extension APIs, a changed Chrome manifest triggered a reload request after drafts, setup edits and transfers ended. No additional permissions were added.
- The packaged button and offline reader produced matching proof data on the private hem-only sample. The simulated proof showed the expected material, printing, finish, dimensions and faces. No customer data, shop masters or signing keys are release inputs.

## Next workstation check

Follow ROADMAP.md on a Windows design PC first. Verify the installed shortcut, Chrome helper registration, live Illustrator output and General units. On the next release, verify the update restart and actual unpacked extension reload on that PC before rolling out to others.
