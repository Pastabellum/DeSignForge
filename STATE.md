# Handoff

Chrome 1.4.3 on 9c4ce75bf8 with the Start Job 1.2.1 extension. Product actions share one row. Draft Email reads the matching Order Contact in a temporary same-origin frame on product pages. No queue reader, desktop viewer or Studio RC3 installer change. See FollowUps/README.md.

Full plugin ZIP SHA256 16d07625b8cd58382d401123a206004b73e7e57c088334ec85803b4734ab0903.

Passed locally: node units.js, node dimensions.js, node library-test.js, preview check.cjs, extension JS syntax, ZIP integrity, Chromium FollowUps/test.cjs and a saved order structure with simulated contact loading. FollowUps/product-test.cjs passed on simulated and saved product structures for estimate and paid layouts, with simulated contact and storage. Reproduced the missing unlabeled contact heading on 1.4.1. Chromium passed with a simulated contact card, split name elements and ambiguous headings. FollowUps/job-test.cjs passed simulated Start Job with mixed estimate statuses, Setup missing sizes, WIP, mismatched IDs and media validation. Live Windows and estimate downloads remain unverified. No live emails.

Next verify live contact loading and Gmail account selection, Windows installer, and Illustrator 300 × 100 inches (208.333 square feet per face) and cancel with units preserved.
