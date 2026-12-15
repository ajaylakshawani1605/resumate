const { Router } = require('express')
const { z } = require('zod')
const { Learning, readProfile, short, parse } = require('./data')

const catalog = [
    [/typescript|typed javascript/i, 'TypeScript Handbook', 'https://www.typescriptlang.org/docs/handbook/intro.html', 'Intermediate', 'Handbook', 'Convert a JavaScript component and its API response to TypeScript. Handle an invalid response and document which errors the compiler catches.', 'A pull request with the typed component and a passing type check.'],
    [/testing|jest|vitest/i, 'Testing Library guides', 'https://testing-library.com/docs/react-testing-library/intro/', 'Intermediate', 'Guide', 'Write tests for a form that cover a successful submission, validation errors and a failed API response.', 'A link to the tests and their passing run.'],
    [/react/i, 'React Learn', 'https://react.dev/learn', 'Beginner', 'Tutorial', 'Build a searchable list with a controlled form and loading and empty states.', 'A working demo and the components you authored.'],
    [/python/i, 'Python tutorial', 'https://docs.python.org/3/tutorial/', 'Beginner', 'Tutorial', 'Build a command-line tool that summarizes a CSV dataset and handles malformed rows.', 'Source code, a sample dataset and example output.'],
    [/sql|database/i, 'PostgreSQL tutorial', 'https://www.postgresql.org/docs/current/tutorial.html', 'Beginner', 'Tutorial', 'Design a small application tracker and write queries for application counts, response rates and weekly trends.', 'The schema, sample records and three tested queries.'],
    [/accessib|wcag/i, 'WAI tutorials', 'https://www.w3.org/WAI/tutorials/', 'Intermediate', 'Tutorial', 'Make a multistep form usable by keyboard and add accessible error messages.', 'A before-and-after demo and a keyboard test checklist.'],
    [/git\b|version control/i, 'Pro Git', 'https://git-scm.com/book/en/v2', 'Beginner', 'Book', 'Contribute a change on a feature branch, review its diff and merge it after review.', 'The commit history and a reviewed pull request.'],
]
const stages = ['Planned', 'Learning', 'Practiced', 'Completed']
const action = z.object({ skill: short.min(1), role: short.min(1) })
const checks = new Map()
async function checkResource(url) {
    const hit = checks.get(url)
    if (hit && Date.now() - hit.time < 3600000) return hit.result
    let available = false
    try { available = (await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(3500) })).ok } catch { /* Keep resource accessible if the check times out. */ }
    const result = { available, checkedAt: new Date() }
    if (checks.size >= 250) checks.delete(checks.keys().next().value)
    checks.set(url, { time: Date.now(), result })
    return result
}
function lesson(skill, role, stage) {
    const found = catalog.find(([pattern]) => pattern.test(skill))
    const title = found?.[1] || 'Search learning resources on Microsoft Learn'
    const url = found?.[2] || 'https://learn.microsoft.com/en-us/training/browse/?terms=' + encodeURIComponent(skill)
    const project = found?.[5] || `Build a small work sample for a ${role} task using ${skill}. Define the input, produce a result and explain one decision you made.`
    const evidence = found?.[6] || 'A work sample, a short explanation of your contribution and a demonstration of the result.'
    const next = { Planned: 'Choose the resource and define the project outcome.', Learning: 'Try the exercise and keep an example of your work.', Practiced: 'Attach a work sample or add the skill to your profile.', Completed: 'Review your profile and create an updated resume.' }
    return { skill, role, stage, why: `Your interview plan for ${role} flagged ${skill}. A concrete example gives you something to discuss when asked how you used it.`,
        resource: { title, url, level: found?.[3] || 'Mixed levels', format: found?.[4] || 'Resource directory', language: 'English', cost: 'Free' },
        project, evidence, next: next[stage] }
}
const router = Router()
router.get('/learning', async (req, res) => {
    if (!req.query.skill) return res.json(await Learning.find({ user: req.user.id }).sort({ updatedAt: -1 }).lean())
    const { skill, role } = parse(action, req.query)
    const saved = await Learning.findOne({ user: req.user.id, skillKey: skill.toLowerCase(), role })
    const guide = lesson(skill, role, saved?.stage || 'Planned')
    const { profile } = await readProfile(req.user.id)
    const profileSkill = profile.skills.find(s => s.name.toLowerCase() === skill.toLowerCase())
    res.json({ ...guide, profileStatus: profileSkill?.status || 'Not demonstrated in your profile', linkCheck: await checkResource(guide.resource.url) })
})
router.put('/learning', async (req, res) => {
    const { skill, role, stage } = parse(action.extend({ stage: z.enum(stages) }), req.body)
    await Learning.updateOne({ user: req.user.id, skillKey: skill.toLowerCase(), role }, { $set: { skill, stage } }, { upsert: true })
    res.json({ stage, next: lesson(skill, role, stage).next })
})
module.exports = { router, lesson }
