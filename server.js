const express = require('express');

const assets = require('./site-assets.cjs');
const leadWorker = import('./pages-worker.mjs');

function createApp({
    salesmaxUrl = process.env.SALESMAX_LEADS_URL,
    deliver = fetch
} = {}) {
    const app = express();
    app.disable('x-powered-by');

    app.get(/^\/(.*)$/, (req, res, next) => {
        const asset = req.params[0] || 'index.html';
        if (assets.has(asset)) {
            return res.sendFile(asset, { root: __dirname });
        }
        next();
    });

    app.post('/api/leads', express.json({ limit: '8kb' }), express.urlencoded({ limit: '8kb', extended: false }), async (req, res, next) => {
        try {
            const { submitLead } = await leadWorker;
            const response = await submitLead(req.body, { salesmaxUrl, deliver });
            res.set('Cache-Control', 'no-store').status(response.status).json(await response.json());
        } catch (error) {
            next(error);
        }
    });

    app.use((error, req, res, next) => {
        if (req.path !== '/api/leads') return next(error);
        const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
        res.set('Cache-Control', 'no-store').status(status).json({ ok: false, message: 'The enquiry could not be read.' });
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT || 8080);
    const host = process.env.HOST || '127.0.0.1';
    createApp().listen(port, host, () => console.log(`Brocamp is running on http://${host}:${port}`));
}

module.exports = { createApp };
