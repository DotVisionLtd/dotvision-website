---
name: verify
description: Test the dotvision.io site in a real browser before a pull request, after any change to public/, vercel.json or the page text.
---

# Verify the site

1. Install once: `npm ci`, `python -m pip install playwright`, `python -m playwright install chromium`. On Windows use `py` instead of `python`.
2. Run `npm run build` (copies the fonts), then `python scripts/verify.py`.
3. It serves `public/` locally with the real headers from `vercel.json` and checks every page at 1440, 768, 375 and 320 px: sideways scroll, headings, duplicate ids, button size, console and security-header errors, internal links, the menu, the cookie banner, the basics check, the empty contact form, and the wording rules that a script can check.
4. Fix every `FAIL` and run it again until it prints `PASS`. Don't loosen a check to make it pass.
5. Look at the screenshots of the pages you changed. The folder is printed at the end. A script can't tell whether a page looks right.
6. Read the changed text against `docs/PRINCIPLES.md`.

It can't test sending the contact form. That only works on the live site, so ask Furyan to send one test message if `api/contact.js` or the form changed.
