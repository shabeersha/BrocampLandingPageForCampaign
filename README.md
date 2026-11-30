# Brocamp campaign landing page

## Cloudflare Pages

The production domain `join.brototype.com` uses the `brocamplandingpageforcampaign` Pages project. Keep that project and custom domain. Cloudflare serves HTML, images, scripts, and videos as static assets and runs `POST /api/leads` in the Pages Worker.

- For a Git-connected project, set the build command to `npm run build` and the build output directory to `dist`.
- For a Direct Upload project, run `npm run build` locally and upload the contents of `dist` using the existing project's deployment workflow. The output includes `_worker.js` and `_routes.json`.
- In Pages **Settings → Variables and Secrets**, create an encrypted secret named `SALESMAX_LEADS_URL` with the SalesMax intake URL before deploying.

## Local development

Use Node.js 22 or newer. Run `npm ci`, then set `SALESMAX_LEADS_URL` in a local `.env` file. See [.env.example](.env.example). Run `npm start` and open <http://localhost:8080>. The local server and the Pages Worker share the same lead validation and SalesMax request code.

The server sends SalesMax one lead per request in `{ "update": true, "data": [...] }`. Both forms use `brocamp leads malayalam` as `enquiry_source` and `join.brototype.com` as `enquiry_source_2`. The `ref` query parameter supplies `enquiry_source_3`. The server includes it and `utm_source`, `utm_medium`, `utm_campaign`, and `fbclid` only when the respective query parameters have values.

Run `npm test` before release to check the form contract, upstream failure handling, and serving of video assets. The tests use a mock CRM.

On the deployed site, check that a designated test enquiry reaches SalesMax and that Meta receives a single `Lead` event after acceptance.
