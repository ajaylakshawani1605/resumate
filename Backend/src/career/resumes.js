const express = require('express')
const { createHash } = require('node:crypto')
const { PDFParse } = require('pdf-parse')
const { z } = require('zod')
const upload = require('../middlewares/file.middleware')
const { generateStructuredContent, generatePdfFromHtml } = require('../services/ai.service')
const { Version, Profile, readProfile, profileSchema, emptyProfile, resumeFacts, parse, fail, short, notes, webLink } = require('./data')
const { match, unsupportedSkills } = require('./jobs')
const { lesson } = require('./learning')

const router = express.Router()
const { storeVersion, storeOriginal } = require('./library')
const summaryFields = '_id parent kind filename role company changes profileRevision createdAt'
const target = z.object({ role: short, company: short, description: z.string().max(30000).default('') })
const analysisTarget = target.extend({ role: short.min(1), description: z.string().trim().min(1).max(30000), original: z.string().regex(/^[\da-f]{24}$/i).nullable().optional() })
const draftSchema = z.object({ text: z.string().trim().min(1).max(50000), changes: notes })
const id = z.string().regex(/^[\da-f]{24}$/i, 'Invalid resume ID.')
function sourceProfile(profile, sourceText = '') {
    return { ...profile, experience: [profile.experience, sourceText].filter(Boolean).join('\n') }
}
function assertSupportedSkills(text, profile, sourceText = '') {
    const supportedFacts = JSON.stringify(resumeFacts(profile)) + '\n' + sourceText
    const unsupported = unsupportedSkills(text, supportedFacts, profile.skills)
    if (unsupported.length) throw fail(422, `Draft includes skills not demonstrated in your profile or source resume: ${unsupported.join(', ')}.`)
}
async function owned(user, key, fields) {
    const version = await Version.findOne({ _id: parse(id, key), user }).select(fields)
    if (!version) throw fail(404, 'Resume version not found.')
    return version
}
router.get('/profile', async (req, res) => res.json(await readProfile(req.user.id)))
router.put('/profile', async (req, res) => {
    const { profile, revision } = parse(z.object({ profile: profileSchema, revision: z.number().int().nonnegative() }), req.body)
    try {
        const result = await Profile.updateOne({ user: req.user.id, revision }, { $set: { data: profile }, $inc: { revision: 1 } }, { upsert: revision === 0 })
        if (!result.modifiedCount && !result.upsertedCount) throw fail(409, 'Your profile changed. Reload it before saving.')
    } catch (error) {
        if (error.code === 11000) throw fail(409, 'Your profile changed. Reload it before saving.')
        throw error
    }
    res.json({ profile, revision: revision + 1 })
})

