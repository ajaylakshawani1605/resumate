import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Feedback, Field } from './shared'
import { careerApi, useAction, useCareerData } from './careerApi'

function scoreLabel(score) {
    return score == null ? 'Not scored' : `${score}%`
}

function GapGuide({ gap, onAdd }) {
    const [project, setProject] = useState(null)
    const [details, setDetails] = useState('')
    const [url, setUrl] = useState('')
    const [claim, setClaim] = useState('')
    const [quote, setQuote] = useState('')
    const action = useAction()

    async function reviewEvidence() {
        const result = await careerApi.post('evidence/review', { name: gap.skill, excerpt: details, url })
        setClaim(result.claim)
        setQuote(result.quote || 'No specific claim was supported by the excerpt. You can write your own profile summary.')
    }

    return <details className="career-panel">
        <summary><strong>{gap.skill}</strong> · {gap.priority} · {gap.profileStatus}</summary>
        <p>{gap.why}</p>
        <h3>Recommended learning resources</h3>
        <ul>{gap.resources.map(resource => <li key={resource.url}>
            <a href={resource.url} target="_blank" rel="noreferrer">{resource.title}</a>
            <small> · {resource.level} · {resource.format} · {resource.language} · {resource.cost}</small>
        </li>)}</ul>
        <h3>Project ideas</h3>
        <div className="career-grid">{gap.projects.map((suggestion, index) => <article key={suggestion.level}>
            <h4>{suggestion.level}: {suggestion.title}</h4>
            <p>{suggestion.description}</p>
            <button type="button" onClick={() => { setProject(index); setDetails(''); setClaim(''); setQuote('') }}>
                {project === index ? 'Selected' : 'I built this / add my own example'}
            </button>
        </article>)}</div>
        {project !== null && <fieldset disabled={action.busy}>
            <h3>Add project details as evidence</h3>
            <p>Only add this skill if the details are accurate. These details will be saved to your profile and can support a later resume draft.</p>
            <Field id="projectEvidence" label="What did you build or do? Include your contribution and result." multiline required maxLength={3500} value={details} onChange={setDetails}/>
            <Field label="Work sample URL (optional)" type="url" maxLength={2000} value={url} onChange={setUrl}/>
            <button type="button" disabled={!details.trim()} onClick={() => action.run(reviewEvidence)}>Review evidence</button>
            {quote && <blockquote>{quote}</blockquote>}
            <Field label="Profile claim (optional; edit to keep it accurate)" maxLength={200} value={claim} onChange={setClaim}/>
            <button type="button" disabled={!details.trim()} onClick={() => action.run(
                () => onAdd({ skill: gap.skill, title: gap.projects[project].title, details: details.trim(), url, claim: claim.trim() }),
                `${gap.skill} and your project details were added to your profile.`
            )}>Add skill and evidence to profile</button>
            <Feedback action={action}/>
        </fieldset>}
    </details>
}

