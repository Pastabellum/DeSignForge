# DeSignForge Chrome 1.4.6

## Installation

If you installed Chrome with Studio, continue at step 2. Each Windows user needs their own installation.

1. Close active Start Job transfers and extract the full ZIP. Run `ProofPress\Install.cmd` from the Studio package or `Install.cmd` from the standalone Chrome package. In a full source checkout, run `StartJob\Install.cmd`. Each installs the same reader, extension and Windows helper. Upgrades back up the previous installation beside the StartJob12 folder.
2. Open `chrome://extensions`. If DeSignForge is already loaded from the installed folder, click Reload. For a new setup, disable the legacy ProofPress extension, enable Developer mode and choose Load unpacked. Select `%LOCALAPPDATA%\DeSignForge\StartJob12\Chrome`. Verify version 1.4.6 and ID `befminekahppafgfaigdfbnkcnadbbii`.
3. Refresh all CoreBridge tabs. Open a product, choose Copy Proof Data and check the production fields before approval. On an order, confirm the store Gmail address and designer signature in Draft Email.

## Updates from Studio

Once you have loaded 1.4.5 or newer from the installed folder, use **Update everything** in Studio. Open a CoreBridge page or return to one after setup. The extension checks its local manifest, defers a reload during active jobs, setup edits or drafts and reminds you to refresh tabs. Save your work before refreshing. If the old version persists, use Reload in Chrome and refresh the tabs. No additional browser permissions are needed.

## Banner proofs

Copy Proof Data and Offline.html use the same reader. A 13oz banner with only hemming selected should import as **13oz Banner**, **Full Color Print**, **Hemmed edges**. A selected grommet option uses the specified pitch or 24 inches by default. Double-sided banners omit hems. Check unfamiliar stocks and custom spacing flagged for review. Vinyl descriptions omit the ARLON brand and associated series.

## Start Job

Open Products and wait for the rows. Setup lists only Estimate Design Needed or WIP In Design products. Check the product numbers and enter missing dimensions in inches. Estimates and converted orders use the same numeric folder under the customer. Start Job imports order files separately from the artboard selection. Existing AI files reopen unchanged. Add any new artboards manually in an existing document.

## Draft Email

On product pages, Draft Email sits beside Order View and Copy Proof Data. Clicking it loads the linked CoreBridge order temporarily in a same-site frame and checks the user, order ID and number before reading Order Contact. If the site blocks this, use Draft Email on Order Contact directly. On the order page the button stays in the header. The reader also checks the visible contact heading above the email table. An unverified name leaves the first name empty and uses “Hi there” until you edit it. Verify the recipient. Multiple, inactive or missing contacts require manual entry. The button defaults to a follow-up. Estimates also offer an initial proof template. Choose Open Gmail, check the From address, attach any proof and send manually.

Confirm the shared store address and your signature under Gmail, signature and templates. Save settings or Open Gmail remembers your name locally for this login. Cancel alone does not save. If Gmail handles your signature, turn off Include signature. Saved preferences are per CoreBridge login apart from the shared mailbox on this Chrome profile. Enable direct opening for one-click follow-ups with a single contact. Shift-click Draft Email to change settings or select the initial template.

No inbox access or automatic sending. Queue UI and scanning are removed. Previous tracking records remain in local storage, unused. A missing assignment is not proof of ownership. Verify the order before drafting.

## Development

Run `node StartJob/check.cjs` in the repository or `node check.cjs` beside Install.cmd in a package. With Playwright and Chromium installed, run `node banner-intake-test.cjs`, `node FollowUps/test.cjs`, `node FollowUps/product-test.cjs` `node FollowUps/job-test.cjs` and `node FollowUps/reload-test.cjs` from the repository root. CHROME can override the browser executable. Keep customer pages out of Git.