router.get('/versions', async (req, res) => res.json(await Version.find({ user: req.user.id }).select(summaryFields).sort({ createdAt: -1 })))
router.post('/versions/original', upload.single('resume'), async (req, res) => {
    if (!req.file) throw fail(400, 'Choose a PDF resume.')
    const parser = new PDFParse({ data: Uint8Array.from(req.file.buffer) })
    let text
    try { text = (await parser.getText({ pageJoiner: '' })).text.trim() }
    catch { throw fail(400, 'Unable to open this PDF. Choose a valid, unlocked resume.') }
    finally { await parser.destroy() }
    if (text.length > 50000) throw fail(400, 'Choose a resume under 50,000 characters.')
    const version = await storeOriginal(req.user.id, req.file, text, parse(short, req.body?.role || ''), parse(short, req.body?.company || ''))
    res.status(201).json({ id: version.id })
})
router.post('/versions/:id/import', async (req, res) => {
    const version = await owned(req.user.id, req.params.id, 'text kind')
    if (!version.text) throw fail(422, 'This PDF has no readable text. Enter your profile manually.')
    const imported = await generateStructuredContent('Extract only explicitly stated resume facts into editable plain text fields. Leave unknown fields empty. List only explicitly mentioned skills. Resume: ' + JSON.stringify(version.text),
        z.object({ name: short, contact: short, education: notes, experience: notes, projects: notes, achievements: notes, goals: notes, location: short, skills: z.array(short).max(100) }))
    res.json({ ...emptyProfile, ...imported, skills: [...new Set(imported.skills.filter(Boolean))].map(name => ({ name, status: 'Practiced' })) })
})
router.get('/versions/:id', async (req, res) => res.json(await owned(req.user.id, req.params.id, summaryFields + ' text')))
router.get('/versions/:id/pdf', async (req, res) => {
    const version = await owned(req.user.id, req.params.id, '+pdf filename')
    res.attachment(version.filename).type('application/pdf').send(version.pdf)
})
router.post('/analyze', async (req, res) => {
    const input = parse(analysisTarget, req.body)
    const { profile, revision } = await readProfile(req.user.id)
    if (!revision) throw fail(400, 'Save your reviewed profile first.')
    const original = input.original ? await owned(req.user.id, input.original, 'text kind filename') : null
    if (original && original.kind !== 'Original') throw fail(400, 'Choose an uploaded original resume.')
    const current = match(input, sourceProfile(profile, original?.text))
    const baseline = original ? match(input, sourceProfile(emptyProfile, original.text)) : null
    const gaps = current.gaps.map(skill => {
        const priority = current.required.includes(skill) ? 'Required' : current.preferred.includes(skill) ? 'Preferred' : 'Mentioned'
        return { ...lesson(skill, input.role, 'Planned'), priority, profileStatus: 'Not demonstrated in your profile or source resume' }
    })
    res.json({
        profileRevision: revision,
        original: original ? { id: original.id, filename: original.filename } : null,
        baseline: baseline ? { score: baseline.score, ...baseline } : null,
        current,
        gaps,
    })
})
router.post('/draft', async (req, res) => {
    const job = parse(target, req.body)
    const { profile, revision } = await readProfile(req.user.id)
    if (!revision) throw fail(400, 'Save your reviewed profile first.')
    const parent = req.body.parent ? await owned(req.user.id, req.body.parent, 'text kind') : null
    const draft = await generateStructuredContent('Write a plain text resume for this target, using only approved facts. Output a short change summary relative to the reference version. The reference is only for comparison. Never invent facts or use job requirements as candidate facts. ' + JSON.stringify({ approved: resumeFacts(profile), job, reference: parent?.text }), draftSchema)
    const sourceText = parent?.kind === 'Original' ? parent.text : ''
    assertSupportedSkills(draft.text, profile, sourceText)
    res.json({ ...draft, profileRevision: revision, description: job.description })
})
router.post('/score-preview', async (req, res) => {
    const input = parse(z.object({
        parent: id.nullable(),
        description: z.string().trim().min(1).max(30000),
        text: z.string().trim().min(1).max(50000),
    }), req.body)
    const { profile } = await readProfile(req.user.id)
    const parent = input.parent ? await owned(req.user.id, input.parent, 'text kind') : null
    const sourceText = parent?.kind === 'Original' ? parent.text : ''
    assertSupportedSkills(input.text, profile, sourceText)
    const startingResume = parent?.text || JSON.stringify(resumeFacts(profile))
    const before = match({ description: input.description }, sourceProfile(emptyProfile, startingResume))
    const after = match({ description: input.description }, sourceProfile(emptyProfile, input.text))
    res.json({ before: before.score, after: after.score, requirements: { required: before.required, preferred: before.preferred, demonstratedBefore: before.demonstrated, demonstratedAfter: after.demonstrated, gapsAfter: after.gaps } })
})
router.post('/versions', async (req, res) => {
    const input = parse(draftSchema.extend({ role: short, company: short, parent: id.nullable(), profileRevision: z.number().int().positive(), description: z.string().max(30000).default('') }), req.body)
    const parent = input.parent ? await owned(req.user.id, input.parent, 'text kind') : null
    const { profile, revision } = await readProfile(req.user.id)
    if (revision !== input.profileRevision) throw fail(409, 'Your profile has changed. Draft again with the latest facts.')
    assertSupportedSkills(input.text, profile, parent?.kind === 'Original' ? parent.text : '')
    const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex')
    const existing = await Version.findOne({ user: req.user.id, hash }).select('_id')
    if (existing) return res.json({ id: existing.id })
    const html = input.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    const pdf = await generatePdfFromHtml('<meta charset="utf-8"><style>body{white-space:pre-wrap;font:11pt/1.5 Arial;color:#192436;overflow-wrap:anywhere}</style><body>' + html + '</body>')
    const filename = (input.role || 'Resume').replace(/[^\p{L}\p{N} -]/gu, '_') + '.pdf'
    const version = await storeVersion({ ...input, user: req.user.id, kind: 'Tailored', hash, pdf: Buffer.from(pdf), filename })
    res.status(201).json({ id: version.id })
})
router.post('/evidence/review', async (req, res) => {
    const input = parse(z.object({ name: short.min(1), excerpt: notes.min(1), url: webLink.or(z.literal('')) }), req.body)
    const suggestion = await generateStructuredContent('Assess only the pasted evidence excerpt for the requested skill. Return a concise proposed resume claim and an exact supporting quote. Return empty strings when unsupported. A certificate supports only completion. Never imply independent verification or fetch links. ' + JSON.stringify(input),
        z.object({ claim: short, quote: notes }))
    if (!suggestion.quote.trim() || !input.excerpt.includes(suggestion.quote)) suggestion.claim = ''
    res.json(suggestion.claim ? suggestion : { claim: '', quote: '' })
})
module.exports = router
