# Brocamp campaign landing page

Use Node.js 22 or newer. Run `npm ci`, then set `SALESMAX_LEADS_URL` in a local `.env` file or in the hosting environment. See [.env.example](.env.example) for the variable names. Run `npm start` and open <http://localhost:8080>.

Production needs a Node service for `POST /api/leads` on the same origin as the campaign page. Set `HOST` to the listening address required by the host and use its assigned `PORT`. The app serves the existing page and video URLs, and serves only allowlisted assets. Configure the SalesMax URL as a server secret.

The server sends SalesMax one lead per request in `{ "update": true, "data": [...] }`. Both forms use `brocamp leads malayalam` as `enquiry_source` and `join.brototype.com` as `enquiry_source_2`. The `ref` query parameter supplies `enquiry_source_3`. The server includes it and `utm_source`, `utm_medium`, `utm_campaign`, and `fbclid` only when the respective query parameters have values.

Run `npm test` before release to check the form contract, upstream failure handling, and serving of video assets. The tests use a mock CRM.

For production, set `NODE_ENV=production`, supply `SALESMAX_LEADS_URL` as a secret, and serve the app over HTTPS at `join.brototype.com`. Keep the existing campaign URL and query parameters through any proxy. On the deployed site, check that a designated test enquiry reaches SalesMax and that Meta receives a single `Lead` event after acceptance.
