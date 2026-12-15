import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Feedback, Field } from './shared'
import { useCareerData, useAction, careerApi } from './careerApi'

const statuses = ['Learning', 'Practiced', 'Evidence attached', 'Assessed']
const sections = ['experience', 'education', 'projects', 'achievements', 'goals']
const label = key => key === 'goals' ? 'Career goals' : key[0].toUpperCase() + key.slice(1)

function SkillEditor({ initial, onAdd }) {
    const [name, setName] = useState(initial)
    const [status, setStatus] = useState('Practiced')
    const [excerpt, setExcerpt] = useState('')
    const [url, setUrl] = useState('')
    const [claim, setClaim] = useState('')
    const [quote, setQuote] = useState('')
    const action = useAction()
    function clearReview() { setQuote(''); setClaim('') }
    async function review() {
        const result = await careerApi.post('evidence/review', { name, excerpt, url })
        setClaim(result.claim)
        setQuote(result.quote || 'The excerpt did not support a specific claim. You can edit it or add the skill manually.')
    }
    function add(event) {
        event.preventDefault()
        onAdd({ name: name.trim(), status, ...(excerpt || url || claim ? { evidence: { excerpt, url, claim } } : {}) })
        setName(''); setExcerpt(''); setUrl(''); clearReview()
    }
    return <form className="career-panel" onSubmit={add}>
        <h2>Add or update a skill</h2>
        <fieldset disabled={action.busy}>
        <Field label="Skill" required maxLength={200} value={name} onChange={v => { setName(v); clearReview() }} />
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
        <details open={status === 'Evidence attached' || undefined}><summary>Supporting evidence</summary>
            <Field label="Work sample or certificate URL" type="url" value={url} onChange={v => { setUrl(v); clearReview() }} />
            <Field label="Paste the relevant excerpt or describe your contribution" multiline value={excerpt} maxLength={4000} onChange={v => { setExcerpt(v); clearReview() }} />
            <button type="button" disabled={!excerpt.trim() || !name.trim()} onClick={() => action.run(review)}>Review excerpt</button>
            {quote && <blockquote>{quote}</blockquote>}
            <Field label="Claim to include in your profile" maxLength={200} value={claim} onChange={setClaim} />
        </details>
        <button disabled={!name.trim() || (status === 'Evidence attached' && !excerpt.trim() && !url.trim())}>Add to profile draft</button></fieldset>
        <Feedback action={action}/>
    </form>
}

function Editor({ initial, reload }) {
    const { state } = useLocation()
    const [profile, setProfile] = useState(initial.profile)
    const [setupMode, setSetupMode] = useState(initial.revision > 0 ? 'existing' : state?.setup || (state?.original ? 'upload' : ''))
    const [file, setFile] = useState(null)
    const [original, setOriginal] = useState(state?.original || '')
    const [reviewing, setReviewing] = useState(false)
    const [uploadRole, setUploadRole] = useState('')
    const [uploadCompany, setUploadCompany] = useState('')
    const action = useAction()
    const [revision, setRevision] = useState(initial.revision)
    const isNewProfile = revision === 0
    function edit(key, value) { setProfile(p => ({ ...p, [key]: value })) }
    async function upload() {
        if (!file || file.size > 3 * 1024 * 1024) throw new Error('Choose a PDF up to 3 MB.')
        const form = new FormData()
        form.append('resume', file); form.append('role', uploadRole); form.append('company', uploadCompany)
        const result = await careerApi.post('versions/original', form)
        setOriginal(result.id)
    }
    async function save() {
        const result = await careerApi.put('profile', { profile, revision })
        setProfile(result.profile); setRevision(result.revision); setReviewing(false)
    }
    function addSkill(skill) {
        setProfile(p => ({ ...p, skills: [...p.skills.filter(s => s.name.toLowerCase() !== skill.name.toLowerCase()), skill] }))
    }
    if (isNewProfile && !setupMode) return <section className="career-panel">
        <h1>Set up your master profile</h1>
        <p>Start by importing a resume for review, or create your profile manually. Nothing becomes a saved profile until you review and save it.</p>
        <div className="career-actions">
            <button onClick={() => setSetupMode('upload')}>Import a resume</button>
            <button onClick={() => setSetupMode('manual')}>Fill in my profile manually</button>
        </div>
    </section>
    return <>
        {(!isNewProfile || setupMode === 'upload' || reviewing) && <section className="career-panel"><h2>Original resume</h2>
        <fieldset disabled={action.busy}><label>Upload PDF (up to 3 MB)<input type="file" accept=".pdf,application/pdf" onChange={e => setFile(e.target.files[0])}/></label>
        <div className="career-grid"><Field label="Original target role (optional)" value={uploadRole} onChange={setUploadRole}/><Field label="Original company (optional)" value={uploadCompany} onChange={setUploadCompany}/></div>
        <div className="career-actions"><button disabled={!file} onClick={() => action.run(upload, 'Original PDF saved in your library.')}>Save original PDF</button>
        {original && <button onClick={() => action.run(async () => { setProfile(await careerApi.post('versions/' + original + '/import')); setReviewing(true) }, 'Review the imported fields before saving.')}>Import PDF into review draft</button>}
        <Link to="/career/resumes">Resume library</Link></div></fieldset></section>
        }
        {(!isNewProfile || setupMode === 'manual' || reviewing) && <><section className="career-panel"><h2>{reviewing ? 'Review imported profile' : 'Master profile'}</h2>
        <fieldset disabled={action.busy}><div className="career-grid">
            {['name','contact','location'].map(key => <Field key={key} label={label(key)} value={profile[key]} onChange={v => edit(key, v)} maxLength={200}/>)}
            <label>Work preference<select value={profile.remote} onChange={e => edit('remote', e.target.value)}><option value="">Unspecified</option>{['Remote','Hybrid','On-site','Flexible'].map(s => <option key={s}>{s}</option>)}</select></label>
            {sections.map(key => <Field key={key} label={label(key)} multiline maxLength={4000} value={profile[key]} onChange={v => edit(key,v)}/>)}
        </div><h3>Skills</h3>{profile.skills.map(s => <div className="career-row" key={s.name}><strong>{s.name}</strong>
            <select aria-label={s.name + ' status'} value={s.status} onChange={e => edit('skills', profile.skills.map(item => item === s ? { ...s, status: e.target.value } : item))}>{statuses.map(v => <option disabled={v === 'Evidence attached' && !s.evidence?.url && !s.evidence?.excerpt} key={v}>{v}</option>)}</select>
            {s.evidence?.claim && <span>{s.evidence.claim}</span>}{s.evidence?.url && <a href={s.evidence.url} target="_blank" rel="noreferrer">Evidence</a>}
            <button onClick={() => edit('skills', profile.skills.filter(item => item !== s))}>Remove</button></div>)}</fieldset></section>
        <SkillEditor initial={state?.skill || ''} onAdd={addSkill}/>
        <div className="career-actions"><button disabled={action.busy} onClick={() => action.run(save, 'Reviewed profile saved.')}>Save reviewed profile</button>
        <button disabled={action.busy} onClick={reload}>Discard draft and reload</button></div>
        </>}
        <Feedback action={action}/>
    </>
}
export default function Profile() {
    const query = useCareerData('profile')
    return <main className="career"><h1>Career profile</h1><Feedback query={query}/>{query.data && <Editor initial={query.data} reload={query.reload}/>}</main>
}
