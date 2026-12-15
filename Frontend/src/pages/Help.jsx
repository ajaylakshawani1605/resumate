import { Link } from "react-router"

export default function Help() {
    return (
        <main className="info-page">
            <Link className="brand" to="/">Resumate</Link>
            <h1>Prepare for your next interview</h1>
            <ol>
                <li>Create an account or sign in to access your saved plans.</li>
                <li>Paste the target job description, then upload a text-based PDF resume (up to 3 MB), write a self-description, or provide both.</li>
                <li>Generate a plan to see your match score, technical and behavioral questions, suggested answers, skill gaps, and a daily preparation roadmap.</li>
                <li>Open questions to reveal the interviewer’s intention and a suggested answer. Use your own examples when practicing.</li>
                <li>Select Download Resume to generate a PDF tailored to the role. Review its facts and wording before sending it to an employer.</li>
            </ol>
            <h2 id="privacy">Your data</h2>
            <p>Profile and library uploads store the exact PDF in your private resume library. On the interview form you can choose whether to keep the original. Interview plans store the extracted text and descriptions. Deleting a plan removes its report and leaves library versions available.</p>
            <p>Review imported facts before saving your master profile. Each saved resume version keeps its PDF, role, optional company and changes. Open a skill gap to track learning, get a project or add an example to your profile.</p>
            <p>Profile import, resume drafting, evidence review and interview generation send the relevant text to Google AI. Evidence review uses the excerpt you provide. Company boards receive public job listing requests. Matching runs against your profile in the app.</p>
            <h2>Having trouble?</h2>
            <p>If a PDF has no readable text, use a text-based PDF or add a self-description. Generation can take up to two minutes. If the AI service reports a configuration or quota error, the app operator needs to check the Google API key, model, and quota. Your input stays on screen so you can retry.</p>
            <p>Match scores and suggested answers are AI estimates. Use them as preparation guidance and review all generated content.</p>
            <Link className="button primary-button" to="/">Go to resume tailoring</Link>
        </main>
    )
}
