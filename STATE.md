# Handoff

Chrome 1.3.1 preview on 0426f76a53 with the Start Job 1.2.1 extension. Studio RC3, Illustrator and the historical package manifest are unchanged.

Full plugin preview ZIP SHA256 a0847ceb146d46cf81d56a1ebb7f2c980ccd723ef3d6029861adf6c82655834a. GitHub includes the incremental update and rebuild instructions in FollowUps/. No tenant data or installer runtime in this update.

Passed locally: node units.js, node dimensions.js, node library-test.js, preview check.cjs, extension JS syntax, ZIP integrity, Chromium FollowUps/test.cjs against synthetic queues and three saved HTML layouts populated with synthetic rows and mocked storage and Gmail opens.

Also passed the isolated-world Chromium grid test with jQuery 1.7.2 and DataTables 1.9.1 using 20 synthetic products on each saved table layout, including hidden assignments, filtering, sorting and estimate prefixes. Checked shared mailbox settings, per-login signatures and scoped search URLs.

Next check Windows installation, live row and contact mapping, account selection, and Illustrator 300 × 100 inches (208.333 square feet per face) then cancel and verify units. No live emails tested. Status changes require manual logging.
