# Unwrapped — standalone Cloudflare migration

Source extracted from RandomCandyLand.com at 954756fc66b363e1387debee6bc4c443a2e50bf5. The deployment includes only the Unwrapped application, not the parent site. `public/after-dark/` is the original source; the build removes parent branding and tracking, changes the QR destination, and generates independent PWA assets. No new server storage or analytics is introduced. Old origin localStorage must be transferred using the private JSON backup/restore UI before cutover.

## Build and test
Node 22+, `npm install`, `npx playwright install --with-deps chromium` (Linux), `npm run build`. This runs the original fictional two-person browser test and regenerates five PDFs, then validates local asset paths and PDF signatures. Do not deploy if build fails. `npm run deploy` deploys the generated dist directory after Cloudflare authorization. Test the workers.dev preview, then attach theunwrapping.com and www.theunwrapping.com using the Worker settings. Preserve Random Candy Land until production tests pass.

## Cutover
Test root, quizzes, sample PDFs, all four report modes, JSON backups, imports, compare, mobile install and QR scanning. Configure an old-domain path redirect only after offering existing users a way to export private backups; never redirect the old site homepage or unrelated routes. Do not add an SPA fallback: missing PDFs must return 404, not HTML. A new private repository should receive a clean export of this branch (not the old project's history).
