# Random Candy Land — Source of Truth

Production website: https://randomcandyland.com  
Repository: https://github.com/patrickchristianandrews/RandomCandyLand.com

This is the **current source repository**, not a bundle of historic deployments. Edit source files and let CI build the production site. Do not restore retired homepage snapshots, old ZIP exports, or duplicate compiled assets.

## Site entry points

The homepage lives in `src/pages/RandomCandyLandHome.tsx` with styles in `src/workshop.css`. Free & Cheap Things and Experiences share `public/freebies/index.html` and its offers catalog. Other sections include News in a Nutshell, the Wonder Index, AI tools and public research directories.

Liquid Wave at `/liquid-wave/` is the music sequencer. The build packages the FM-1 installers and firmware via `scripts/install-liquid-wave.py`. The native Pixel Watch project under `wear-os/` has its own build and license.

## Development and deployment

Requires Node.js 22+, Bun (for the CI's locked dependencies), and Python + Pillow for icon rendering during deployment.

```bash
bun install --frozen-lockfile
bun run lint
bun run build
node scripts/check-public-pages.mjs
```

The build writes `dist/` from **root `index.html`** and the entire `public/` tree. It then inlines the React assets into the produced homepage and publishes a separate 404 page. Do **not** commit these built files or a second root HTML snapshot. The development server uses `server.ts` and Vite middleware. Only the GitHub Pages workflow is used for site publishing; the previous external-host deployment configuration has been removed.

### Live production

The canonical deployer is `.github/workflows/deploy.yml`. It rebuilds, validates, performs Chrome smoke tests and publishes `dist/` to GitHub Pages. The repository currently also triggers a legacy GitHub-provided **"pages build and deployment"** job due to branch-source Pages settings. The custom workflow waits for the legacy job so the latest built site publishes last; avoid enabling another competing deployer. To simplify later, configure **Settings → Pages → Build and deployment → GitHub Actions** and confirm the existing custom workflow deploys successfully, then remove the legacy wait from `deploy.yml`.

Both root `CNAME` (required by the legacy branch-source GitHub Pages publisher) and `public/CNAME` (copied into Vite's dist for the canonical GitHub Actions publisher) intentionally contain `randomcandyland.com`. Keep them identical until Pages Settings are switched completely to GitHub Actions.

### Android / iPhone installs

The site and each standalone attraction offer their own **Add to Home Screen** web app install via `public/install-app.js` and scoped web manifests under `public/app-manifests/`. Install by visiting the intended attraction and tapping **Install**; on Android Chrome can show the native install prompt, while on iPhone Safari offers **Share → Add to Home Screen**. These are **PWAs, not signed iOS IPA files or store-distributed Android APKs**. The service worker provides network-first caching with limited offline fallback, not guaranteed offline availability for every feature. User records are stored locally by their respective app code.

### Pixel Watch

`wear-os/trumpagotchi/` is a completely separate offline **native Wear OS** project. It has the cartoon pixel screen and a five-key pentatonic piano (C D E G A), with a full tune button. Changes to the phone website do not automatically update the watch app; keep both explicitly in sync if desired.

To build locally, use JDK 17, Gradle 8.9 and Android SDK 35:

```bash
cd wear-os/trumpagotchi
gradle :app:assembleDebug
```

To download a prebuilt, test-signed APK without a computer, open **GitHub Actions → Build Trumpagotchi Pixel Watch APK → latest successful run → Artifacts → Trumpagotchi-PixelWatch-APK**. The artifact ZIP contains `app-debug.apk`. Sideload it using Wear Installer 2 or Android Debug Bridge over Wi-Fi. GitHub Actions artifacts are time-limited; **no permanent binary is committed to the source repository**.

## Retired sections

Candy Cart (`/deals/` and its sub-pages), the Amazon deal finder (`/amazon-deal-hunter/`), the holiday deals Android app and Image Studio (`/image-studio/`) were retired on 2026-12-29 at the owner's request. LM Pastel (`/lm-pastel/`) was retired the next day because it lives on Lucid Fluid. Their old addresses hold only a small page that forwards visitors home. Do not restore them, their feeds, their build steps or links to them, and do not commit deal refreshes to `public/deals/`. `scripts/check-public-pages.mjs` fails the build if they come back.

## News in a Nutshell

`public/news/digest.json` holds the rolling seven-day list of articles and `public/news/perspectives.json` holds the grouped coverage comparisons. Both carry the same `updatedAt` and `editionDate`. Every article needs a real source link that was opened and read; every group lists at least two of those articles from different outlets. See `docs/NEWS-EDITIONS.md` for the full update routine.

## Things and Fun

`public/freebies/offers.json` holds every free thing and experience shown at `/freebies/`. It is refreshed once a day, at the same time as the news. Every listing must be confirmed on its official page. See `docs/FREEBIES-UPDATES.md` for the routine and run `node scripts/freebies-audit.mjs` before publishing.

## Guardrails for another developer or model

- **Preserve all active pages and assets**. Do not reintroduce the old luxury-resort homepage or retired pop-culture crown-battle/second pet prototypes.
- **One canonical source**: root `index.html`, `src/` for React, `public/` for static sites/assets, `wear-os/` for watch app; GitHub Actions publishes generated `dist/`.
- **No duplicate exports**: removed stale root `assets/`, root `audio/`, compiled HTML snapshots, `.aistudio` scratch artifacts, and three large published ZIP archives.
- Keep the original GPL-3.0-only attribution and source notices for the independent watch app. Original project: https://github.com/adamcharleswilsonmusic-code/Trumpagotchi v1.0.0. The retained native project includes its license in `wear-os/trumpagotchi/LICENSE`.
- Do not expose secrets, publish unrestricted paid model endpoints, or commit personal keys. `.env.example` provides a template.
- Verify GitHub Actions after edits and check actual live behavior; do not interpret a successful commit as a successful deployment.
