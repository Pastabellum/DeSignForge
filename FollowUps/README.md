# DeSignForge Chrome 1.3.1 preview

For an existing Start Job 1.2.1 or 1.3.0 installation, download this repository and extract it. Run Update Chrome.cmd from this folder with followups.js and queue-reader.js beside it. It backs up the installed Chrome folder before changing the manifest and adding followups.js. To restore, copy that backup over the installed Chrome folder. Reload DeSignForge in chrome://extensions and refresh CoreBridge. The only new permission is local extension storage. No Studio or Illustrator reinstall is needed.

Open Settings and confirm Store Gmail once per Chrome profile and CoreBridge store. The old address is suggested only to the designer who saved it. Save to share the address locally. Repeat on other workstations. Use separate CoreBridge logins. Each login keeps its own signature, templates, timing and tracking. Local filtering does not restrict access within the shared Gmail mailbox.

Check your signature name and job title. The default comes from the CoreBridge designer list and uses a nickname in parentheses when present. Turn off Include my signature if Gmail already supplies it. Check the From address in Gmail. No Gmail API or inbox access. Draft in Gmail opens a new message. Copy + find copies your signed text and searches the order number with the customer as sender, recipient or CC. Leave To blank to search by order number alone. Check the conversation before pasting into Reply. Attach the correct PDF manually.

- Estimate queue supports initial proofs and reminders. Log proof sent after sending, including after revisions. Use the actual sent date for existing work.
- WIP uses CoreBridge for the original proof. Log proof sent here or in Awaiting Approval. WIP itself never prompts a reminder.
- Awaiting Approval shows your visible assigned products grouped by order. Review the products before contacting the customer. Log follow-up sent only after sending. Reset tracking on approval or mark Revisions to pause. A new proof resets the reminder count.
- Five weekdays by default, excluding weekends only. Local dates do not sync across devices. CoreBridge rows outside the current page or filter are excluded. Check Gmail for replies first. Clearing extension storage or uninstalling can remove local history.
- If matching fails, check Diagnostics. It reports counts, column information and whether the assignment came from the HTML or the DataTables grid. The page-side reader checks the hidden Designer ID against the signed-in user for rendered rows. Unknown assignments are skipped. Approved proof products are excluded from reminders. E-prefixed estimates and paid orders have separate histories. Customer contact fields may need manual entry. No guessed addresses or automatic sends.

For maintainers, run python FollowUps/build.py PATH_TO_EXTRACTED_1.2.1 on a copy of the workstation preview to build the full extension. Run node FollowUps/test.cjs with Playwright and Chromium installed. CHROME can override the executable. An optional directory argument reads saved queue structures offline with synthetic rows. Keep tenant files and HTML captures out of Git.

For the dynamic grid regression, run node FollowUps/grid-test.cjs PATH_TO_JQUERY_1.7.2 PATH_TO_DATATABLES_1.9.1 with an optional saved page directory. This uses a separate script world and synthetic assignments.
