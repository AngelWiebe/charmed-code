# Charmed Code

[Charmed Code](https://charmedcode.ca/) is an Alberta web design and development studio. This project contains the bilingual studio site and a standalone 3D printing page. Vite builds both for GitHub Pages.

| Route | Contents | Source |
| --- | --- | --- |
| `/` | English studio homepage | [React app](src/App.jsx) |
| `/fr/` | Canadian French studio homepage | [Translations](src/french.json) |
| `/3d-printing/` | English printing services, gallery, quote form and privacy policy | [Printing page](3d-printing/index.html) |

The printing page is intended for direct sharing. Keep the printing and studio pages separate, with no links from either to the other. It uses `noindex` and stays out of the sitemap. Anyone with the URL can still open it.

## Run locally

Use Node.js 22.19 or newer in the 22.x series for compatibility with the site and Cloudflare tooling. From the project root, run

```sh
npm ci
npm run dev
```

Open the address Vite prints. To preview the printing page, append `/3d-printing/` to that address, typically [localhost:5173/3d-printing/](http://localhost:5173/3d-printing/). Vite also accepts `/3d-printing` without the trailing slash.

**Local forms can send real inquiries.** Both the studio contact form and text-only printing quotes use Formspree. Use the automated tests for simulated submissions.

## Edit the site

### Studio pages

React 19 renders both languages from the same components. GSAP ScrollTrigger handles scroll effects. When changing English copy, update the matching key and translation in [src/french.json](src/french.json).

| Path | What to edit |
| --- | --- |
| [src/data.js](src/data.js) | Services, experience, featured projects and testimonials |
| [src/components/](src/components/) | Page sections, navigation, contact form and dialogs |
| [src/index.css](src/index.css) and [src/assets/](src/assets/) | Styles, artwork and branding |
| [site-locales.js](site-locales.js) | Language routes and localized search and social metadata |
| [index.html](index.html) and [public/](public/) | Homepage template, structured data, favicon, social preview and crawler rules |

### 3D printing

The printing page has its own HTML, CSS and JavaScript. It shares the studio logo and favicon. The [castle illustration](3d-printing/castle.svg) is the hero artwork.

| Path | What to edit |
| --- | --- |
| [3d-printing/index.html](3d-printing/index.html) | Services, gallery cards, quote fields and privacy policy |
| [3d-printing/printing.css](3d-printing/printing.css) | Layout, gallery backgrounds, original photo crops and focus styles |
| [3d-printing/gallery/](3d-printing/gallery/) | WebP print images and original reference photos |
| [3d-printing/gallery.js](3d-printing/gallery.js) | Memorial carousel, photo viewer and reference insets |
| [3d-printing/quote.js](3d-printing/quote.js) | File validation, verification, submission and retries |

To add a gallery example, put the web-ready image in `3d-printing/gallery/` and follow an existing print button in the HTML. Include descriptive alt text and a short title. For a comparison, add an `original` inset with a descriptive label and define its photo, position and zoom in the stylesheet. Check the crop in both the card and enlarged view.

Use the `dark-backdrop` class on light print images for better contrast. The memorial carousel counts slides automatically. Keep explicit designs inside the collapsed novelty section and update its summary when the count changes. Adjust the [gallery tests](tests/printing.spec.js) when adding or removing examples.

## Printing quotes and private files

Without upload settings, customers can send a description or model link. With uploads enabled, the form accepts one file up to 25 MB in STL, 3MF, OBJ, STEP, STP, JPG, JPEG or PNG format.

Cloudflare Turnstile verifies the upload. A Worker saves the file in private R2 storage and returns a reference. Formspree receives that reference with the customer's contact details and message. To retrieve a file, find **Print file reference** in the inquiry and look up the matching object under `quotes/` in the `charmed-print-quotes` bucket. Files can remain in storage if the subsequent quote submission fails.

| Setting | Where it belongs | Value |
| --- | --- | --- |
| `VITE_PRINT_UPLOAD_URL` | GitHub Actions repository variable | Public HTTPS Worker address ending in `/upload` |
| `VITE_PRINT_SITE_KEY` | GitHub Actions repository variable | Public Turnstile site key |
| `TURNSTILE_SECRET` | Cloudflare Worker secret | Private Turnstile key. Keep it out of source files and all `VITE_` variables. |

See the [upload service guide](uploads/README.md) for Cloudflare setup, local storage testing and deployment. In local emulator mode, quotes with attachments stop before Formspree. Text-only submissions still reach Formspree.

## Tests

```sh
npx playwright install chromium
npm test
```

Run `npm test -- printing.spec.js` for the printing page alone. Playwright builds and serves the site with test settings. The tests simulate Formspree, Turnstile and file uploads, so they cannot confirm live delivery.

The suite checks prerendered languages, metadata, keyboard navigation, dialog focus, reduced motion, form validation and retries. Printing checks also cover direct access, separation from the homepages, gallery comparisons and the explicit-content disclosure.

Set `PLAYWRIGHT_PORT` if port 4173 is busy. To test another browser, install it with `npx playwright install firefox` or `npx playwright install webkit` and set `PLAYWRIGHT_BROWSER` accordingly. The [test workflow](.github/workflows/playwright.yml) runs on pull requests and pushes to `main` across Chromium, Firefox and WebKit.

## Build and deploy

The [Pages workflow](.github/workflows/deploy-pages.yml) builds on pushes to `main` or a manual run on `main`. It publishes the contents of `dist/` at the root of `https://charmedcode.ca`. Deploy changes to the Cloudflare Worker separately using the [upload service guide](uploads/README.md).

To preview the production domain metadata locally, run

```sh
SITE_ORIGIN=https://charmedcode.ca npm run build
npm run preview
```

The build uses the upload settings available at build time. Rebuild after changing them or after running Playwright, which builds with mock settings.

- [Vite configuration](vite.config.js) prerenders the studio pages into `dist/index.html` and `dist/fr/index.html`. Both contain readable content and language links before JavaScript loads.
- The separate printing entry produces `dist/3d-printing/index.html`. Vite bundles referenced images, scripts and styles automatically. Commit the source files and gallery assets. Leave generated `dist/` files out of version control.
- With `SITE_ORIGIN` set, the studio pages use absolute metadata URLs. The sitemap lists only the two studio routes, and the generated `robots.txt` points to it. Local builds without an origin omit the sitemap.
