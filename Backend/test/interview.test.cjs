const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const jwt = require('jsonwebtoken');

const userId = '000000000000000000000001';
const reportId = '000000000000000000000002';
const otherUserId = '000000000000000000000003';
let generatedInput;
let pdfCalls = 0;
let aiFailure;

// Keep regression tests independent of external API credentials and quota.
const servicePath = require.resolve('../src/services/ai.service');
require.cache[servicePath] = {
    id: servicePath, filename: servicePath, loaded: true,
    exports: {
        async generateInterviewReport(input) {
            if (aiFailure) throw aiFailure;
            generatedInput = input;
            return { title: 'JavaScript Developer', matchScore: 80 };
        },
        async generateResumePdf() {
            pdfCalls++;
            return new Uint8Array(Buffer.from('%PDF-1.4\nTest resume\n%%EOF'));
        }
    }
};

const app = require('../src/app');
const Report = require('../src/models/interviewReport.model');
const Blacklist = require('../src/models/blacklist.model');
const User = require('../src/models/user.model');
const bcrypt = require('bcryptjs');

function samplePdf() {
    const stream = 'BT /F1 12 Tf 40 750 Td (Alex Developer - React Node.js MongoDB experience.) Tj ET';
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objects.forEach((object, index) => {
        offsets.push(Buffer.byteLength(pdf));
        pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const start = Buffer.byteLength(pdf);
    pdf += `xref\n0 6\n0000000000 65535 f \n`;
    pdf += offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
    return Buffer.from(pdf + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
}

test('interview workflow regression checks', async t => {
    process.env.JWT_SECRET = 'isolated-regression-test-secret';
    const token = jwt.sign({ id: userId }, process.env.JWT_SECRET);
    t.mock.method(Blacklist, 'findOne', async () => null);
    t.mock.method(Report, 'create', async data => ({ _id: reportId, ...data }));
    t.mock.method(Report, 'findOne', async filter => {
        if (filter._id !== reportId || filter.user !== userId) return null;
        return { _id: reportId, user: userId, resume: 'Alex Developer', selfDescription: 'Developer', jobDescription: 'JavaScript developer' };
    });
    t.mock.method(Report, 'findOneAndDelete', async filter => filter._id === reportId && filter.user === userId ? { _id: reportId } : null);
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
    const base = `http://127.0.0.1:${server.address().port}`;

    async function request(route, { method = 'GET', form, cookie = token } = {}) {
        return fetch(base + route, {
            method,
            headers: cookie ? { Cookie: `token=${cookie}` } : {},
            body: form,
            signal: AbortSignal.timeout(10000),
        });
    }
    function input({ job = 'JavaScript developer', self = 'React and Node.js developer', file, filename = 'resume.pdf', type = 'application/pdf' } = {}) {
        const form = new FormData();
        form.set('jobDescription', job);
        form.set('selfDescription', self);
        if (file) form.set('resume', new Blob([file], { type }), filename);
        return form;
    }

    await t.test('requires authentication', async () => {
        assert.equal((await request('/api/interview/', { cookie: null })).status, 401);
    });
    await t.test('rejects missing job description', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input({ job: ' ' }) });
        assert.equal(response.status, 400);
        assert.match((await response.json()).message, /job description/i);
    });
    await t.test('rejects missing candidate profile', async () => {
        assert.equal((await request('/api/interview/', { method: 'POST', form: input({ self: ' ' }) })).status, 400);
    });
    await t.test('enforces description limits on the server', async () => {
        assert.equal((await request('/api/interview/', { method: 'POST', form: input({ job: 'a'.repeat(5001) }) })).status, 400);
        assert.equal((await request('/api/interview/', { method: 'POST', form: input({ self: 'a'.repeat(5001) }) })).status, 400);
    });
    await t.test('accepts a JSON self-description request', async () => {
        const response = await fetch(base + '/api/interview/', {
            method: 'POST', headers: { Cookie: `token=${token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ selfDescription: 'React developer', jobDescription: 'Frontend engineer' }),
        });
        assert.equal(response.status, 201);
    });
    await t.test('supports self-description without an uploaded resume', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input() });
        assert.equal(response.status, 201);
        assert.equal(generatedInput.resume, '');
        assert.equal((await response.json()).interviewReport.user, userId);
    });
    await t.test('extracts text from a real PDF upload', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input({ self: '', file: samplePdf() }) });
        assert.equal(response.status, 201);
        assert.match(generatedInput.resume, /Alex Developer/);
    });
    await t.test('rejects corrupted PDF files with a useful error', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input({ file: 'not a PDF' }) });
        assert.equal(response.status, 400);
        assert.match((await response.json()).message, /valid.*PDF/i);
    });
    await t.test('rejects unsupported DOCX uploads', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input({ file: 'docx', filename: 'resume.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }) });
        assert.equal(response.status, 400);
        assert.match((await response.json()).message, /PDF/);
    });
    await t.test('enforces the advertised 3 MB upload limit', async () => {
        const response = await request('/api/interview/', { method: 'POST', form: input({ file: Buffer.alloc(3 * 1024 * 1024 + 1) }) });
        assert.equal(response.status, 413);
        assert.match((await response.json()).message, /3 MB/);
    });
    await t.test('rejects malformed IDs on both report endpoints', async () => {
        assert.equal((await request('/api/interview/report/bad-id')).status, 400);
        assert.equal((await request('/api/interview/resume/pdf/bad-id', { method: 'POST' })).status, 400);
    });
    await t.test('returns 404 for nonexistent reports', async () => {
        assert.equal((await request('/api/interview/report/000000000000000000000004')).status, 404);
    });
    await t.test('prevents another user from reading or exporting the report', async () => {
        const otherToken = jwt.sign({ id: otherUserId }, process.env.JWT_SECRET);
        assert.equal((await request('/api/interview/report/' + reportId, { cookie: otherToken })).status, 404);
        assert.equal((await request('/api/interview/resume/pdf/' + reportId, { method: 'POST', cookie: otherToken })).status, 404);
        assert.equal(pdfCalls, 0, 'must check ownership before calling AI');
    });
    await t.test('sends the owner a binary PDF attachment', async () => {
        const response = await request('/api/interview/resume/pdf/' + reportId, { method: 'POST' });
        assert.equal(response.status, 200);
        assert.match(response.headers.get('content-type'), /application\/pdf/);
        assert.match(response.headers.get('content-disposition'), /attachment/);
        assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
    });
    await t.test('deletion requires ownership and a valid report ID', async () => {
        const otherToken = jwt.sign({ id: otherUserId }, process.env.JWT_SECRET);
        assert.equal((await request('/api/interview/report/bad', { method: 'DELETE' })).status, 400);
        assert.equal((await request('/api/interview/report/' + reportId, { method: 'DELETE', cookie: otherToken })).status, 404);
        assert.equal((await request('/api/interview/report/' + reportId, { method: 'DELETE' })).status, 200);
    });
    await t.test('handles malformed auth payloads without querying the database', async () => {
        const post = (path, body) => fetch(base + '/api/auth/' + path, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
        assert.equal((await post('login', {})).status, 400);
        assert.equal((await post('login', { email: { $ne: null }, password: 'password' })).status, 400);
        assert.equal((await post('register', { username: 'valid', email: 'invalid', password: 'password123' })).status, 400);
        assert.equal((await post('register', { username: 'valid', email: 'test@example.invalid', password: 'short' })).status, 400);
        assert.equal((await post('register', { username: {}, email: 'test@example.invalid', password: 'password123' })).status, 400);
    });
    await t.test('normalizes registration email and sets an HTTP-only session cookie', async st => {
        let saved;
        st.mock.method(User, 'findOne', async () => null);
        st.mock.method(User, 'create', async data => { saved = data; return { _id: userId, ...data }; });
        const response = await fetch(base + '/api/auth/register', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: ' Test User ', email: ' TEST@EXAMPLE.INVALID ', password: 'password123' }),
        });
        assert.equal(response.status, 201);
        assert.equal(saved.email, 'test@example.invalid');
        assert.equal(saved.username, 'Test User');
        assert.notEqual(saved.password, 'password123');
        assert.equal(await bcrypt.compare('password123', saved.password), true);
        assert.match(response.headers.get('set-cookie'), /HttpOnly/);
        assert.match(response.headers.get('set-cookie'), /SameSite=Lax/);
        assert.equal((await response.json()).user.password, undefined);
    });
    await t.test('returns 401 for a missing account rather than crashing', async st => {
        st.mock.method(User, 'findById', async () => null);
        assert.equal((await request('/api/auth/get-me')).status, 401);
    });
    await t.test('returns JSON for malformed JSON and unknown API routes', async () => {
        const response = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
        assert.equal(response.status, 400);
        assert.match((await response.json()).message, /valid JSON/);
        assert.equal((await request('/api/missing')).status, 404);
    });
    await t.test('returns a readable JSON error when AI quota is exhausted', async () => {
        aiFailure = Object.assign(new Error('upstream quota error'), { status: 429 });
        try {
            const response = await request('/api/interview/', { method: 'POST', form: input() });
            assert.equal(response.status, 503);
            assert.match((await response.json()).message, /quota/i);
        } finally { aiFailure = undefined; }
    });
    await t.test('returns a recoverable error when Google AI is temporarily unavailable', async () => {
        aiFailure = Object.assign(new Error('model overloaded'), { status: 503 });
        try {
            const response = await request('/api/interview/', { method: 'POST', form: input() });
            assert.equal(response.status, 503);
            assert.match((await response.json()).message, /temporarily unavailable/i);
        } finally { aiFailure = undefined; }
    });
    await t.test('allows signing in immediately after logout within the same second', async st => {
        const fixedTime = Date.now();
        st.mock.method(Date, 'now', () => fixedTime);
        const user = { _id: userId, username: 'test', email: 'test@example.invalid', password: bcrypt.hashSync('test-password', 4) };
        const blockedTokens = new Set();
        st.mock.method(User, 'findOne', async () => user);
        st.mock.method(User, 'findById', async () => user);
        st.mock.method(Blacklist, 'findOne', async ({ token }) => blockedTokens.has(token) ? { token } : null);
        st.mock.method(Blacklist, 'create', async ({ token }) => blockedTokens.add(token));
        const signIn = () => fetch(base + '/api/auth/login', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email, password: 'test-password' }),
        });
        const firstLogin = await signIn();
        const firstToken = firstLogin.headers.get('set-cookie').split(';')[0].slice('token='.length);
        assert.equal((await request('/api/auth/logout', { cookie: firstToken })).status, 200);
        assert.equal((await request('/api/auth/get-me', { cookie: firstToken })).status, 401);
        const secondLogin = await signIn();
        const secondToken = secondLogin.headers.get('set-cookie').split(';')[0].slice('token='.length);
        assert.equal((await request('/api/auth/get-me', { cookie: secondToken })).status, 200);
    });
});
