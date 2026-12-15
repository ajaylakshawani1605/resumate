const mongoose = require('mongoose')
const { z } = require('zod')

const short = z.string().trim().max(200)
const notes = z.string().trim().max(4000)
const webLink = z.string().max(2000).url().refine(value => /^https?:\/\//i.test(value), 'Use an HTTP or HTTPS link.')
const statuses = ['Learning', 'Practiced', 'Evidence attached', 'Assessed']
const evidence = z.object({ url: webLink.or(z.literal('')), excerpt: notes, claim: short })
const skill = z.object({
    name: short.min(1), status: z.enum(statuses), evidence: evidence.optional(),
}).refine(item => item.status !== 'Evidence attached' || item.evidence?.excerpt || item.evidence?.url, 'Attach evidence for this status.')
const profileSchema = z.object({
    name: short, contact: short, experience: notes, education: notes, projects: notes,
    achievements: notes, goals: notes, location: short, remote: z.enum(['', 'Remote', 'Hybrid', 'On-site', 'Flexible']),
    skills: z.array(skill).max(100),
}).refine(value => new Set(value.skills.map(s => s.name.toLowerCase())).size === value.skills.length, 'Each skill must have a unique name.')
const emptyProfile = { name: '', contact: '', experience: '', education: '', projects: '', achievements: '', goals: '', location: '', remote: '', skills: [] }

const owner = { type: mongoose.Schema.Types.ObjectId, required: true, index: true }
const Profile = mongoose.model('CareerProfile', new mongoose.Schema({
    user: { ...owner, unique: true }, data: mongoose.Schema.Types.Mixed, revision: Number,
}, { timestamps: true }))
const versionSchema = new mongoose.Schema({
    user: owner, parent: mongoose.Schema.Types.ObjectId, kind: { type: String, enum: ['Original', 'Tailored'] },
    filename: String, role: String, company: String, changes: String, text: String,
    pdf: { type: Buffer, select: false }, hash: String, profileRevision: Number,
}, { timestamps: true })
versionSchema.index({ user: 1, hash: 1 }, { unique: true })
const Version = mongoose.model('ResumeVersion', versionSchema)
const learningSchema = new mongoose.Schema({
    user: owner, skillKey: String, skill: String, role: String, stage: String,
}, { timestamps: true })
learningSchema.index({ user: 1, skillKey: 1, role: 1 }, { unique: true })
const Learning = mongoose.model('LearningProgress', learningSchema)
const jobSchema = new mongoose.Schema({
    user: owner, url: String, posting: mongoose.Schema.Types.Mixed, status: String,
}, { timestamps: true })
jobSchema.index({ user: 1, url: 1 }, { unique: true })
const SavedJob = mongoose.model('SavedJob', jobSchema)

const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode })
function parse(schema, input) {
    const result = schema.safeParse(input)
    if (!result.success) {
        const issue = result.error.issues[0]
        throw fail(400, [issue.path.join('.'), issue.message].filter(Boolean).join(' — '))
    }
    return result.data
}
async function readProfile(user) {
    const saved = await Profile.findOne({ user }).lean()
    return { profile: saved?.data || emptyProfile, revision: saved?.revision || 0 }
}
function resumeFacts(data) {
    return {
        name: data.name, contact: data.contact, experience: data.experience, education: data.education,
        projects: data.projects, achievements: data.achievements,
        skills: data.skills.filter(s => s.status !== 'Learning').map(s => ({ name: s.name, example: s.evidence?.claim || '' })),
    }
}
module.exports = { Profile, Version, Learning, SavedJob, profileSchema, emptyProfile, readProfile, resumeFacts, parse, short, notes, webLink, fail }
