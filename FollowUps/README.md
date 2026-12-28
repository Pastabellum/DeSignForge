# DeSignForge Chrome 1.3.0 preview

For an existing Start Job 1.2.1 installation, download this repository and extract it. Run Update Chrome.cmd from this folder with followups.js beside it. It backs up the installed Chrome folder before changing the manifest and adding followups.js. To restore, copy that backup over the installed Chrome folder. Reload DeSignForge in chrome://extensions and refresh CoreBridge. The only new permission is local extension storage. No Studio or Illustrator reinstall is needed.

Each designer should use a separate Chrome profile and their own CoreBridge login. Open Settings in a design queue and enter your work Gmail address. Check the sender in Gmail every time. Use Gmail's signature. No Gmail API or inbox access. Composing opens a new message. To continue a thread, use Copy + find and paste into Reply. Verify the contact and attach the correct PDF yourself.

- Estimate queue supports initial proofs and reminders. Log proof sent after sending, including after revisions. Use the actual sent date for existing work.
- WIP uses CoreBridge for the original proof. Log proof sent here or in Awaiting Approval. WIP itself never prompts a reminder.
- Awaiting Approval shows your visible assigned products grouped by order. Review the products before contacting the customer. Log follow-up sent only after sending. Reset tracking on approval or mark Revisions to pause. A new proof resets the reminder count.
- Five weekdays by default, excluding weekends only. Local dates do not sync across devices. CoreBridge rows outside the current page or filter are excluded. Check Gmail for replies first. Clearing extension storage or uninstalling can remove local history.
- If matching fails, check Diagnostics. It only reports counts and column information. Customer contact fields may need manual entry. No guessed addresses or automatic sends.

For maintainers, run python FollowUps/build.py PATH_TO_EXTRACTED_1.2.1 on a copy of the workstation preview to build the full extension. Run node FollowUps/test.cjs with Playwright and Chromium installed. CHROME can override the executable. An optional directory argument reads saved queue structures offline with synthetic rows. Keep tenant files and HTML captures out of Git.
