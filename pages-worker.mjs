const employment = new Map([
    ['Student', 'Student'],
    ['Fresher', 'Graduate'],
    ['Employed', 'Working Professional']
]);
const languages = new Set(['malayalam', 'tamil']);

function readText(value, limit) {
    return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function json(status, body, headers) {
    return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

export async function submitLead(fields, { salesmaxUrl, deliver = fetch } = {}) {
    fields = fields || {};
    const fullName = readText(fields.name, 160);
    const firstName = readText(fields.first_name, 80);
    const lastName = readText(fields.last_name, 80);
    const email = readText(fields.email, 254);
    const hasValidLegacyDetails = firstName && lastName && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const countryCode = readText(fields.country_code, 4) || '91';
    const phoneInput = readText(fields.phone, 32).replace(/[\s().-]/g, '');
    const phone = phoneInput.startsWith('+') ? phoneInput : `+${countryCode}${phoneInput}`;
    const employmentStatus = employment.get(fields.employment_status);
    const language = fields.language;

    if (fields.company_website || (!fullName && !hasValidLegacyDetails) ||
        !/^[1-9]\d{0,2}$/.test(countryCode) || !/^\+[1-9]\d{7,14}$/.test(phone) ||
        !phone.startsWith(`+${countryCode}`) || (countryCode === '91' && !/^\+91\d{10}$/.test(phone)) ||
        !employmentStatus || !languages.has(language)) {
        return json(422, { ok: false, message: 'Check your contact details and try again.' });
    }

    if (fullName && fields.privacy_agreement !== 'yes') {
        return json(422, { ok: false, message: 'Please agree to the Terms and Conditions and acknowledge the Privacy Policy.' });
    }

    if (!salesmaxUrl) {
        return json(503, { ok: false, message: 'Enquiries are temporarily unavailable.' });
    }

    const lead = {
        name: fullName || `${firstName} ${lastName}`,
        phone,
        country_code: countryCode,
        employment_status: employmentStatus,
        language,
        enquiry_source: 'brocamp leads malayalam',
        enquiry_source_2: 'join.brototype.com'
    };
    if (!fullName) lead.email = email;

    const ref = readText(fields.tracking?.ref, 255);
    if (ref) lead.enquiry_source_3 = ref;

    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'fbclid']) {
        const value = readText(fields.tracking?.[key], 255);
        if (value) lead[key] = value;
    }

    try {
        const response = await deliver(salesmaxUrl, {
            method: 'POST',
            redirect: 'manual',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ update: true, data: [lead] }),
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            console.error('SalesMax rejected lead submission with status', response.status);
            return json(502, { ok: false, message: 'Enquiries are temporarily unavailable.' });
        }

        const result = response.headers.get('content-type')?.includes('application/json') ? await response.json() : null;
        if (result?.success === false || result?.ok === false || result?.error ||
            /^(error|failed|failure)$/i.test(result?.status)) {
            console.error('SalesMax reported an unsuccessful lead submission');
            return json(502, { ok: false, message: 'Enquiries are temporarily unavailable.' });
        }

        return json(201, { ok: true, message: 'Thank you. Our career team will contact you shortly.' });
    } catch {
        console.error('SalesMax lead submission failed');
        return json(502, { ok: false, message: 'Enquiries are temporarily unavailable.' });
    }
}

async function handleLeadRequest(request, salesmaxUrl) {
    if (request.method !== 'POST') {
        return json(405, { ok: false, message: 'Use POST to submit an enquiry.' }, { Allow: 'POST' });
    }

    const contentType = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json' && contentType !== 'application/x-www-form-urlencoded') {
        return json(415, { ok: false, message: 'The enquiry format is unsupported.' });
    }

    const bytes = new Uint8Array(8192);
    const reader = request.body?.getReader();
    let length = 0;
    let fields;

    try {
        if (!reader) throw new Error('Empty request body');
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (length + value.byteLength > bytes.byteLength) {
                await reader.cancel();
                return json(413, { ok: false, message: 'The enquiry is too large.' });
            }
            bytes.set(value, length);
            length += value.byteLength;
        }

        const body = new TextDecoder().decode(bytes.subarray(0, length));
        fields = contentType === 'application/json' ? JSON.parse(body) : Object.fromEntries(new URLSearchParams(body));
    } catch {
        return json(400, { ok: false, message: 'The enquiry could not be read.' });
    } finally {
        reader?.releaseLock();
    }

    return submitLead(fields, { salesmaxUrl });
}

export default {
    fetch(request, env) {
        const { pathname } = new URL(request.url);
        if (pathname === '/api/leads' || pathname === '/api/leads/') {
            return handleLeadRequest(request, env.SALESMAX_LEADS_URL);
        }
        return env.ASSETS.fetch(request);
    }
};
