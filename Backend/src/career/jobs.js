const { Router } = require('express')
const { z } = require('zod')
const { SavedJob, readProfile, parse, webLink, short } = require('./data')

const boards = [
    { source: 'Greenhouse', company: 'Figma', url: 'https://boards-api.greenhouse.io/v1/boards/figma/jobs?content=true&pay_transparency=true' },
    { source: 'Lever', company: 'Palantir', url: 'https://api.lever.co/v0/postings/palantir?mode=json' },
]
const knownSkills = ['TypeScript', 'JavaScript', 'React', 'Angular', 'Vue', 'Python', 'Go', 'Java', 'C++', 'C#', 'Node.js', 'SQL', 'PostgreSQL', 'MongoDB', 'Redis', 'AWS', 'Azure', 'Docker', 'Kubernetes', 'Figma', 'CSS', 'HTML', 'Git', 'Accessibility', 'Testing', 'Excel', 'Salesforce', 'Project management', 'Communication', 'Data analysis', 'Marketing', 'Product design']
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" }
function plain(value = '') {
    return String(value).replace(/&([a-z]+|#39);/gi, (s, entity) => entities[entity] || s)
        .replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n\s*\n/g, '\n').trim()
}
function contains(text, skill) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp('(?:^|[^a-z0-9])' + escaped + '(?=$|[^a-z0-9])', 'i').test(text)
}
const preferred = /preferred|nice.to.have|bonus|ideally|a plus/i
const required = /required|requirements|must.have|qualifications|what you.ll bring|who you are|you have/i
function requirements(description, vocabulary) {
    let group = 'mentioned'
    const result = { required: new Set(), preferred: new Set(), mentioned: new Set() }
    for (const line of description.split(/\n|;|(?<=[.!?])\s+/)) {
        const kind = preferred.test(line) ? 'preferred' : required.test(line) ? 'required' : ''
        if (kind && (line.trim().endsWith(':') || line.trim().split(/\s+/).length <= 4 && !vocabulary.some(s => contains(line, s)))) group = kind
        else if (/^(about|benefits|responsibilities|what you.ll do|compensation)/i.test(line.trim())) group = 'mentioned'
        for (const skill of vocabulary) if (contains(line, skill)) result[kind || group].add(skill)
    }
    return Object.fromEntries(Object.entries(result).map(([key, entries]) => [key, [...entries].filter(s => key === 'required' || !result.required.has(s)).filter(s => key !== 'mentioned' || !result.preferred.has(s))]))
}
function match(job, profile) {
    const vocabulary = [...new Map([...knownSkills, ...profile.skills.map(s => s.name)].map(s => [s.toLowerCase(), s])).values()]
    const groups = requirements(job.description, vocabulary)
    const demonstrated = new Set(profile.skills.filter(s => s.status !== 'Learning').map(s => s.name.toLowerCase()))
    const documented = [profile.experience, profile.projects, profile.achievements, profile.education].join('\n')
    const has = s => demonstrated.has(s.toLowerCase()) || contains(documented, s)
    const weighted = groups.required.length * 2 + groups.preferred.length
    const points = groups.required.filter(has).length * 2 + groups.preferred.filter(has).length
    const skills = [...groups.required, ...groups.preferred, ...groups.mentioned]
    return { ...groups, demonstrated: skills.filter(has), gaps: skills.filter(s => !has(s)), score: weighted ? Math.round(points * 100 / weighted) : null,
        locationFit: profile.location && job.location ? (job.location.toLowerCase().includes(profile.location.toLowerCase()) ? 'Location matches preference' : 'Check location compatibility') : 'Location preference unconfirmed',
        remoteFit: profile.remote && job.workplace ? (profile.remote === 'Flexible' || job.workplace.toLowerCase().includes(profile.remote.toLowerCase()) ? 'Work arrangement matches' : 'Check work arrangement') : 'Work arrangement unconfirmed' }
}
function unsupportedSkills(text, supportedText, profileSkills = []) {
    const vocabulary = [...new Map([...knownSkills, ...profileSkills.map(s => s.name)].map(skill => [skill.toLowerCase(), skill])).values()]
    return vocabulary.filter(skill => contains(text, skill) && !contains(supportedText, skill))
}
const posting = z.object({ url: webLink, title: short.min(1), company: short, source: short.min(1), description: z.string().trim().max(30000),
    location: short.default(''), workplace: short.default(''), salary: short.default(''), experience: short.default(''), checkedAt: z.string().datetime().nullable().default(null) })
