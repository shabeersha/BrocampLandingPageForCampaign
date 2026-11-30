# Brocamp campaign landing page

Use Node.js 22 or newer. Run `npm ci`, then set `SALESMAX_LEADS_URL` in a local `.env` file or in the hosting environment. See [.env.example](.env.example) for the variable names. Run `npm start` and open <http://localhost:8080>.

Production needs a Node service for `POST /api/leads` on the same origin as the campaign page. Set `HOST` to the listening address required by the host and use its assigned `PORT`. The app serves the existing page and video URLs, and serves only allowlisted assets. Configure the SalesMax URL as a server secret.

The forms carry campaign parameters and the referring hostname to the CRM. The server derives the source from these signals, and `SALESMAX_ENQUIRY_SOURCE` can override the primary CRM source when the integration requires a fixed routing value.
