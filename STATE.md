# Handoff

Chrome 1.4.3 on 9c4ce75bf8 with the Start Job 1.2.1 extension. Product actions share one row. Draft Email reads the matching Order Contact in a temporary same-origin frame on product pages. No queue reader, desktop viewer or Studio RC3 installer change. See FollowUps/README.md.

Full plugin ZIP SHA256 16d07625b8cd58382d401123a206004b73e7e57c088334ec85803b4734ab0903.

Passed locally: node units.js, node dimensions.js, node library-test.js, preview check.cjs, extension JS syntax, ZIP integrity, Chromium FollowUps/test.cjs and a saved order structure with simulated contact loading. FollowUps/product-test.cjs passed on simulated and saved product structures for estimate and paid layouts, with simulated contact and storage. Reproduced the missing unlabeled contact heading on 1.4.1. Chromium passed with a simulated contact card, split name elements and ambiguous headings. FollowUps/job-test.cjs passed simulated Start Job with mixed estimate statuses, Setup missing sizes, WIP, mismatched IDs and media validation. Live Windows and estimate downloads remain unverified. No live emails.

Next verify live contact loading and Gmail account selection, Windows installer, and Illustrator 300 × 100 inches (208.333 square feet per face) and cancel with units preserved.

Studio icon 1.1 on 3e578f016e adds a black base beneath the white nib. StudioIcon/Install-Icon.cmd targets the installed Studio folder. ZIP SHA256 14520de594715c8cf94783fb438e693a3951d48efc0944cd6e3e5685b225a8c4. Verified ten ICO sizes, ZIP, simulated build and shortcut rollback with python -B StudioIcon/test_icon.py and the three root Node tests. Check installation, taskbar, shortcuts, Illustrator size and cancel on Windows. The archived installer still needs this separate update.
