// Runs the workflow script with fake agents. Usage: node toolchain/tests/ticket-loop.test.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../workflows/ticket-loop.js', import.meta.url), 'utf8')
const AsyncFunction = (async () => {}).constructor
const script = new AsyncFunction('args', 'agent', 'log', source.replace('export const meta', 'const meta'))

const args = {
  skill: '/p/skills/ticket/SKILL.md', change: 'c', branch: 'K-1-c', releaseOrder: 'a, then b', roundsUsed: 0,
  repos: [{ name: 'a', path: '/w/a', base: 'main' }, { name: 'b', path: '/w/b', base: 'develop' }],
  requirements: ['a#1', 'b#1'],
}
const result = (requirement, value = 'pass') => ({ requirement, result: value, evidence: 'run 1' })
const passed = {
  outcome: 'passed', summary: 'ok', environment: 'e',
  commits: [{ repo: 'a', sha: '1', ci: 'passed' }, { repo: 'b', sha: '2', ci: 'not run' }],
  results: [result('a#1'), result('b#1')],
}
const defect = { ...passed, outcome: 'defect', summary: 'broke' }

// `tests` holds the result of each environment run in turn; `override` replaces an agent's result by label.
async function run({ tests = [passed], override = {}, input = {} } = {}) {
  const calls = []
  let runs = 0
  const agent = async (prompt, { label, agentType }) => {
    calls.push({ label, prompt, agentType })
    if (label in override) return override[label]
    if (label === 'review all repos') return { findings: [], notReviewed: '' }
    if (label === 'settle review findings') return { outcome: 'done', summary: label, decisions: [] }
    if (label === 'run in test environment') return tests[runs++]
    return { outcome: 'done', summary: label }
  }
  const result = await script({ ...args, ...input }, agent, () => {})
  return { result, calls, labels: calls.map(c => c.label) }
}

const cycle = ['review all repos', 'settle review findings', 'run in test environment']
const build = ['implement a', 'implement b']

let r = await run()
assert.equal(r.result.outcome, 'ready')
assert.deepEqual(r.labels, [...build, ...cycle])
assert.deepEqual(r.calls.map(c => c.agentType.replace('toolchain:', '')), [
  'ticket-implementer', 'ticket-implementer', 'code-reviewer', 'ticket-implementer', 'ticket-tester'])
const reviewer = r.calls.find(c => c.label === 'review all repos')
assert.match(reviewer.prompt, /git -C \/w\/b diff origin\/develop\.\.\.HEAD/)
assert.match(reviewer.prompt, /\/p\/skills\/code-review\/SKILL\.md/)

// Fix rounds.
r = await run({ tests: [defect, passed] })
assert.deepEqual([r.result.outcome, r.result.roundsUsed], ['ready', 1])
assert.deepEqual(r.labels, [...build, ...cycle, 'fix round 1', ...cycle])

r = await run({ tests: [defect, defect, defect] })
assert.deepEqual([r.result.outcome, r.result.reason], ['out of rounds', 'broke'])
assert.deepEqual(r.labels, [...build, ...cycle, 'fix round 1', ...cycle, 'fix round 2', ...cycle])

// A round the person granted starts with the fix.
r = await run({ input: { roundsUsed: 2, roundsAllowed: 3, defect: 'broke' } })
assert.deepEqual([r.result.outcome, r.result.roundsUsed], ['ready', 3])
assert.deepEqual(r.labels, ['fix round 3', ...cycle])
assert.match(r.calls[0].prompt, /Defect: broke/)

// A restart after a block skips the steps that are already done, but a later fix is still reviewed.
r = await run({ input: { startAt: 'review' } })
assert.deepEqual([r.result.outcome, r.labels], ['ready', cycle])
r = await run({ input: { startAt: 'test' } })
assert.deepEqual([r.result.outcome, r.labels], ['ready', cycle.slice(2)])
r = await run({ input: { startAt: 'test' }, tests: [defect, passed] })
assert.deepEqual([r.result.outcome, r.labels], ['ready', [...cycle.slice(2), 'fix round 1', ...cycle]])
r = await run({ input: { startAt: 'test', roundsUsed: 2, roundsAllowed: 3, defect: 'broke' } })
assert.deepEqual(r.labels, ['fix round 3', ...cycle])
await assert.rejects(run({ input: { startAt: 'step 5' } }), /Start it from \/ticket/)

// Only proof of every requirement is ready.
const reasonFor = async (change, input) => {
  const { outcome, reason } = (await run({ tests: [{ ...passed, ...change }], input })).result
  return outcome === 'blocked' ? reason : outcome
}
const unproven = { results: [result('a#1'), result('b#1', 'unproven')] }
assert.equal(await reasonFor(unproven), 'Not proven: b#1.')
assert.equal(await reasonFor(unproven, { acceptedGaps: ['b#1'] }), 'ready')
assert.equal(await reasonFor({ results: [result('a#1')] }, { acceptedGaps: ['b#1'] }), 'Not proven: b#1.')
assert.equal(await reasonFor({ results: [] }), 'Not proven: a#1, b#1.')
assert.equal(await reasonFor({ results: [result('a#1'), result('b#1', 'fail')] }, { acceptedGaps: ['b#1'] }), 'Failed: b#1.')
assert.equal(await reasonFor({ commits: [passed.commits[0]] }), 'No tested commit: b.')
assert.equal(await reasonFor({ commits: [{ repo: 'a', sha: '1', ci: 'failed' }, passed.commits[1]] }), 'CI failed: a.')

// Gate 2 gets the reviewer's own words, and every finding needs a decision.
const finding = { kind: 'problem', repo: 'a', location: 'x.js:1', detail: 'loses data' }
const decision = { id: 1, action: 'rejected', reason: 'cannot happen' }
const review = decisions => ({
  'review all repos': { findings: [finding], notReviewed: 'migrations' },
  'settle review findings': { outcome: 'done', summary: 'settled', decisions },
})
r = await run({ override: review([decision]) })
assert.equal(r.result.outcome, 'ready')
assert.match(r.calls.find(c => c.label === 'settle review findings').prompt, /Not reviewed: migrations/)
assert.deepEqual(r.result.reviews, [{ round: 0, findings: [{ id: 1, ...finding, decision }], notReviewed: 'migrations' }])
r = await run({ override: review([]) })
assert.deepEqual([r.result.outcome, r.result.reason], ['blocked', 'Review findings left without a decision: 1.'])

// Anything blocked or stopped ends the run instead of reaching Gate 2.
r = await run({ override: { 'implement a': { outcome: 'blocked', summary: 'plan is wrong' } } })
assert.deepEqual([r.result.outcome, r.result.reason, r.labels], ['blocked', 'plan is wrong', ['implement a']])
r = await run({ override: { 'settle review findings': { outcome: 'blocked', summary: '', decisions: [] } } })
assert.deepEqual([r.result.outcome, r.labels.at(-1)], ['blocked', 'settle review findings'])
for (const label of [...build, ...cycle]) {
  assert.equal((await run({ override: { [label]: null } })).result.outcome, 'blocked', label)
}

await assert.rejects(script(undefined), /Start it from \/ticket/)
await assert.rejects(run({ input: { repos: [] } }), /Start it from \/ticket/)
await assert.rejects(run({ input: { requirements: [] } }), /Start it from \/ticket/)
console.log('ticket-loop: all checks passed')
