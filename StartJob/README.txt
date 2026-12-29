DeSignForge Chrome 1.4.5 | Start Job + ProofPress + Follow-Ups

If you already installed Chrome with Studio, skip Install.cmd and continue
with Chrome setup below. Confirm Store Gmail and your signature under
Draft Email on an order. See Follow-Ups.md for proof and email instructions.

Windows x64, .NET Framework 4.8, Chrome, Illustrator 2026 and mounted Google Drive

Studio RC5 and newer can update these files through Update everything.
Reload once when moving to 1.4.5. Later versions check the installed files
when you open CoreBridge or switch back to it. Refresh tabs when prompted.

For a manual update, finish all transfers, close old order tabs, extract the full
ZIP and run Install.cmd. The previous version is backed up next to StartJob12.
Go to chrome://extensions and reload DeSignForge.
Allow access to corebridge.s3.amazonaws.com if Chrome prompts you.
If the extension points at a different folder, load the installed folder below.
Refresh CoreBridge and wait for the Products table before clicking Start Job.

First install: Extract the entire ZIP. Run Install.cmd as the current Windows user.
It compiles Job.cs with the Windows Framework compiler, tests duplicate and
revision handling in a temporary folder, then registers the local helper.
If compilation or the test fails, keep the console error for troubleshooting.
No Studio or Illustrator panel update is required.

CHROME SETUP
Open chrome://extensions. Reload an existing installation or, on a new PC,
disable the previous ProofPress extension, turn on
Developer mode and click Load unpacked. Paste the folder copied by Install.cmd
or browse to %LOCALAPPDATA%\DeSignForge\StartJob12\Chrome.
The extension ID should be befminekahppafgfaigdfbnkcnadbbii.
Reopen the CoreBridge Design order page and keep Illustrator open.

FIRST ORDER
Choose an order you can verify. Open Setup first to check the customer,
artwork name and dimensions. If the defaults look right, subsequent orders
can start directly with Start Job in the lower right. Keep the tab open.
The path is G:\My Drive\1-CUSTOMER ART FILES\<customer>\<short number>\
Original downloads go in files. Artwork defaults to <short number> - <customer>.ai.
Setup can shorten the artwork name independently of the customer folder.
Use the exact existing customer folder spelling to avoid duplicate folders.
Start Job alone does not create a proof or send customer email.

Check the count in Manage Order Files against saved plus unchanged.
The extension requests the current file listing and uses temporary signed
CoreBridge S3 links. Only the filename and file bytes go to the local helper.
Do not share the temporary links. Sync requests a fresh listing.
Scripted downloads, new tabs, sign-in screens, pagination or other layouts
may require downloading manually and choosing Import local files.
If it fails, report the File rows count and link kind or general error only.
Avoid sending cookies, signed URLs or order data.
Sync re-fetches files, compares bytes locally and keeps differing revisions
with numbered suffixes. Existing AI files are never intentionally replaced.
Use one workstation at a time per job to avoid Google Drive sync conflicts.

ARTWORK
Start Job selects Design Needed on estimates and In Design on WIP. The E- prefix stays in CoreBridge. The numeric folder and artwork name are shared when the estimate becomes a paid order. The order page
must finish loading before Start Job. Setup preserves product IDs and quantities.
Only product blocks present in the rendered page can be detected. Verify the
product count, orientation, quantity and dimensions against the Products tab.
Setup allows adding/removing rows. Use decimal inches. Missing dimensions
pause AI creation, and the file import can still complete.
One CMYK artboard per supplied product. Check the size before production.
The layer presets create empty layers only. Oversize layouts need manual
Large Canvas setup. An existing document is reopened without adding boards.
On the second run check that the original AI and file count are unchanged.

ROLLBACK
Close Chrome and finish all transfers. To restore an upgrade, rename the current
StartJob12 folder and rename the desired StartJob12-backup-* to StartJob12.
Reopen Chrome and reload DeSignForge. Keep the registration for this rollback.
To uninstall instead, remove the extension at chrome://extensions and run
Unregister.cmd to remove this helper registration. Customer folders are unaffected.

Optional developer tests run with node check.cjs (Node 20+).
These simulate page and Illustrator objects. Live Windows/Chrome/Illustrator
and CoreBridge testing is still required.
