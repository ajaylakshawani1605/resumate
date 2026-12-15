import { useState } from 'react'
import { Link } from 'react-router'
import { Feedback } from './shared'
import { useAction, useCareerData, careerApi } from './careerApi'

function ManualJob({ onSaved }) {
    const action = useAction()
    async function submit(form) {
        const job = Object.fromEntries(new FormData(form))
        job.source = new URL(job.url).hostname.replace(/^www\./,'')
        await careerApi.put('jobs', { job, status: 'Saved' }); form.reset(); onSaved()
    }
    return <details className="career-panel"><summary>Save a job from another platform</summary>
        <form onSubmit={e => { e.preventDefault(); const form=e.currentTarget; action.run(() => submit(form),'Job saved.') }}><fieldset disabled={action.busy}>
            <label>Original posting link<input required type="url" name="url" placeholder="LinkedIn, Indeed, Naukri or a company careers page"/></label>
            <div className="career-grid"><label>Job title<input required name="title" maxLength={200}/></label><label>Company<input name="company" maxLength={200}/></label>
            {['location','workplace','salary','experience'].map(key => <label key={key}>{key[0].toUpperCase()+key.slice(1)} (if disclosed)<input name={key} maxLength={200}/></label>)}</div>
            <label>Paste the job description<textarea name="description" maxLength={30000}/></label><button>Save posting</button></fieldset><Feedback action={action}/></form></details>
}
function Card({ job, onStatus }) {
    const action = useAction()
    const m = job.match
    async function update(status) { await careerApi.put('jobs', { job, status }); onStatus(job.url,status) }
    return <article className="career-panel"><div className="job-heading"><div><small>{job.company} · {job.source}</small><h2>{job.title}</h2></div>
        <strong>{m.score === null ? 'Alignment unscored' : m.score + '% estimated alignment'}</strong></div>
        <p>{m.demonstrated.length ? 'Profile overlap · ' + m.demonstrated.join(', ') : 'No matching skills identified in your profile.'}</p>
        <details><summary>Requirements and match explanation</summary><dl>
            {[['Required',m.required],['Preferred',m.preferred],['Also mentioned',m.mentioned],['Not demonstrated in your profile',m.gaps]].map(([label,skills]) =>
            <div key={label}><dt>{label}</dt><dd>{skills.join(', ') || 'None identified'}</dd></div>)}</dl>
            <p>Each recognized required skill counts twice and each preferred skill once. The percentage is the share covered by your profile. Other mentions are shown separately.</p>
            <p>{m.locationFit} · {m.remoteFit}</p>
            <p className="job-description">{job.description || 'No description supplied.'}</p></details>
        <p>{job.location || 'Location unspecified'} · {job.workplace || 'Work arrangement unspecified'} · {job.experience || 'Experience unspecified'} · {job.salary || 'Salary undisclosed'}</p>
        <p><a href={job.url} target="_blank" rel="noreferrer">Original posting</a> · {job.checkedAt ? 'Last seen on board ' + new Date(job.checkedAt).toLocaleString() : 'Manually saved link'}</p>
        <div className="career-actions"><button disabled={action.busy || Boolean(job.status)} onClick={() => action.run(() => update('Saved'))}>{job.status || 'Save job'}</button>
        <Link to="/interview-plan" state={{ job }}>Prepare</Link><Link to="/" state={{ job }}>Tailor resume</Link>
        <button disabled={action.busy || job.status === 'Applied'} onClick={() => action.run(() => update('Applied'))}>Mark applied</button></div><Feedback action={action}/></article>
}
export default function Jobs() {
    const [scout,setScout] = useState(false)
    const [search,setSearch] = useState('')
    const [limit,setLimit] = useState(15)
    const [statuses,setStatuses] = useState({})
    const query = useCareerData('jobs?scout=' + scout)
    const jobs = query.data?.jobs.filter(j => (j.title+' '+j.company+' '+j.location).toLowerCase().includes(search.toLowerCase())) || []
    return <main className="career"><h1>Job matches</h1><ManualJob onSaved={query.reload}/>
        <div className="career-actions"><button aria-pressed={!scout} onClick={() => setScout(false)}>Saved jobs</button>
        <button aria-pressed={scout} onClick={() => { if(scout) query.reload(); else setScout(true) }}>Scout company boards</button></div>
        {scout && <p>Figma on Greenhouse and Palantir on Lever. Board results refresh every five minutes.</p>}
        <label>Filter by role, company or location<input value={search} onChange={e => {setSearch(e.target.value);setLimit(15)}}/></label>
        <Feedback query={query}/>{query.data?.unavailable.length > 0 && <p role="status">Could not refresh {query.data.unavailable.join(', ')}. Saved postings retain their last seen dates.</p>}
        {query.data && !jobs.length && <p>No jobs match this view.</p>}
        {jobs.slice(0,limit).map(j => <Card key={j.url} job={{ ...j, status: statuses[j.url] || j.status }} onStatus={(url,status) => setStatuses(s => ({ ...s,[url]:status }))}/>)}
        {jobs.length > limit && <button onClick={() => setLimit(limit+15)}>Show more jobs</button>}</main>
}
