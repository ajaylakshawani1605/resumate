import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Field, Feedback } from './shared'
import { useAction, useCareerData, careerApi } from './careerApi'

function Compare({ left, right }) {
    const a = useCareerData('versions/' + left)
    const b = useCareerData('versions/' + right)
    const lines = data => data?.text.split(/\r?\n/).map(s => s.trim()).filter(Boolean) || []
    const old = lines(a.data), updated = lines(b.data)
    return <section className="career-panel"><h2>Version comparison</h2><Feedback query={a}/><Feedback query={b}/>
        {a.data && b.data && <div className="career-grid">{[[a.data, old, updated, 'Removed'], [b.data, updated, old, 'Added']].map(([file, content, other, change]) =>
            <div key={file._id}><h3>{file.filename}</h3><p>{[file.role, file.company, file.changes].filter(Boolean).join(' · ')}</p>
            {content.map((line,i) => <p className={other.includes(line) ? '' : 'changed'} key={i}>{!other.includes(line) && <strong>{change} · </strong>}{line}</p>)}</div>)}</div>}
    </section>
}
export default function Resumes() {
    const { state } = useLocation()
    const query = useCareerData('versions')
    const action = useAction()
    const [selectedParent,setParent] = useState(state?.parent || '')
    const [compare,setCompare] = useState('')
    const [role,setRole] = useState(state?.job?.title || '')
    const [company,setCompany] = useState(state?.job?.company || '')
    const [description,setDescription] = useState(state?.job?.description || '')
    const [draft,setDraft] = useState(null)
    const parent = selectedParent || query.data?.find(v => v.kind === 'Original')?._id || query.data?.[0]?._id || ''
    async function generate() {
        setDraft(await careerApi.post('draft', { parent: parent || null, role, company, description }))
    }
    async function save() {
        const result = await careerApi.post('versions', { ...draft, parent: parent || null, role, company })
        setDraft(null); setCompare(result.id); query.reload()
    }
    const options = query.data?.map(v => <option key={v._id} value={v._id}>{v.filename} · {new Date(v.createdAt).toLocaleString()}</option>)
    return <main className="career"><h1>Resume library</h1><Feedback query={query}/><Feedback action={action}/>
        <section className="career-panel"><h2>Saved versions</h2><Link to="/career/profile">Upload an original resume</Link>
        {query.data?.length === 0 && <p>Your original PDF and reviewed versions will appear here.</p>}
        {query.data?.map(v => <article className="career-row" key={v._id}><div><strong>{v.filename}</strong><p>{[v.kind, v.role, v.company, new Date(v.createdAt).toLocaleString()].filter(Boolean).join(' · ')}</p><p>{v.changes}</p></div>
        {v.kind === 'Original' && <Link to="/career/profile" state={{ original: v._id }}>Import profile</Link>}
        <button disabled={action.busy} onClick={() => action.run(() => careerApi.download(v._id,v.filename))}>Download</button></article>)}</section>
        <section className="career-panel"><h2>Draft a version</h2><fieldset disabled={action.busy || Boolean(draft)}>
        <label>Starting version<select value={parent} onChange={e => setParent(e.target.value)}><option value="" disabled={Boolean(query.data?.length)}>Master profile only</option>{options}</select></label>
        <div className="career-grid"><Field label="Target role" value={role} onChange={setRole}/><Field label="Company (optional)" value={company} onChange={setCompany}/></div>
        <Field label="Target job description" multiline value={description} onChange={setDescription} maxLength={30000}/>
        <button onClick={() => action.run(generate)}>Draft from approved profile</button></fieldset>
        {draft && <fieldset disabled={action.busy}><Field label="Review resume text" multiline rows={16} value={draft.text} onChange={text => setDraft({ ...draft,text })}/>
        <Field label="Key changes from starting version" multiline value={draft.changes} onChange={changes => setDraft({ ...draft,changes })}/>
        <div className="career-actions"><button onClick={() => action.run(save,'Version saved.')}>Save this version</button><button onClick={() => setDraft(null)}>Discard draft</button></div></fieldset>}</section>
        {query.data?.length > 1 && <section className="career-panel"><h2>Compare resumes</h2><p>Select a starting version above, then the version to compare.</p>
        <label>Compare with<select value={compare} onChange={e => setCompare(e.target.value)}><option value="">Choose version</option>{options}</select></label>
        {compare && parent && compare !== parent && <Compare key={parent+compare} left={parent} right={compare}/>}</section>}
    </main>
}