function normalize(board, item, now) {
    const lever = board.source === 'Lever'
    const description = lever ? [item.descriptionPlain, ...(item.lists || []).map(l => l.text + ':\n' + plain(l.content)), item.additionalPlain].filter(Boolean).join('\n') : plain(item.content)
    const title = (lever ? item.text : item.title) || ''
    const location = (lever ? item.categories?.location : item.location?.name) || ''
    const pay = lever ? item.salaryRange : item.pay_input_ranges?.[0]
    const salary = pay ? [pay.currency || pay.currency_type, pay.min ?? (pay.min_cents / 100), '–', pay.max ?? (pay.max_cents / 100), pay.interval].filter(v => v !== undefined && !Number.isNaN(v)).join(' ') : ''
    return posting.parse({ url: item.hostedUrl || item.absolute_url, title: title.slice(0, 200), company: board.company, source: board.source, description: description.slice(0, 30000),
        location: location.slice(0, 200), workplace: item.workplaceType || (location.match(/remote|hybrid|on-site/i)?.[0] || ''), salary, experience: description.match(/\b\d+(?:\s*[-–]\s*\d+|\+)?\s+years?(?: of experience)?/i)?.[0] || '', checkedAt: now })
}
const cache = new Map()
async function fetchBoard(board) {
    const cached = cache.get(board.url)
    if (cached && Date.now() - cached.time < 300000) return cached.jobs
    const response = await fetch(board.url, { signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error('Board unavailable')
    const body = await response.json()
    const now = new Date().toISOString()
    const items = board.source === 'Lever' ? body : body.jobs
    const jobs = []
    for (const item of items) {
        try { jobs.push(normalize(board, item, now)) }
        catch (error) { if (!(error instanceof z.ZodError)) throw error }
    }
    if (items.length && !jobs.length) throw new Error('Board returned unreadable postings')
    cache.set(board.url, { time: Date.now(), jobs })
    return jobs
}
function canonical(url) {
    const value = new URL(url)
    value.hash = ''
    for (const key of [...value.searchParams.keys()]) if (/^(utm_|source$|ref$|gh_src$)/i.test(key)) value.searchParams.delete(key)
    return value.toString()
}
const router = Router()
router.get('/jobs', async (req, res) => {
    const { profile } = await readProfile(req.user.id)
    const saved = await SavedJob.find({ user: req.user.id }).sort({ updatedAt: -1 }).lean()
    const rows = new Map(saved.map(s => [s.url, { ...s.posting, status: s.status }]))
    const unavailable = []
    if (req.query.scout === 'true') {
        const results = await Promise.allSettled(boards.map(fetchBoard))
        results.forEach((result, i) => {
            if (result.status === 'rejected') { unavailable.push(boards[i].company); return }
            for (const job of result.value) {
                const key = canonical(job.url)
                rows.set(key, { ...job, url: key, status: rows.get(key)?.status || '' })
            }
        })
    }
    const jobs = [...rows.values()].map(job => ({ ...job, match: match(job, profile) }))
    jobs.sort((a, b) => (b.match.score ?? -1) - (a.match.score ?? -1) || b.match.demonstrated.length - a.match.demonstrated.length)
    res.json({ jobs, unavailable })
})
router.put('/jobs', async (req, res) => {
    const { job, status } = parse(z.object({ job: posting, status: z.enum(['Saved', 'Applied']) }), req.body)
    job.url = canonical(job.url)
    await SavedJob.updateOne({ user: req.user.id, url: job.url }, { $set: { posting: job, status } }, { upsert: true })
    res.json({ status })
})
module.exports = { router, match, canonical, unsupportedSkills }
