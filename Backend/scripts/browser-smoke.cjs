// Exercises the actual database, auth, UI, and Chromium PDF renderer with deterministic AI responses.
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const reportData = {
    title: 'Frontend Engineer', matchScore: 74,
    technicalQuestions: [{ question: 'How do you make a React form accessible?', intention: 'Evaluate accessibility knowledge.', answer: 'Use labels, keyboard controls, and clear errors.' }],
    behavioralQuestions: [{ question: 'Describe collaborating with a designer.', intention: 'Evaluate teamwork.', answer: 'Use a real situation, task, action, and result.' }],
    skillGaps: [{ skill: 'Automated testing', severity: 'medium' }],
    preparationPlan: [{ day: 1, focus: 'Accessible React', tasks: ['Practice keyboard navigation.'] }],
};
let upstreamFailure = false;
const langchainPath = require.resolve('@langchain/google');
require.cache[langchainPath] = { id: langchainPath, filename: langchainPath, loaded: true, exports: {
    ChatGoogle: class {
        constructor() {
            this.withStructuredOutput = schema => ({ invoke: async () => {
                if (upstreamFailure) throw Object.assign(new Error('Simulated quota exhaustion'), { status: 429 });
                await new Promise(resolve => setTimeout(resolve, 150));
                const fields = schema.shape
                if (fields.skills) return { name: 'Alex Developer', contact: '', education: '', experience: 'React developer', projects: 'Built a form', achievements: '', goals: '', location: '', skills: ['React'] }
                if (fields.quote) return { claim: 'Tested a React form.', quote: 'Tested a React form.' }
                if (fields.changes) return { text: 'Alex Developer\nTested a React form.', changes: 'Added a form testing example.' }
                return fields.html
                    ? { html: '<html><body><h1>Alex Developer</h1><p>Frontend Engineer</p><p>React, JavaScript, accessible HTML and CSS.</p></body></html>' }
                    : reportData;
            } });
        }
    },
} };
process.env.SERVE_FRONTEND = 'true';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_GENAI_API_KEY = 'deterministic-browser-test-key';
const mongoose = require('mongoose');
const puppeteer = require('puppeteer');
const User = require('../src/models/user.model');
const Report = require('../src/models/interviewReport.model');
const Blacklist = require('../src/models/blacklist.model');
const { PDFParse } = require('pdf-parse');

