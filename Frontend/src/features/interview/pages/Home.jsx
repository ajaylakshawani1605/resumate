import React, { useRef, useState } from 'react'
import "../style/home.scss"
import { useInterview } from '../hooks/useInterview.js'
import { Link, useLocation, useNavigate } from 'react-router'

const Home = () => {

    const { loading, generating, deletingId, error, generateReport, reports, deleteReport, retry } = useInterview()
    const { state } = useLocation()
    const [ jobDescription, setJobDescription ] = useState((state?.job?.description || '').slice(0, 5000))
    const [useProfile, setUseProfile] = useState(Boolean(state?.job))
    const [ selfDescription, setSelfDescription ] = useState("")
    const [resumeFile, setResumeFile] = useState(null)
    const [saveOriginal, setSaveOriginal] = useState(true)
    const [formError, setFormError] = useState("")
    const [search, setSearch] = useState("")
    const [confirmDelete, setConfirmDelete] = useState(null)
    const [dragging, setDragging] = useState(false)
    const fileInput = useRef(null)

    const navigate = useNavigate()
    const visibleReports = reports.filter(report => report.title?.toLowerCase().includes(search.trim().toLowerCase()))

    const chooseFile = file => {
        setFormError("")
        if (file && (!file.name.toLowerCase().endsWith('.pdf') || file.size > 3 * 1024 * 1024 || file.size === 0)) {
            setFormError("Upload a non-empty PDF resume no larger than 3 MB.")
            return
        }
        setResumeFile(file)
    }

    const handleGenerateReport = async () => {
        if (generating) return
        setFormError("")
        if (!jobDescription.trim() || (!useProfile && !resumeFile && !selfDescription.trim())) {
            setFormError("Add a job description and either a PDF resume or a self-description.")
            return
        }
        if (resumeFile && (!resumeFile.name.toLowerCase().endsWith('.pdf') || resumeFile.size > 3 * 1024 * 1024)) {
            setFormError("Upload a PDF resume no larger than 3 MB.")
            return
        }
        const data = await generateReport({ jobDescription, selfDescription, resumeFile: useProfile ? null : resumeFile, useProfile, saveOriginal, company: state?.job?.company })
        if (data) navigate(`/interview/${data._id}`)
    }

    return (
        <div className='home-page'>

            {/* Page Header */}
            <header className='page-header'>
                <h1>Create Your Custom <span className='highlight'>Interview Plan</span></h1>
                <p>Let our AI analyze the job requirements and your unique profile to build a winning strategy.</p>
            </header>
            {(formError || error) && <p className="app-alert" role="alert">{formError || error}</p>}
            {generating && <p className="status-message" role="status">Analyzing your profile and building your plan. This can take up to two minutes.</p>}

            {/* Main Card */}
            <label><input type="checkbox" checked={useProfile} onChange={e => setUseProfile(e.target.checked)} /> Use my reviewed master profile for this plan</label>
            <div className='interview-card'>
                <div className='interview-card__body'>

                    {/* Left Panel - Job Description */}
                    <div className='panel panel--left'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></svg>
                            </span>
                            <h2>Target Job Description</h2>
                            <span className='badge badge--required'>Required</span>
                        </div>
                        <textarea
                            id="jobDescription"
                            aria-label="Target job description"
                            onChange={(e) => { setJobDescription(e.target.value) }}
                            value={jobDescription}
                            className='panel__textarea'
                            placeholder={`Paste the full job description here...\ne.g. 'Senior Frontend Engineer at Google requires proficiency in React, TypeScript, and large-scale system design...'`}
                            maxLength={5000}
                        />
                        <div className='char-counter'>{jobDescription.length} / 5000 chars</div>
                    </div>

                    {/* Vertical Divider */}
                    <div className='panel-divider' />

                    {/* Right Panel - Profile */}
                    <div className='panel panel--right'>
                        <div className='panel__header'>
                            <span className='panel__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                            </span>
                            <h2>Your Profile</h2>
                        </div>

                        {/* Upload Resume */}
                        <div className='upload-section'>
                            {useProfile ? <Link to="/career/profile">Review master profile</Link> : <>
                            <label className='section-label'>
                                Upload Resume
                                <span className='badge badge--best'>Best Results</span>
                            </label>
                            <label className={`dropzone ${dragging ? 'dropzone--active' : ''}`} htmlFor='resume'
                                tabIndex={0} role="button" aria-label="Upload PDF resume"
                                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.current?.click() } }}
                                onDragOver={event => { event.preventDefault(); setDragging(true) }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={event => { event.preventDefault(); setDragging(false); chooseFile(event.dataTransfer.files[0] || null) }}>
                                <span className='dropzone__icon'>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 16 12 12 8 16" /><line x1="12" y1="12" x2="12" y2="21" /><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" /></svg>
                                </span>
                                <p className='dropzone__title'>{resumeFile?.name || 'Click or drop a PDF here'}</p>
                                <p className='dropzone__subtitle'>PDF (Max 3MB)</p>
                                <input ref={fileInput} onChange={event => { chooseFile(event.target.files[0] || null); event.target.value = '' }} hidden type='file' id='resume' name='resume' accept='.pdf,application/pdf' />
                            </label>
                            {resumeFile && <button className="text-button" onClick={() => setResumeFile(null)}>Remove {resumeFile.name}</button>}
                            <Link to="/career/profile">Save an original PDF and import your profile</Link></>}
                            {resumeFile && !useProfile && <label><input type="checkbox" checked={saveOriginal} onChange={e => setSaveOriginal(e.target.checked)}/> Keep the original PDF in my resume library</label>}
                        </div>

                        {/* OR Divider */}
                        <div className='or-divider'><span>OR</span></div>

                        {/* Quick Self-Description */}
                        <div className='self-description'>
                            <label className='section-label' htmlFor='selfDescription'>Quick Self-Description</label>
                            <textarea
                                onChange={(e) => { setSelfDescription(e.target.value) }}
                                value={selfDescription}
                                id='selfDescription'
                                name='selfDescription'
                                maxLength={5000}
                                className='panel__textarea panel__textarea--short'
                                placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
                            />
                        </div>

                        {/* Info Box */}
                        <div className='info-box'>
                            <span className='info-box__icon'>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" stroke="#1a1f27" strokeWidth="2" /><line x1="12" y1="16" x2="12.01" y2="16" stroke="#1a1f27" strokeWidth="2" /></svg>
                            </span>
                            <p>{useProfile ? 'Your reviewed profile will be used. You can add more context above.' : 'Include a resume or a self-description to generate your plan.'}</p>
                        </div>
                    </div>
                </div>

                {/* Card Footer */}
                <div className='interview-card__footer'>
                    <span className='footer-info'>Tailored questions, skill gaps, and a 7-day plan</span>
                    <button
                        onClick={handleGenerateReport}
                        disabled={generating}
                        className='generate-btn'>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" /></svg>
                        {generating ? 'Generating your plan...' : 'Generate My Interview Strategy'}
                    </button>
                </div>
            </div>

            {/* Recent Reports List */}
                <section className='recent-reports' aria-label="Saved interview plans">
                    <h2>My Recent Interview Plans</h2>
                    <div className="reports-toolbar">
                        <input aria-label="Search saved plans" placeholder="Search by job title..." value={search} onChange={event => setSearch(event.target.value)} />
                        <button className="text-button" disabled={loading} onClick={retry}>{loading ? 'Loading...' : 'Refresh plans'}</button>
                    </div>
                    {loading && <p role="status">Loading saved plans...</p>}
                    {!loading && reports.length === 0 && <p className="empty-state">Your saved plans will appear here after you generate your first strategy.</p>}
                    {reports.length > 0 && visibleReports.length === 0 && <p className="empty-state">No plans match this job title.</p>}
                    <ul className='reports-list'>
                        {visibleReports.map(report => (
                            <li key={report._id} className='report-item'>
                                <Link className="report-link" to={`/interview/${report._id}`}><h3>{report.title || 'Untitled Position'}</h3></Link>
                                <p className='report-meta'>Generated on {new Date(report.createdAt).toLocaleDateString()}</p>
                                <p className={`match-score ${report.matchScore >= 80 ? 'score--high' : report.matchScore >= 60 ? 'score--mid' : 'score--low'}`}>Match Score: {report.matchScore}%</p>
                                {confirmDelete === report._id ? <div className="delete-confirm">
                                    <p>Delete this plan and its saved profile text?</p>
                                    <button className="text-button danger" disabled={Boolean(deletingId)} onClick={async () => { if (await deleteReport(report._id)) setConfirmDelete(null) }}>{deletingId === report._id ? 'Deleting...' : 'Delete plan'}</button>
                                    <button className="text-button" disabled={Boolean(deletingId)} onClick={() => setConfirmDelete(null)}>Cancel</button>
                                </div> : <button className="text-button" onClick={() => setConfirmDelete(report._id)}>Delete</button>}
                            </li>
                        ))}
                    </ul>
                </section>

            {/* Page Footer */}
            <footer className='page-footer'>
                <Link to="/help">How it works</Link>
                <Link to="/help#privacy">Your data</Link>
            </footer>
        </div>
    )
}

export default Home
