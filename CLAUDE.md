# dotvision.io

Public repository. Never commit secrets, client names, prices, internal notes or business plans here.

- Read `docs/PRINCIPLES.md` before changing any page text or layout, and `security-house-rules.md` before touching the contact form, headers or CI.
- Static HTML in `public/`. No inline styles or scripts: the security headers block them. Use `public/assets/site.css` and `public/assets/main.js`.
- A new page also goes in the footer of every page, `public/sitemap.xml` and `public/llms.txt`. If it changes what we offer, update `public/index.md` too.
- Run the `verify` skill before opening a pull request, and say in the pull request what it printed.
- Work on a branch and open a pull request. Furyan approves the text and merges. Never push to `main`.
