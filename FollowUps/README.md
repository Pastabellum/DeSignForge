# DeSignForge Chrome 1.4.0 · Order email

For a workstation already running Start Job 1.2.1 or Chrome 1.3.x, extract the repository and run Update Chrome.cmd with followups.js beside it. This backs up the installed Chrome folder and removes the queue reader from the manifest. For the full plugin ZIP, use Install.cmd. Reload DeSignForge at chrome://extensions and refresh all CoreBridge tabs. The Studio installer is unchanged.

## Draft Email

On an order or estimate, choose Draft Email in the order header. DeSignForge reads the current order only and may open Order Contact to load the address. Verify the recipient. Multiple, inactive or missing contacts require manual entry. The button defaults to a follow-up. Estimates also offer an initial proof template. Choose Open Gmail, check the From address, attach any proof and send manually.

Confirm the shared store address and your signature under Gmail, signature and templates. If Gmail handles your signature, turn off Include signature. Saved preferences are per CoreBridge login apart from the shared mailbox on this Chrome profile. Enable direct opening for one-click follow-ups with a single contact. Shift-click Draft Email to change settings or select the initial template.

No inbox access or automatic sending. Queue UI and scanning are removed. Previous tracking records remain in local storage, unused. A missing assignment is not proof of ownership. Verify the order before drafting.

## Development

Run python FollowUps/build.py PATH_TO_EXTRACTED_PREVIEW on a working copy of Start Job 1.2.1 or the 1.3.x release. Run node FollowUps/test.cjs with Playwright and Chromium installed. CHROME can override the browser executable. Keep customer pages out of Git.
