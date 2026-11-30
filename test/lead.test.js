const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const { createApp } = require('../server');

test('campaign form validation and SalesMax delivery', async () => {
    const deliveries = [];
    let upstreamStatus = 204;
    const server = createApp({
        salesmaxUrl: 'https://example.invalid',
        deliver: async (_url, request) => {
            deliveries.push(JSON.parse(request.body));
            return new Response(null, { status: upstreamStatus });
        }
    }).listen(0, '127.0.0.1');
    await once(server, 'listening');

    const base = `http://127.0.0.1:${server.address().port}`;
    const form = {
        name: 'Mock Learner',
        phone: '+919000000001',
        country_code: '91',
        employment_status: 'Fresher',
        language: 'malayalam'
    };
    const submit = fields => fetch(`${base}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields)
    });

    try {
        assert.equal((await submit(form)).status, 422);
        assert.equal(deliveries.length, 0);
        const accepted = await submit({
            ...form,
            privacy_agreement: 'yes',
            tracking: { ref: 'ad-1', utm_source: 'ig', utm_medium: 'paid_social', fbclid: 'mock-click' }
        });
        assert.equal(accepted.status, 201);
        assert.equal((await accepted.json()).ok, true);
        assert.deepEqual(deliveries[0], {
            update: true,
            data: [{
                name: 'Mock Learner',
                phone: '+919000000001',
                country_code: '91',
                employment_status: 'Graduate',
                language: 'malayalam',
                enquiry_source: 'brocamp leads malayalam',
                enquiry_source_2: 'join.brototype.com',
                enquiry_source_3: 'ad-1',
                utm_source: 'ig',
                utm_medium: 'paid_social',
                fbclid: 'mock-click'
            }]
        });

        upstreamStatus = 503;
        const rejected = await submit({ ...form, language: 'tamil', privacy_agreement: 'yes' });
        assert.equal(rejected.status, 502);
        assert.equal((await rejected.json()).ok, false);
        assert.equal(deliveries[1].data[0].language, 'tamil');
        assert.equal(Object.hasOwn(deliveries[1].data[0], 'enquiry_source_3'), false);

        assert.equal((await fetch(`${base}/.env`)).status, 404);
        assert.equal((await fetch(`${base}/images/Brocamp%20overview.webp`)).status, 200);
        assert.equal((await fetch(`${base}/images/Video1.webp`)).status, 200);
        const video = await fetch(`${base}/Videos/Video1.mp4`, { headers: { Range: 'bytes=0-15' } });
        assert.equal(video.status, 206);
        assert.equal((await video.arrayBuffer()).byteLength, 16);
    } finally {
        server.close();
    }
});

test('Cloudflare Pages routes assets and validates enquiry requests', async () => {
    const { default: worker } = await import('../pages-worker.mjs');
    const env = { ASSETS: { fetch: request => new Response(new URL(request.url).pathname) } };
    const base = 'https://join.brototype.test';
    const request = (body, contentType = 'application/json') => new Request(`${base}/api/leads`, {
        method: 'POST', headers: { 'Content-Type': contentType }, body
    });

    const homepage = await worker.fetch(new Request(base), env);
    assert.equal(await homepage.text(), '/');

    const wrongMethod = await worker.fetch(new Request(`${base}/api/leads`), env);
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.headers.get('Allow'), 'POST');
    assert.equal((await worker.fetch(request('{'), env)).status, 400);
    assert.equal((await worker.fetch(request('plain text', 'text/plain'), env)).status, 415);
    assert.equal((await worker.fetch(request('x'.repeat(8193)), env)).status, 413);

    const form = new URLSearchParams({
        name: 'Mock Learner',
        phone: '+919000000001',
        employment_status: 'Fresher',
        language: 'malayalam',
        privacy_agreement: 'yes'
    });
    const noSecret = await worker.fetch(request(form.toString(), 'application/x-www-form-urlencoded'), env);
    assert.equal(noSecret.status, 503);
    assert.equal(noSecret.headers.get('Cache-Control'), 'no-store');
});
