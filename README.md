# Charmed Code

Charmed Code is an Alberta web design and development studio. The site presents its services, experience, featured work, and testimonials, with a contact form for project inquiries.

The site uses React 19, Vite 6, and GSAP ScrollTrigger. It is available on GitHub Pages in [English](https://angelwiebe.github.io/charmed-code/) and [Canadian French](https://angelwiebe.github.io/charmed-code/fr/).

## Local development

Use Node.js 22 to match GitHub Actions.

```sh
npm ci
npm run dev
```

Use `npm run build` to generate the production site in `dist/` and `npm run preview` to serve that build locally.

The English homepage is at `/` and the French homepage is at `/fr/`. The language links in the desktop header and mobile menu open the corresponding page.

## Tests

```sh
npx playwright install chromium
npm test
```

The suite builds and previews the production site, then checks both languages without JavaScript, search metadata and sitemap entries, mobile keyboard navigation, dialog focus, reduced motion, and contact form validation, retry, and timeout. Formspree requests are mocked.

To run another browser locally, install it with `npx playwright install firefox` or `npx playwright install webkit`, then set `PLAYWRIGHT_BROWSER` to that browser when running `npm test`. Set `PLAYWRIGHT_PORT` if port 4173 is already in use.

GitHub Actions runs the suite on pull requests targeting `main` and pushes to `main`. The matrix covers Chromium on Linux and Windows, Firefox on Linux, and WebKit on macOS.

## Editing the site

| Path | Contents |
| --- | --- |
| `src/data.js` | Services, professional experience, featured projects, and testimonials |
| `src/App.jsx` and `src/components/` | Page sections, navigation, and dialogs |
| `src/french.json` | Canadian French translations keyed by the English copy |
| `site-locales.js` | Language routes and localized search and social metadata |
| `src/index.css` and `src/assets/` | Styles, artwork, logo, and WebP images |
| `index.html` | Shared HTML template, structured data, and font links |
| `public/` | Favicon, social preview image, and robots.txt |

When editing English copy, update the matching key and translation in `src/french.json`.

The contact form validates submissions in the browser and sends them to Formspree. It confirms receipt after Formspree accepts the submission and keeps the entered text if sending fails. Preview builds use the same endpoint as production, so a successful local submission can create a real inquiry.

## Deployment

Pushes to `main` trigger the GitHub Pages deployment. The workflow gets the public origin and base path from GitHub Pages. To reproduce the current production build locally, use the origin without a path and pass the repository path separately.

```sh
SITE_ORIGIN=https://angelwiebe.github.io npm run build -- --base /charmed-code/
```

The build prerenders English into `dist/index.html` and French into `dist/fr/index.html`. Both pages contain readable content and language links before JavaScript loads. React enables interactive features such as dialogs and the contact form.

With `SITE_ORIGIN` set, the build emits absolute canonical, language alternate, social preview, and structured data URLs. It lists both languages in `sitemap.xml` and references the sitemap in the generated `robots.txt`. Without `SITE_ORIGIN`, local builds use relative URLs and omit the sitemap. For a future root-domain deployment, set `SITE_ORIGIN` to the configured domain and use a base path of `/`.
