# DeSignForge Chrome 1.4.3 · Order email

For a workstation already running Start Job 1.2.1 or Chrome 1.3.x through 1.4.2, extract the repository and run Update Chrome.cmd with button.js, followups.js and job.js beside it. This backs up the installed Chrome folder and removes the queue reader from the manifest. For the full plugin ZIP, use Install.cmd. Reload DeSignForge at chrome://extensions and refresh all CoreBridge tabs. The Studio installer is unchanged.

## Start Job

Open Products and wait for the rows. Setup lists only Estimate Design Needed or WIP In Design products. Check the product numbers and enter missing dimensions in inches. Estimates and converted orders use the same numeric folder under the customer. Start Job imports order files separately from the artboard selection. Existing AI files reopen unchanged. Add any new artboards manually in an existing document.

## Draft Email

On product pages, Draft Email sits beside Order View and Copy Proof Data. Clicking it loads the linked CoreBridge order temporarily in a same-site frame and checks the user, order ID and number before reading Order Contact. If the site blocks this, use Draft Email on Order Contact directly. On the order page the button stays in the header. The reader also checks the visible contact heading above the email table. An unverified name leaves the first name empty and uses “Hi there” until you edit it. Verify the recipient. Multiple, inactive or missing contacts require manual entry. The button defaults to a follow-up. Estimates also offer an initial proof template. Choose Open Gmail, check the From address, attach any proof and send manually.

Confirm the shared store address and your signature under Gmail, signature and templates. Save settings or Open Gmail remembers your name locally for this login. Cancel alone does not save. If Gmail handles your signature, turn off Include signature. Saved preferences are per CoreBridge login apart from the shared mailbox on this Chrome profile. Enable direct opening for one-click follow-ups with a single contact. Shift-click Draft Email to change settings or select the initial template.

No inbox access or automatic sending. Queue UI and scanning are removed. Previous tracking records remain in local storage, unused. A missing assignment is not proof of ownership. Verify the order before drafting.

## Development

Run python FollowUps/build.py PATH_TO_EXTRACTED_PREVIEW on a working copy of Start Job 1.2.1 or a 1.3.x or 1.4.x release. Run node FollowUps/test.cjs, node FollowUps/product-test.cjs and node FollowUps/job-test.cjs with Playwright and Chromium installed. CHROME can override the browser executable. Keep customer pages out of Git.
