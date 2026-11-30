const express = require('express');

const employment = new Map([
    ['Student', 'Student'],
    ['Fresher', 'Graduate'],
    ['Employed', 'Working Professional']
]);
const languages = new Set(['malayalam', 'tamil']);

function readText(value, limit) {
    return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function getTracking(fields) {
    return Object.fromEntries(Object.entries(fields || {})
        .filter(([key, value]) =>
            typeof value === 'string' &&
            (/^utm_[a-z0-9_]{1,48}$/.test(key) || ['ref', 'referrer_host', 'fbclid', 'gclid'].includes(key)))
        .map(([key, value]) => [key, readText(value, 255)])
        .filter(([, value]) => value));
}

function getLeadSource(tracking) {
    const source = (tracking.utm_source || '').toLowerCase();
    const medium = (tracking.utm_medium || '').toLowerCase().replace(/[- ]/g, '_');
    const referrer = tracking.referrer_host || '';
    const meta = /^(facebook|instagram|meta|fb|ig|msg|an)$/.test(source) ||
        /(^|\.)(facebook|instagram)\.com$/.test(referrer);
    const paid = /^paid(?:_|$)|^(cpc|cpm|ppc|sem)$/.test(medium);

    if (paid || tracking.gclid) return (meta || (paid && tracking.fbclid)) ? 'meta-paid' : 'paid';
    if (medium === 'organic' || /(^|\.)(google\.(com|co\.in|co\.uk)|bing\.com|search\.yahoo\.com|duckduckgo\.com)$/.test(referrer)) {
        return 'organic-search';
    }
    if (meta || medium === 'social') return 'social';
    return source || referrer ? 'referral' : 'direct';
}

function createApp({
    salesmaxUrl = process.env.SALESMAX_LEADS_URL,
    enquirySource = process.env.SALESMAX_ENQUIRY_SOURCE,
    deliver = fetch
} = {}) {
    const app = express();
    app.disable('x-powered-by');

    const assets = new Set(['index.html', 'styles.css', 'script.js', 'logo.webp', 'No.1 Award.webp', 'Hub image.webp']);
    app.get(/^\/(.*)$/, (req, res, next) => {
        const asset = req.params[0] || 'index.html';
        if (assets.has(asset) || /^Videos\/Video(?:[1-9]|10)\.mp4$/.test(asset)) {
            return res.sendFile(asset, { root: __dirname });
        }
        next();
    });

    app.post('/api/leads', express.json({ limit: '8kb' }), express.urlencoded({ limit: '8kb', extended: false }), async (req, res) => {
        res.set('Cache-Control', 'no-store');
        const fields = req.body || {};
        const firstName = readText(fields.first_name, 80);
        const lastName = readText(fields.last_name, 80);
        const email = readText(fields.email, 254);
        const countryCode = readText(fields.country_code, 4) || '91';
        const phoneInput = readText(fields.phone, 32).replace(/[\s().-]/g, '');
        const phone = phoneInput.startsWith('+') ? phoneInput : `+${countryCode}${phoneInput}`;
        const employmentStatus = employment.get(fields.employment_status);
        const language = fields.language;

        if (fields.company_website || !firstName || !lastName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            !/^[1-9]\d{0,2}$/.test(countryCode) || !/^\+[1-9]\d{7,14}$/.test(phone) ||
            !phone.startsWith(`+${countryCode}`) || (countryCode === '91' && !/^\+91\d{10}$/.test(phone)) ||
            !employmentStatus || !languages.has(language)) {
            return res.status(422).json({ ok: false, message: 'Check your contact details and try again.' });
        }

        if (!salesmaxUrl) {
            return res.status(503).json({ ok: false, message: 'Enquiries are temporarily unavailable.' });
        }

        const tracking = getTracking(fields.tracking);
        const source = getLeadSource(tracking);
        const payload = {
            name: `${firstName} ${lastName}`,
            email,
            phone,
            country_code: countryCode,
            employment_status: employmentStatus,
            language,
            enquiry_source: enquirySource || source,
            enquiry_source_2: tracking.utm_source || tracking.referrer_host || source,
            enquiry_source_3: 'brocamp-direct-lead',
            ...tracking
        };

        try {
            const response = await deliver(salesmaxUrl, {
                method: 'POST',
                redirect: 'error',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: AbortSignal.timeout(10000)
            });

            if (!response.ok) {
                console.error('SalesMax rejected lead submission with status', response.status);
                return res.status(502).json({ ok: false, message: 'Enquiries are temporarily unavailable.' });
            }

            const result = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
            if (result?.success === false || result?.ok === false || result?.error ||
                /^(error|failed|failure)$/i.test(result?.status)) {
                console.error('SalesMax reported an unsuccessful lead submission');
                return res.status(502).json({ ok: false, message: 'Enquiries are temporarily unavailable.' });
            }

            return res.status(201).json({ ok: true, message: 'Thank you. Our career team will contact you shortly.' });
        } catch {
            console.error('SalesMax lead submission failed');
            return res.status(502).json({ ok: false, message: 'Enquiries are temporarily unavailable.' });
        }
    });

    app.use((error, req, res, next) => {
        if (req.path !== '/api/leads') return next(error);
        const status = error.status === 413 ? 413 : 400;
        res.status(status).json({ ok: false, message: 'The enquiry could not be read.' });
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT || 8080);
    const host = process.env.HOST || '127.0.0.1';
    createApp().listen(port, host, () => console.log(`Brocamp is running on http://${host}:${port}`));
}

module.exports = { createApp };