export default function ResumeTailor() {
    const { state } = useLocation()
    const profileQuery = useCareerData('profile')
    const versionsQuery = useCareerData('versions')
    const action = useAction()
    const [profileOverride, setProfileOverride] = useState(null)
    const [original, setOriginal] = useState(state?.parent ?? null)
    const [role, setRole] = useState(state?.job?.title || '')
    const [company, setCompany] = useState(state?.job?.company || '')
    const [description, setDescription] = useState(state?.job?.description || '')
    const [analysis, setAnalysis] = useState(null)
    const [draft, setDraft] = useState(null)
    const [comparison, setComparison] = useState(null)
    const [savedId, setSavedId] = useState('')

    const profile = profileOverride || profileQuery.data

    const originals = (versionsQuery.data || []).filter(version => version.kind === 'Original')
    const selectedOriginal = original === null ? originals[0]?._id || '' : original

    function editTarget(key, value) {
        ({ role: setRole, company: setCompany, description: setDescription })[key](value)
        setAnalysis(null)
        setDraft(null)
        setComparison(null)
        setSavedId('')
    }

    async function analyze() {
        const result = await careerApi.post('analyze', { role, company, description, original: selectedOriginal || null })
        setAnalysis(result)
        setDraft(null)
        setComparison(null)
        setSavedId('')
    }

    async function addEvidence({ skill, title, details, url, claim }) {
        const projectNotes = [profile.profile.projects, `${title}: ${details}`].filter(Boolean).join('\n')
        if (projectNotes.length > 4000) throw new Error('Your profile project notes are full. Shorten them on the Profile page before adding this project.')
        const nextProfile = {
            ...profile.profile,
            projects: projectNotes,
            skills: [
                ...profile.profile.skills.filter(item => item.name.toLowerCase() !== skill.toLowerCase()),
                { name: skill, status: 'Evidence attached', evidence: { excerpt: details, url, claim } },
            ],
        }
        const updated = await careerApi.put('profile', { profile: nextProfile, revision: profile.revision })
        setProfileOverride(updated)
        setAnalysis(null)
        setDraft(null)
        setComparison(null)
        await analyze()
    }

    async function generateDraft() {
        const result = await careerApi.post('draft', { parent: selectedOriginal || null, role, company, description })
        setDraft(result)
        const scores = await careerApi.post('score-preview', { parent: selectedOriginal || null, description, text: result.text })
        setComparison(scores)
    }

    async function saveDraft() {
        const result = await careerApi.post('versions', { ...draft, parent: selectedOriginal || null, role, company, description })
        setSavedId(result.id)
        versionsQuery.reload()
    }

    if (profileQuery.loading || versionsQuery.loading) return <main className="career"><Feedback query={profileQuery}/><Feedback query={versionsQuery}/></main>
    if (profileQuery.error) return <main className="career"><h1>Unable to load your profile</h1><Feedback query={profileQuery}/></main>
    if (!profileQuery.data || profileQuery.data.revision === 0) return <main className="career">
        <h1>Build your master profile</h1>
        <p>Import a resume and review the extracted details, or start with a blank profile. You can tailor a resume after saving your profile.</p>
        <section className="career-panel">
            <h2>Choose how to start</h2>
            <div className="career-actions">
                <Link to="/career/profile" state={{ setup: 'upload', original: originals[0]?._id }}>Import and review a resume</Link>
                <Link to="/career/profile" state={{ setup: 'manual' }}>Fill in my profile manually</Link>
            </div>
            <Feedback query={profileQuery}/>
        </section>
    </main>

    return <main className="career">
        <h1>Tailor a resume</h1>
        <p>Compare your reviewed profile and source resume with a job description. Drafts use supported facts only; gaps are suggestions, not claims to add automatically.</p>
        <Feedback query={versionsQuery}/>
        <Feedback action={action}/>
        <form className="career-panel" onSubmit={event => { event.preventDefault(); action.run(analyze) }}>
            <h2>Target job</h2>
            <div className="career-grid">
                <Field id="targetRole" label="Target role" required maxLength={200} value={role} onChange={value => editTarget('role', value)}/>
                <Field label="Company (optional)" maxLength={200} value={company} onChange={value => editTarget('company', value)}/>
            </div>
            <label>Starting resume
                <select value={selectedOriginal} onChange={event => { setOriginal(event.target.value); setAnalysis(null); setDraft(null); setComparison(null); setSavedId('') }}>
                    <option value="">Master profile only</option>
                    {originals.map(version => <option key={version._id} value={version._id}>{version.filename} · {new Date(version.createdAt).toLocaleDateString()}</option>)}
                </select>
            </label>
            <Field id="targetDescription" label="Job description" multiline required maxLength={30000} value={description} onChange={value => editTarget('description', value)}/>
            <div className="career-actions">
                <button disabled={action.busy}>Show match and skill gaps</button>
                <Link to="/career/profile">Review master profile</Link>
                <Link to="/career/profile" state={{ setup: 'upload' }}>Add original resume</Link>
            </div>
        </form>

        {analysis && <>
            <section className="career-panel">
                <h2>Match score</h2>
                <div className="career-grid">
                    <div><h3>Current profile and resume</h3><strong>{scoreLabel(analysis.current.score)}</strong></div>
                    {analysis.baseline && <div><h3>Uploaded resume baseline</h3><strong>{scoreLabel(analysis.baseline.score)}</strong></div>}
                </div>
                <p>Estimated alignment with the skills explicitly recognized in this job description. Required skills count twice as much as preferred skills; inspect the evidence and gaps below.</p>
                <p><strong>Demonstrated requirements:</strong> {analysis.current.demonstrated.join(', ') || 'None recognized'}</p>
                <p><strong>Unconfirmed requirements:</strong> {analysis.current.gaps.length ? analysis.current.gaps.join(', ') : 'None recognized'}</p>
                {analysis.current.score === null && <p>No weighted required or preferred skills were recognized, so a percentage is not available.</p>}
            </section>
            <section className="career-panel">
                <h2>Skill gaps and ways to build evidence</h2>
                {analysis.gaps.length === 0 && <p>No unconfirmed recognized skills in this job description.</p>}
                {analysis.gaps.map(gap => <GapGuide key={gap.skill} gap={gap} onAdd={addEvidence}/>)}
            </section>
            <section className="career-panel">
                <h2>Resume draft</h2>
                <p>Generate a draft only after reviewing the match. The server checks recognized skills against your approved profile and uploaded source resume.</p>
                <button disabled={action.busy} onClick={() => action.run(generateDraft)}>Draft from supported profile facts</button>
                {draft && <>
                    <p><strong>Key changes:</strong> {draft.changes}</p>
                    {comparison && <div className="career-grid">
                        <div><h3>{selectedOriginal ? 'Uploaded resume score' : 'Profile baseline score'}</h3><strong>{scoreLabel(comparison.before)}</strong></div>
                        <div><h3>Updated draft score</h3><strong>{scoreLabel(comparison.after)}</strong></div>
                    </div>}
                    {comparison?.before != null && comparison.after != null && <p>Estimated change: {comparison.after - comparison.before > 0 ? '+' : ''}{comparison.after - comparison.before} points.</p>}
                    <h3>Preview</h3>
                    <pre className="resume-preview">{draft.text}</pre>
                    {!savedId && <button disabled={action.busy || !comparison} onClick={() => action.run(saveDraft, 'Resume version saved with its role and company details.')}>Save this version</button>}
                    {savedId && <div className="career-actions">
                        <button disabled={action.busy} onClick={() => action.run(() => careerApi.download(savedId, `${role || 'Resume'}.pdf`))}>Download PDF</button>
                        <Link to="/career/resumes">Open resume library</Link>
                    </div>}
                </>}
            </section>
        </>}
    </main>
}