async function main() {
    if (!fs.existsSync(path.join(__dirname, '../../Frontend/dist/index.html'))) throw new Error('Build the frontend before running this check.');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
    const server = require('../src/app').listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const email = `smoke-${randomUUID()}@example.invalid`;
    const password = randomUUID();
    let browser;
    const sessionTokens = [];
    try {
    browser = await puppeteer.launch();
    const page = await browser.newPage();
    const browserErrors = [];
    page.on('pageerror', error => browserErrors.push(error.message));
    page.on('response', response => {
        const value = response.headers()['set-cookie'];
        const match = value?.match(/token=([^;]+)/);
        if (match) sessionTokens.push(match[1]);
    });
    const clickText = text => page.evaluate(value => {
        const element = [...document.querySelectorAll('button, a')].find(element => element.textContent.trim() === value);
        if (!element) throw new Error(`Missing control: ${value}`);
        element.click();
    }, text);
    async function noOverflow() {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'Mobile layout must fit the viewport');
    }
        await page.setViewport({ width: 390, height: 844 });
        await page.goto(base + '/register');
        await page.waitForSelector('#username');
        await page.type('#username', `Smoke ${randomUUID().slice(0, 8)}`);
        await page.type('#email', email);
        await page.type('#password', password);
        await noOverflow();
        await page.click('form button');
        await page.waitForFunction(() => document.body.textContent.includes('Choose how to start'));
        assert.ok(await page.$('a[href="/career/profile"]'), 'New accounts can open profile setup');
        assert.match(await page.$eval('main.career', element => element.textContent), /Import and review a resume/);
        assert.match(await page.$eval('main.career', element => element.textContent), /Fill in my profile manually/);
        await clickText('Fill in my profile manually');
        await page.waitForFunction(() => document.body.textContent.includes('Master profile'));
        await clickText('Save reviewed profile');
        await page.waitForFunction(() => document.body.textContent.includes('Reviewed profile saved.'));
        await clickText('Interview plans');
        await page.waitForSelector('#jobDescription');
        assert.ok((await page.cookies()).find(cookie => cookie.name === 'token' && cookie.httpOnly));
        console.log('PASS registration, new-profile onboarding choices, interview planner route, protected navigation, mobile auth layout');

        await clickText('Generate My Interview Strategy');
        await page.waitForSelector('[role=alert]');
        assert.match(await page.$eval('[role=alert]', element => element.textContent), /job description/i);
        await page.type('#jobDescription', 'Frontend Engineer: React, JavaScript, accessible HTML and CSS.');
        await page.type('#selfDescription', 'Alex, a frontend developer with three years of React experience.');
        upstreamFailure = true;
        await clickText('Generate My Interview Strategy');
        await page.waitForFunction(() => document.querySelector('[role=alert]')?.textContent.includes('quota'));
        assert.match(await page.$eval('#selfDescription', element => element.value), /Alex/);
        assert.ok(await page.$('#jobDescription'));
        upstreamFailure = false;
        await clickText('Generate My Interview Strategy');
        await page.waitForSelector('.q-card');
        await page.click('.q-card__header');
        assert.equal(await page.$eval('.q-card__header', element => element.getAttribute('aria-expanded')), 'true');
        await page.waitForSelector('.q-card__body');
        await clickText('Behavioral Questions');
        assert.match(await page.$eval('.q-card__question', element => element.textContent), /designer/);
        await clickText('Road Map');
        await page.waitForSelector('.roadmap-day');
        await noOverflow();
        console.log('PASS input validation, recoverable AI failure, generation, questions, roadmap, mobile report');

        const pdfResponse = page.waitForResponse(response => response.url().includes('/resume/pdf/') && response.request().method() === 'POST');
        await clickText('Download Resume');
        assert.ok(await page.$('.roadmap-day'), 'Report remains visible while PDF generates');
        const pdf = await pdfResponse;
        assert.equal(pdf.status(), 200);
        const buffer = await pdf.buffer();
        assert.equal(buffer.subarray(0, 5).toString(), '%PDF-');
        const parser = new PDFParse({ data: Uint8Array.from(buffer) });
        try { assert.match((await parser.getText()).text, /Alex Developer/); } finally { await parser.destroy(); }
        console.log('PASS tailored resume PDF download and actual Chromium rendering');

        const reportUrl = page.url();
        await clickText('Automated testing · medium');
        await page.waitForFunction(() => document.body.textContent.includes('Project ideas'));
        console.log('PASS gap opens a project');
        await page.select('section select', 'Practiced');
        await page.waitForFunction(() => document.body.textContent.includes('Attach a work sample'));
        console.log('PASS learning stage saved');
        await clickText('Add skill or submit evidence');
        await page.waitForSelector('input[type=file]');
        const upload = new FormData();
        upload.append('resume', new Blob([buffer], { type: 'application/pdf' }), 'Original.pdf');
        const headers = { Cookie: (await page.cookies()).map(c => c.name + '=' + c.value).join('; ') };
        const originalResponse = await fetch(base + '/api/career/versions/original', { method: 'POST', headers, body: upload });
        assert.equal(originalResponse.status, 201);
        const original = (await originalResponse.json()).id;
        const originalPdf = await fetch(base + '/api/career/versions/' + original + '/pdf', { headers });
        assert.deepEqual(Buffer.from(await originalPdf.arrayBuffer()), buffer);
        console.log('PASS original PDF round trip');
        const otherCookie = require('jsonwebtoken').sign({ id: new mongoose.Types.ObjectId().toString() }, process.env.JWT_SECRET);
        assert.equal((await fetch(base + '/api/career/versions/' + original + '/pdf', { headers: { Cookie: 'token=' + otherCookie } })).status, 404);
        await clickText('Resumes');
        await page.waitForFunction(() => document.body.textContent.includes('Original.pdf'));
        await clickText('Import profile');
        await page.waitForFunction(() => document.body.textContent.includes('Import PDF into review draft'));
        await clickText('Import PDF into review draft');
        await page.waitForFunction(() => document.body.textContent.includes('Review imported profile'));
        await clickText('Save reviewed profile');
        await page.waitForFunction(() => document.body.textContent.includes('Reviewed profile saved.'));
        const review = await fetch(base + '/api/career/evidence/review', {
            method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ name:'Testing', excerpt:'Tested a React form.', url:'' }),
        });
        assert.equal((await review.json()).claim, 'Tested a React form.');
        await page.goto(base + '/');
        await page.waitForSelector('#targetRole');
        await page.type('#targetRole', 'Frontend Engineer');
        await page.type('#targetDescription', 'Required: React, JavaScript, TypeScript.');
        await clickText('Show match and skill gaps');
        await page.waitForFunction(() => document.body.textContent.includes('Skill gaps and ways to build evidence'));
        await page.waitForFunction(() => document.body.textContent.includes('TypeScript'));
        assert.match(await page.$eval('main.career', element => element.textContent), /Easy:|A small TypeScript exercise/);
        assert.match(await page.$eval('main.career', element => element.textContent), /TypeScript Handbook/);
        const analysis = await fetch(base + '/api/career/analyze', {
            method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'Frontend Engineer', company: '', description: 'Required: Kubernetes.', original }),
        });
        assert.equal(analysis.status, 200);
        assert.match(JSON.stringify(await analysis.json()), /Not demonstrated in your profile or source resume/);
        await page.click('details.career-panel > summary');
        await clickText('I built this / add my own example');
        await page.type('#projectEvidence', 'Converted a real component to TypeScript and verified the API response types.');
        await clickText('Add skill and evidence to profile');
        await page.waitForFunction(() => !document.body.textContent.includes('Not demonstrated in your profile or source resume'));
        await clickText('Draft from supported profile facts');
        await page.waitForFunction(() => document.body.textContent.includes('Updated draft score'));
        assert.match(await page.$eval('main.career', element => element.textContent), /Uploaded resume score/);
        await clickText('Save this version');
        await page.waitForFunction(() => document.body.textContent.includes('Resume version saved'));
        await clickText('Download PDF');
        await page.waitForFunction(() => document.body.textContent.includes('Open resume library'));
        const blockedDraft = await fetch(base + '/api/career/score-preview', {
            method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ parent: original, description: 'Required: Kubernetes.', text: 'Kubernetes engineer' }),
        });
        assert.equal(blockedDraft.status, 422, 'Unsupported skills must be rejected server-side');
        await page.goto(base + '/career/resumes');
        await page.waitForFunction(() => document.body.textContent.includes('Original.pdf'));
        await clickText('Resumes');
        await page.waitForFunction(() => document.body.textContent.includes('Original.pdf'));
        await clickText('Draft from approved profile');
        await page.waitForFunction(() => document.body.textContent.includes('Review resume text'));
        await clickText('Save this version');
        await page.waitForFunction(() => document.querySelector('.changed'));
        await clickText('Jobs');
        await page.click('details summary');
        await page.type('form [name=url]', 'https://example.org/frontend');
        await page.type('form [name=title]', 'Frontend Engineer');
        await page.type('form textarea[name=description]', 'Required: React. Preferred: TypeScript.');
        await clickText('Save posting');
        await page.waitForFunction(() => document.body.textContent.includes('100% estimated alignment'));
        await clickText('Mark applied');
        await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent === 'Applied'));
        await noOverflow();
        console.log('PASS learning progress, profile review, exact original download, ownership, saved version comparison, evidence and job matching');

        await page.goto(reportUrl);
        await page.reload();
        await page.waitForSelector('.q-card');
        await clickText('Interview plans');
        await page.waitForSelector('.report-link');
        await page.type('[aria-label="Search saved plans"]', 'no-such-role');
        await page.waitForFunction(() => document.querySelectorAll('.report-link').length === 0);
        await page.$eval('[aria-label="Search saved plans"]', element => { const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; setter.call(element, ''); element.dispatchEvent(new Event('input', { bubbles: true })); });
        await page.waitForSelector('.report-link');
        await noOverflow();
        await page.setViewport({ width: 1440, height: 1000 });
        await noOverflow();
        await clickText('Sign out');
        await page.waitForSelector('#email');
        await page.goto(reportUrl);
        await page.waitForSelector('#email');
        await page.type('#email', email);
        await page.type('#password', password);
        await page.click('form button');
        await page.waitForSelector('.q-card');
        console.log('PASS persistence, search, logout, login, and returning to the requested report');

        await clickText('Interview plans');
        await page.waitForSelector('.report-link');
        await clickText('Delete');
        await clickText('Delete plan');
        await page.waitForFunction(() => document.querySelectorAll('.report-link').length === 0);
        await page.goto(base + '/help');
        await page.waitForSelector('#privacy');
        await page.goto(base + '/missing-page');
        await page.waitForFunction(() => document.body.textContent.includes('Page not found'));
        assert.deepEqual(browserErrors, []);
        console.log('PASS report deletion, help, missing page, and no browser runtime errors');
    } catch (error) {
        console.error(error.stack);
        if (browser) {
            const pages = await browser.pages();
            const current = pages.at(-1);
            console.error('Browser check stopped on', new URL(current.url()).pathname, await current.$$eval('[role=alert]', nodes => nodes.map(node => node.textContent)));
        }
        throw error;
    } finally {
        if (browser) await browser.close();
        await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
        const user = await User.findOne({ email });
        if (user) {
            const { Profile, Version, Learning, SavedJob } = require('../src/career/data');
            for (const Model of [Profile, Version, Learning, SavedJob]) await Model.deleteMany({ user: user._id });
            await Report.deleteMany({ user: user._id });
            await User.deleteOne({ _id: user._id, email });
        }
        if (sessionTokens.length) await Blacklist.deleteMany({ token: { $in: sessionTokens } });
        await mongoose.disconnect();
    }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
