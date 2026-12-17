# Private print attachments

The printing page works with text-only Formspree quotes until both public build settings are supplied. The Worker accepts a single file up to 25 MB and stores it under a random key in private R2. Only the key goes into the quote. There is no public download endpoint. In the Cloudflare dashboard, open R2 → charmed-print-quotes → quotes and find the filename from “Print file reference”. Treat incoming files as untrusted. The extension filter does not inspect file contents.

## Activate on charmedcode.ca

1. In Cloudflare, enable R2 and create a private Standard bucket named `charmed-print-quotes`. Leave public access off. Configure a lifecycle rule for the `quotes/` prefix to expire files after your chosen retention period, including abandoned requests. Configure usage alerts and review usage periodically. Paid overages are possible.
2. Create a managed Turnstile widget for charmedcode.ca and www.charmedcode.ca. Keep its secret in Cloudflare. Only its public site key belongs in the website build.
3. With Node 22.19 or newer, run the following from this folder. Sign in to the intended account. Paste the widget secret at the secret prompt only. The Worker rejects production uploads until the secret is configured.

```sh
npm ci
npx wrangler login
npm run deploy
npx wrangler secret put TURNSTILE_SECRET
```

4. In GitHub → Settings → Secrets and variables → Actions → Variables, set `VITE_PRINT_UPLOAD_URL` to the deployed HTTPS Worker URL with `/upload` appended and `VITE_PRINT_SITE_KEY` to the public Turnstile site key. Run the Deploy to GitHub Pages workflow with the updated code on main.
5. Send one authorized test quote from the production site. Confirm the reference matches the object in R2 and that the downloaded file matches the original. To disable attachments, clear the two variables and rebuild.

## Local preview

Run `npm run dev` from this folder for local R2. Set `VITE_PRINT_UPLOAD_URL=http://127.0.0.1:8787/upload` in the site root's .env.development.local and run the site with `npm run dev` from the root. Local attachments stay in the emulator, bypass Turnstile and stop before Formspree. Text-only quotes still use the real endpoint. Browser tests mock all three services.
