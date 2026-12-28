# Handoff

Chrome 1.4.2 on 9b3605661e with the Start Job 1.2.1 extension. Product actions share one row. Draft Email reads the matching Order Contact in a temporary same-origin frame on product pages. No queue reader, desktop viewer or Studio RC3 installer change. See FollowUps/README.md.

Full plugin ZIP SHA256 9a401bc47c8ff5d9ee366fa2acef3b1cba6de4e8ac7f2369ef4b2c7002bbc0c7.

Passed locally: node units.js, node dimensions.js, node library-test.js, preview check.cjs, extension JS syntax, ZIP integrity, Chromium FollowUps/test.cjs and a saved order structure with simulated contact loading. FollowUps/product-test.cjs passed on simulated and saved product structures for estimate and paid layouts, with simulated contact and storage. Reproduced the missing unlabeled contact heading on 1.4.1. Chromium passed with a simulated contact card, split name elements and ambiguous headings. No live emails.

Next verify live contact loading and Gmail account selection, Windows installer, and Illustrator 300 × 100 inches (208.333 square feet per face) and cancel with units preserved.
