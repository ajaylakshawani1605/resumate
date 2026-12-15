# Interview notes: report and resume generation

Question: "What is the most complicated code you have written independently without AI or anyone else's assistance?"

Use the answer below only for the parts you actually wrote independently. Adapt it to your contribution. These notes explain the current code; they do not establish who wrote it.

## Which file to show

Start with [Backend/src/services/ai.service.js](Backend/src/services/ai.service.js).

Focus on `generateStructuredContent()`, `generatePdfFromHtml()`, and `generateResumePdf()`. Together, they demonstrate LangChain structured output, response validation, asynchronous operations, PDF rendering, timeouts, and resource cleanup.

Keep [Backend/src/controllers/interview.controller.js](Backend/src/controllers/interview.controller.js) open to explain input validation, PDF text extraction, database storage, and report ownership checks.

## Answer to adapt

> The most challenging code I wrote was the report and resume-generation service in my interview preparation app. It takes a candidate's resume or self-description and a job description, requests a structured report from Gemini, and can generate a tailored resume PDF. The difficult part was handling invalid responses and failures across several asynchronous steps. I used Zod to validate the returned data, configured request timeouts, and used Puppeteer to render the resume. During rendering, scripts and external requests are disabled, and the browser is closed in a finally block. The controller also validates inputs and restricts saved reports to their owner.

Gemini generates the report content and resume HTML. Describe your own work as implementing the integration and surrounding application logic. An application using AI at runtime can still contain independently written code.

## Walk through the code

### 1. Validate the input and extract resume text

In `generateInterViewReportController()`:

- Require a job description and either an uploaded PDF or a self-description.
- Limit each description to 5,000 characters.
- Extract text from the uploaded PDF using `pdf-parse`.
- Handle extraction errors and destroy the parser in `finally`.
- Reject a PDF without readable text when no self-description is supplied.
- Reject extracted resume text longer than 50,000 characters.

Upload size and file type checks live separately in [file.middleware.js](Backend/src/middlewares/file.middleware.js), which uses in-memory storage and a 3 MB file limit.

### 2. Request structured output and validate it locally

In `generateStructuredContent()`, LangChain's `ChatGoogle` model is configured from the existing Google API key and model settings. `withStructuredOutput(schema)` asks Gemini for data in the requested Zod shape. The application validates that result again before it is saved; invalid output produces an error with status code 502.

The request uses a 90-second abort signal. Upstream errors propagate to the application's error middleware.

### 3. Save the report and enforce ownership

The controller saves the validated report with `user: req.user.id`.

For fetching, exporting, and deleting individual reports, database queries include both the report ID and the authenticated user's ID:

```js
const interviewReport = await interviewReportModel.findOne({
    _id: interviewReportId,
    user: req.user.id
})
```

Knowing another report's ID is therefore insufficient to retrieve it through these endpoints.

### 4. Generate the PDF and release browser resources

`generateResumePdf()` requests an HTML resume and passes it to `generatePdfFromHtml()`.

The renderer disables JavaScript, intercepts and aborts page requests, loads the HTML, and creates an A4 PDF. Its `finally` block closes the browser after success or a rendering failure. These restrictions reduce rendering risks; they do not prove that arbitrary HTML is completely safe.

## Follow-up questions to practise

**Why validate the response if Gemini already receives a JSON schema?**

The application needs to check data before using or saving it. Parsing and schema validation give it an explicit failure path for invalid responses.

**Why use `finally`?**

Cleanup must run even when an earlier operation throws or returns. The PDF parser and browser both hold resources that need releasing.

**Does this code calculate the match score itself?**

Gemini supplies the score. The application validates that it is a number between 0 and 100. That validation does not establish whether the score is accurate.

**Does validation guarantee six technical questions and a seven-day plan?**

The prompt requests those counts. The current schema requires nonempty arrays but does not enforce those exact counts. Exact lengths and consecutive day numbers would need additional validation.

**What would you improve next?**

For higher traffic, consider a bounded PDF rendering queue or browser pool to control resource usage. Additional improvements include enforcing the requested report counts and testing browser cleanup when rendering fails. Present these as proposed improvements.

## Existing tests to review

- [Backend/test/ai.test.cjs](Backend/test/ai.test.cjs): missing configuration, request schema and time limits, invalid report data, and PDF rendering restrictions and cleanup on success.
- [Backend/test/interview.test.cjs](Backend/test/interview.test.cjs): interview workflow regression checks.

Read these tests before discussing them. This notes file does not report a fresh test run or measured performance results.
