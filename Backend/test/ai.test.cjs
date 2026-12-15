const { test } = require('node:test');
const assert = require('node:assert/strict');

let response;
let request;
let constructorOptions;
let javascriptEnabled;
let requestBlocked = false;
let closed = false;
const langchainPath = require.resolve('@langchain/google');
require.cache[langchainPath] = { id: langchainPath, filename: langchainPath, loaded: true, exports: {
    ChatGoogle: class {
        constructor(options) {
            constructorOptions = options;
            this.withStructuredOutput = schema => ({
                invoke: async (messages, config) => {
                    request = { schema, messages, config };
                    return response;
                },
            });
        }
    }
} };
const puppeteerPath = require.resolve('puppeteer');
require.cache[puppeteerPath] = { id: puppeteerPath, filename: puppeteerPath, loaded: true, exports: {
    launch: async () => ({
        newPage: async () => ({
            setJavaScriptEnabled: async enabled => { javascriptEnabled = enabled; },
            setRequestInterception: async () => {},
            on: (event, handler) => { if (event === 'request') handler({ abort: () => { requestBlocked = true; } }); },
            setContent: async () => {},
            pdf: async () => Buffer.from('%PDF-1.4'),
        }),
        close: async () => { closed = true; },
    }),
} };

const { generateInterviewReport, generateResumePdf } = require('../src/services/ai.service');
const input = { resume: 'Alex, React developer', selfDescription: '', jobDescription: 'Frontend engineer' };
const validReport = {
    title: 'Frontend engineer', matchScore: 75,
    technicalQuestions: [{ question: 'How does React work?', intention: 'Understanding', answer: 'Explain rendering' }],
    behavioralQuestions: [{ question: 'Describe teamwork', intention: 'Collaboration', answer: 'Use a real example' }],
    skillGaps: [{ skill: 'Testing', severity: 'medium' }],
    preparationPlan: [{ day: 1, focus: 'Practice', tasks: ['Review hooks'] }],
};

test('AI response validation and PDF rendering safeguards', async t => {
    const oldKey = process.env.GOOGLE_GENAI_API_KEY;
    const oldModel = process.env.GOOGLE_GENAI_MODEL;
    t.after(() => {
        if (oldKey === undefined) delete process.env.GOOGLE_GENAI_API_KEY; else process.env.GOOGLE_GENAI_API_KEY = oldKey;
        if (oldModel === undefined) delete process.env.GOOGLE_GENAI_MODEL; else process.env.GOOGLE_GENAI_MODEL = oldModel;
    });
    await t.test('reports missing configuration without failing at import', async () => {
        delete process.env.GOOGLE_GENAI_API_KEY;
        await assert.rejects(generateInterviewReport(input), error => error.statusCode === 503);
    });
    process.env.GOOGLE_GENAI_API_KEY = 'test-only-key';
    process.env.GOOGLE_GENAI_MODEL = 'configured-model';
    await t.test('uses a JSON schema, configured model, and bounded request time', async () => {
        response = validReport;
        assert.deepEqual(await generateInterviewReport(input), validReport);
        assert.equal(constructorOptions.model, 'configured-model');
        assert.ok(request.schema.shape.matchScore);
        assert.equal(request.messages[0][0], 'system');
        assert.match(request.messages[0][1], /untrusted data/);
        assert.equal(request.messages[1][0], 'human');
        assert.match(request.messages[1][1], /Frontend engineer/);
        assert.ok(request.config.signal instanceof AbortSignal);
    });
    await t.test('rejects out-of-range scores and missing report sections before saving', async () => {
        for (const invalid of [{ ...validReport, matchScore: 101 }, { title: 'Missing sections' }, { ...validReport, technicalQuestions: [] }]) {
            response = invalid;
            await assert.rejects(generateInterviewReport(input), error => error.statusCode === 502);
        }
    });
    await t.test('renders PDF with scripts and external requests disabled and closes the browser', async () => {
        response = { html: '<html><body><h1>Alex</h1></body></html>' };
        const pdf = await generateResumePdf(input);
        assert.equal(pdf.toString(), '%PDF-1.4');
        assert.equal(javascriptEnabled, false);
        assert.equal(requestBlocked, true);
        assert.equal(closed, true);
    });
});
