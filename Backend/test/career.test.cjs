const test = require('node:test')
const assert = require('node:assert/strict')
const { emptyProfile, resumeFacts, profileSchema } = require('../src/career/data')
const { match, canonical, unsupportedSkills } = require('../src/career/jobs')
const { lesson } = require('../src/career/learning')

test('job alignment weights explicit requirements and preserves unknowns', () => {
    const profile = { ...emptyProfile, skills: [{ name: 'React', status: 'Practiced' }, { name: 'TypeScript', status: 'Learning' }] }
    const job = { description: 'Required skills:\nReact\nPreferred skills:\nTypeScript\nResponsibilities:\nWrite JavaScript.' }
    const m = match(job, profile)
    assert.equal(m.score, 67)
    assert.deepEqual(m.required, ['React'])
    assert.deepEqual(m.preferred, ['TypeScript'])
    assert.deepEqual(m.mentioned, ['JavaScript'])
    assert.deepEqual(m.demonstrated, ['React'])
    assert.deepEqual(match({ description: 'React applications' }, profile).score, null)
    assert.equal(match({ description: 'Required: JavaScript' }, { ...emptyProfile, projects: 'Java compiler' }).score, 0)
})
test('evidence and resume facts reflect the reviewed profile', () => {
    const skills = [{ name: 'React', status: 'Evidence attached', evidence: { claim: 'Built a form', url: '', excerpt: 'I built a form.' } }, { name: 'Go', status: 'Learning' }]
    assert.deepEqual(resumeFacts({ ...emptyProfile, skills }).skills, [{ name: 'React', example: 'Built a form' }])
    assert.equal(profileSchema.safeParse({ ...emptyProfile, skills: [{ name: 'React', status: 'Evidence attached' }] }).success, false)
    assert.equal(profileSchema.safeParse({ ...emptyProfile, skills: [skills[0],skills[0]] }).success, false)
})
test('learning recommendations adapt to progress and give an exercise for unlisted skills', () => {
    const first = lesson('TypeScript','Developer','Planned')
    assert.match(first.resource.url,/typescriptlang/)
    assert.equal(first.resources.length,3)
    assert.deepEqual(first.projects.map(project => project.level), ['Easy','Intermediate','Advanced'])
    assert.notEqual(first.next,lesson('TypeScript','Developer','Practiced').next)
    const custom = lesson('Sales forecasting','Analyst','Learning')
    assert.match(custom.project,/Sales forecasting/)
    assert.match(custom.project,/Analyst/)
    assert.equal(custom.resources.length,3)
})
test('resume skill guard allows supported skills but rejects unsupported ones', () => {
    assert.deepEqual(unsupportedSkills('Build React and Kubernetes apps.', 'React developer.', [{ name: 'React', status: 'Practiced' }]), ['Kubernetes'])
})
test('duplicate tracking links preserve the actual job ID', () => {
    assert.equal(canonical('https://example.com/jobs?id=42&utm_source=x#details'), 'https://example.com/jobs?id=42')
})
