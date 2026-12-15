require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });
const { generateInterviewReport } = require('../src/services/ai.service');

generateInterviewReport({
    resume: '',
    selfDescription: 'Alex is a frontend developer with three years of React, JavaScript, HTML, CSS, and Git experience building accessible web applications.',
    jobDescription: 'Frontend Engineer: build React applications, write JavaScript, implement accessible HTML and responsive CSS, and collaborate with designers. Testing experience preferred.',
}).then(report => {
    console.log(JSON.stringify({ status: 'ok', title: report.title, matchScore: report.matchScore, technicalQuestions: report.technicalQuestions.length, behavioralQuestions: report.behavioralQuestions.length, preparationDays: report.preparationPlan.length }));
}).catch(error => {
    const status = error.status || error.statusCode;
    const message = status === 429 ? 'Google AI quota is exhausted. Enable quota/billing or use a key with available quota.'
        : [400, 401, 403, 404].includes(status) ? 'Check GOOGLE_GENAI_API_KEY and GOOGLE_GENAI_MODEL in Backend/.env.'
        : status === 503 ? 'Google AI is temporarily unavailable. Retry shortly or configure another available model.'
        : error.statusCode ? error.message : 'Unable to reach Google AI. Check network access and service availability.';
    let details = error.message || '';
    for (const secret of [process.env.GOOGLE_GENAI_API_KEY, process.env.MONGO_URI, process.env.JWT_SECRET]) {
        if (secret) details = details.split(secret).join('[REDACTED]');
    }
    console.error(JSON.stringify({ status: 'unavailable', upstreamStatus: status, message, details: details.slice(0, 600) }));
    process.exitCode = 1;
});
