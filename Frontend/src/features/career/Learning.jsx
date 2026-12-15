import { Link, useLocation, useSearchParams } from 'react-router'
import { Feedback } from './shared'
import { useAction, useCareerData, careerApi } from './careerApi'

function Guide({ skill, role }) {
    const { state } = useLocation()
    const query = useCareerData('learning?' + new URLSearchParams({ skill, role }))
    const action = useAction()
    const guide = query.data
    async function update(stage) { await careerApi.put('learning', { skill, role, stage }); query.reload() }
    return <><Feedback query={query}/><Feedback action={action}/>{guide && <section className="career-panel"><h2>{skill}</h2><p>{guide.profileStatus}</p>
        <p>{state?.rationale || guide.why}</p><h3>Recommended learning resources</h3>
        <ul>{(guide.resources || [guide.resource]).map(resource => <li key={resource.url}><a href={resource.url} target="_blank" rel="noreferrer">{resource.title}</a>
            <p>{[resource.level, resource.format, resource.language, resource.cost].join(' · ')}</p></li>)}</ul>
        <small>{guide.linkCheck.available ? 'Link reachable' : 'Link availability unconfirmed'} · {new Date(guide.linkCheck.checkedAt).toLocaleDateString()}</small>
        <h3>Project ideas</h3>{(guide.projects || [{ level: 'Intermediate', title: 'Suggested project', description: guide.project }]).map(project => <article key={project.level}><h4>{project.level}: {project.title}</h4><p>{project.description}</p></article>)}
        <h3>Evidence to keep</h3><p>{guide.evidence}</p>
        <label>Learning progress<select disabled={action.busy} value={guide.stage} onChange={e => action.run(() => update(e.target.value))}>{['Planned','Learning','Practiced','Completed'].map(s => <option key={s}>{s}</option>)}</select></label>
        <p>{guide.next}</p><Link to="/career/profile" state={{ skill }}>Add skill or submit evidence</Link></section>}</>
}
export default function Learning() {
    const [params,setParams] = useSearchParams()
    const skill = params.get('skill'), role = params.get('role')
    return <main className="career"><h1>Learning coach</h1>
        <form className="career-panel" key={params.toString()} onSubmit={e => { e.preventDefault(); setParams(new URLSearchParams(new FormData(e.currentTarget))) }}>
            <div className="career-grid"><label>Skill<input name="skill" required maxLength="200" defaultValue={skill || ''}/></label>
            <label>Target role<input name="role" required maxLength="200" defaultValue={role || ''}/></label></div><button>Explore a skill</button>
        </form>{skill && role ? <><Guide key={params.toString()} skill={skill} role={role}/><Link to="/career/learning">View learning progress</Link></> : <Progress/>}
    </main>
}
function Progress() {
    const query = useCareerData('learning')
    return <section className="career-panel"><h2>Your learning progress</h2><Feedback query={query}/>
        {query.data?.length === 0 && <p>Open a skill gap from an interview plan or explore a skill above to start.</p>}
        {query.data?.map(item => <Link key={item._id} to={'/career/learning?' + new URLSearchParams({ skill:item.skill, role:item.role })}>{item.skill} · {item.role} · {item.stage}</Link>)}</section>
}
