# Resumate

An interview preparation app built with React, Vite, Express, MongoDB, and Google Gemini.

## Features

- Tailor a resume from the home page: first-time users import and review a resume or build a profile manually; then compare against a job description before drafting.
- See an explained profile match, unconfirmed skills, multiple labeled learning resources, and easy, intermediate, and advanced project ideas.
- Add a skill to the profile only after providing project details or other evidence. Resume drafts are checked server-side so recognized skills absent from both the approved profile and source resume are rejected.
- Preview the generated resume, compare its estimated score with the source resume, and save/download a PDF version with role, company, parent, and change-summary metadata.
- Keep interview-plan generation and saved plans on the separate **Interview plans** page.
- Register, sign in, restore your session, and sign out with HTTP-only cookies.
- Upload or drag in a text-based PDF resume (up to 3 MB), provide a self-description, or use both.
- Generate a role-specific match score, technical and behavioral questions, suggested answers, skill gaps, and a seven-day preparation plan.
- Search, reopen, and delete your saved interview plans. Reports and PDF exports are restricted to their owner.
- Download a tailored resume PDF. Review generated facts and wording before using it.
- Use the app on mobile or desktop, with keyboard-accessible controls and recoverable generation errors.

## Career workspace

Use **Profile** to upload an original PDF, import an editable draft, and save reviewed facts. New accounts can choose resume import or manual profile entry. Skills can be entered manually or supported by an evidence excerpt and optional link. Evidence review suggests wording for approval. It evaluates the pasted material and does not verify authorship or credentials.

The home page compares the reviewed profile and optional original resume with a target job description before generating a draft. It shows required and preferred skill alignment, plus gaps that are not demonstrated in either source. Each gap includes resources and three project levels. Add evidence and project details to the profile only after reviewing them. The draft preview includes an estimated score comparison and must be explicitly saved before a PDF version is created.

**Resumes** stores immutable PDFs and allows line comparisons. Each tailored version records its parent version, profile revision, role, optional company and change summary. Earlier interview reports contain extracted text only. Upload the original to preserve its exact file.

**Learning** opens from any report gap. It provides labeled resources, a practical project, evidence suggestions and saved progress per role. **Jobs** ranks selected Greenhouse and Lever boards and accepts manually saved links or descriptions. Recognized required skills have twice the weight of preferred skills. Unclassified mentions are displayed separately. A missing score means no weighted requirements were identified.

## Local setup

Use Node.js 22.13 or later and a reachable MongoDB instance. Run these commands from the repository root:

```sh
npm --prefix Backend ci
npm --prefix Frontend ci
```

Copy `Backend/.env.example` to `Backend/.env` if you do not already have an environment file. Fill in:

```dotenv
MONGO_URI=mongodb://127.0.0.1:27017/resumate
JWT_SECRET=replace-with-a-long-random-secret
GOOGLE_GENAI_API_KEY=your-google-genai-api-key
GOOGLE_GENAI_MODEL=gemini-3-flash-preview
PORT=3000
CLIENT_ORIGIN=http://localhost:5173
```

MongoDB must be running locally, or `MONGO_URI` must point to a reachable hosted database. The Google key needs quota for the selected model. Keep `.env` local; it is excluded from Git.

Start both servers with one command:

```sh
npm start
```

- App: <http://127.0.0.1:5173>
- API: <http://localhost:3000>
- Health check: <http://localhost:3000/api/health>

On Windows PowerShell, use `npm.cmd` in place of `npm` if your execution policy blocks `npm.ps1`. Press Ctrl+C to stop both servers. If either server fails to start, the launcher stops the other server.

To run the apps separately, use `npm --prefix Backend run dev` and `npm --prefix Frontend run dev`. The frontend proxies `/api` to port 3000. For a separately hosted API, configure `VITE_API_URL` as shown in `Frontend/.env.example`; include `/api` in the URL. `CLIENT_ORIGIN` accepts comma-separated frontend origins for direct API access.

## Verification

```sh
npm run check
npm --prefix Backend run test:browser
npm --prefix Backend run check:ai
```

`check` runs frontend lint, the production build, and backend regression tests. The browser check requires the frontend build and the configured MongoDB connection. It creates a temporary account, exercises registration, sessions, generation, report navigation, search, deletion, mobile layouts, error recovery, and actual Chromium PDF rendering, then removes its test records. It uses deterministic AI responses, so it does not consume Google quota. `check:ai` makes one live report-generation request using fictional candidate data to verify the configured key and model.

The career API is mounted under `/api/career`; it includes profile and original-version management, `/analyze` for job matching and gap recommendations, `/draft` for supported-fact resume drafting, and `/score-preview` for comparing source and draft alignment.

Puppeteer normally downloads Chrome during dependency installation. If the PDF renderer reports a missing browser, run `npx --prefix Backend puppeteer browsers install chrome`.

## Production

Build the frontend with `npm run build`, set `NODE_ENV=production`, and run `npm --prefix Backend start`. Express serves the built frontend, API, and browser routes from the configured port. Use HTTPS because production session cookies are secure. Set configuration through the process environment or `Backend/.env`.

## Deploy on Render

The root [render.yaml](render.yaml) defines a single web service that builds the frontend and serves it with the Express API. To deploy:

1. Push this repository to a Git provider connected to your Render account, then create a Blueprint from the repository.
2. Provide `MONGO_URI` for a reachable MongoDB database and `GOOGLE_GENAI_API_KEY` in Render's environment settings. Do not commit these values. Render generates `JWT_SECRET`.
3. Deploy the Blueprint and wait for the `/api/health` check to pass. The service URL serves the app and API from the same origin.

The Blueprint uses Render's free web-service plan, which may spin down when idle. The first request after idle can take longer. The MongoDB database is hosted separately; configure its network access for Render before deploying.

## API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account with `username`, `email`, and `password` |
| POST | `/api/auth/login` | Sign in with `email` and `password` |
| POST | `/api/auth/logout` | Invalidate the session and clear its cookie |
| GET | `/api/auth/get-me` | Get the signed-in account |
| GET | `/api/health` | Check API and database availability |
| POST | `/api/interview/` | Generate and save a report |
| GET | `/api/interview/` | List the signed-in account’s reports, newest first |
| GET | `/api/interview/report/:interviewId` | Get an owned report |
| DELETE | `/api/interview/report/:interviewId` | Delete an owned report and its saved source text |
| POST | `/api/interview/resume/pdf/:interviewReportId` | Generate a resume PDF for an owned report |

Report generation accepts multipart fields `jobDescription`, `selfDescription`, and an optional `resume` PDF file. JSON requests with descriptions are also supported. Each description is limited to 5,000 characters; extracted resume text is limited to 50,000 characters. Registration requires a username of 3–40 permitted characters and a password of at least 8 characters and at most 72 bytes. Emails are normalized to lowercase.

## Data handling

MongoDB stores account details, hashed passwords, extracted resume text, descriptions, and reports. Original PDFs are retained when uploaded to the library or when the user selects that option for an interview plan. Reviewed versions preserve the exact output PDF. Google receives the relevant candidate, job or evidence text for profile import, drafting, evidence review and interview generation. Deleting a plan removes its saved report and source text from this app’s database. Resume rendering disables scripts and external requests. Expired session blacklist entries are removed with a MongoDB TTL index.

## License

ISC
