export const meta = {
  name: 'ticket-loop',
  description: 'Steps 3 to 5 of /ticket: implement, review, run in the test environment, fix, repeat',
  whenToUse: 'Started by /ticket after its first gate, with args it prepares. Not for direct use.',
  phases: [{ title: 'Implement' }, { title: 'Review' }, { title: 'Test' }, { title: 'Fix' }],
}

const {
  skill, change, branch, releaseOrder, repos, requirements, roundsUsed,
  roundsAllowed = 2, acceptedGaps = [], startAt = 'implement', defect: knownDefect = null,
} = args ?? {}
if (!skill || !change || !branch || !releaseOrder || !Number.isInteger(roundsUsed) || !requirements?.length
  || !repos?.length || !repos.every(r => r.name && r.path && r.base)
  || !['implement', 'review', 'test'].includes(startAt)) {
  throw new Error('ticket-loop has missing or wrong args: see "Who does steps 3 to 5" in the ticket skill. Start it from /ticket.')
}
const reviewSkill = skill.replace('/ticket/SKILL.md', '/code-review/SKILL.md')

const text = { type: 'string' }
const object = properties => ({ type: 'object', properties, required: Object.keys(properties) })
const list = properties => ({ type: 'array', items: object(properties) })

const STEP = object({ outcome: { enum: ['done', 'blocked'] }, summary: text })
const REVIEW = object({
  findings: list({ kind: { enum: ['problem', 'cut'] }, repo: text, location: text, detail: text }),
  notReviewed: text,
})
const SETTLED = object({
  ...STEP.properties,
  decisions: list({ id: { type: 'integer' }, action: { enum: ['fixed', 'rejected'] }, reason: text }),
})
const TEST = object({
  outcome: { enum: ['passed', 'defect', 'blocked'] },
  summary: text,
  environment: text,
  commits: list({ repo: text, sha: text, ci: { enum: ['passed', 'failed', 'not run'] } }),
  results: list({ requirement: text, result: { enum: ['pass', 'fail', 'unproven'] }, evidence: text }),
})

const context = `Ticket skill: ${skill}
OpenSpec change: ${change}, in openspec/changes/ of each worktree
Branch: ${branch}
Worktrees, in dependency order:
${repos.map(r => `- ${r.name}: ${r.path} (base branch: ${r.base})`).join('\n')}`

let round = roundsUsed
let test = null
const reviews = []
const history = []
const finish = (outcome, reason) => ({ outcome, reason, roundsUsed: round, test, reviews, history })

const step = async (phase, label, task, schema = STEP, agentType = 'toolchain:ticket-implementer') => {
  const result = await agent(`${context}\n\nYour step: ${task}`, { phase, label, schema, agentType })
    ?? { outcome: 'blocked', summary: 'The agent was stopped or failed before it returned a result.' }
  history.push({ step: label, outcome: result.outcome, summary: result.summary })
  return result
}

// The reason a "passed" report cannot be trusted, or null. Agents report; this decides.
const gapIn = ({ commits, results }) => {
  const proven = id => {
    const found = results.filter(r => r.requirement === id)
    return found.length > 0
      && found.every(r => r.result === 'pass' || (r.result === 'unproven' && acceptedGaps.includes(id)))
  }
  const untested = repos.filter(r => !commits.some(c => c.repo === r.name && c.sha)).map(r => r.name)
  const failedCi = commits.filter(c => c.ci === 'failed').map(c => c.repo)
  const failed = results.filter(r => r.result === 'fail').map(r => r.requirement)
  const unproven = requirements.filter(id => !proven(id) && !failed.includes(id))
  return [
    untested.length && `No tested commit: ${untested.join(', ')}.`,
    failedCi.length && `CI failed: ${failedCi.join(', ')}.`,
    failed.length && `Failed: ${failed.join(', ')}.`,
    unproven.length && `Not proven: ${unproven.join(', ')}.`,
  ].filter(Boolean).join(' ') || null
}

// Step 4. Returns why the change cannot go on to the test run, or null.
const reviewChange = async () => {
  const review = await agent(`Review this change.

Diffs, one per repo:
${repos.map(r => `- ${r.name}: git -C ${r.path} diff origin/${r.base}...HEAD`).join('\n')}

Requirements: openspec/changes/${change}/ in each of those folders.
Release order: ${releaseOrder}

You are the reviewer that section "2. Review" of ${reviewSkill} describes. Make the checks it lists, then its separate pass for over-engineering. The openspec/ folder is the approved plan: check the code against it, and leave it out of the cuts.`,
  { phase: 'Review', label: 'review all repos', schema: REVIEW, agentType: 'toolchain:code-reviewer' })
  if (!review) return 'The reviewer was stopped or failed, so the change is not reviewed.'

  // Kept as the reviewer wrote them: the implementer settles findings on its own code, so Gate 2 must see both sides.
  const findings = review.findings.map((finding, i) => ({ id: i + 1, ...finding, decision: null }))
  reviews.push({ round, findings, notReviewed: review.notReviewed })
  log(`Review: ${findings.length} finding(s)`)

  const settled = await step('Review', 'settle review findings',
    `"4. Review". The review itself is done. Confirm each finding below in the code, as section "3. Confirm" of ${reviewSkill} says, then do the rest of the step, including the review task and the commit, even if there are no findings. Return a decision for every finding id.

Findings: ${JSON.stringify(findings.map(({ decision, ...finding }) => finding))}
Not reviewed: ${review.notReviewed}`, SETTLED)
  for (const finding of findings) {
    finding.decision = settled.decisions?.find(d => d.id === finding.id) ?? null
  }
  if (settled.outcome !== 'done') return settled.summary || 'Settling the review findings was blocked without a reason.'
  const undecided = findings.filter(f => !f.decision).map(f => f.id)
  if (undecided.length) return `Review findings left without a decision: ${undecided.join(', ')}.`
  return null
}

let defect = knownDefect
let reviewed = !defect && startAt === 'test'
if (!defect && startAt === 'implement') {
  for (const repo of repos) {
    const built = await step('Implement', `implement ${repo.name}`,
      `"3. Implement", for ${repo.name} only. Leave the review tasks unticked. If every other task is already ticked and committed, return "done".`)
    if (built.outcome !== 'done') return finish('blocked', built.summary)
  }
}

while (true) {
  if (defect) {
    if (round >= roundsAllowed) return finish('out of rounds', defect)
    round++
    const fixed = await step('Fix', `fix round ${round}`,
      `fix round ${round}, as the end of "5. Test environment" describes it, up to the commit of the fix. Leave its review task unticked: the review and the environment run follow as separate steps.

Defect: ${defect}`)
    if (fixed.outcome !== 'done') return finish('blocked', fixed.summary)
  }

  if (!reviewed) {
    const problem = await reviewChange()
    if (problem) return finish('blocked', problem)
  }
  reviewed = false

  test = await step('Test', 'run in test environment',
    `"5. Test environment". Report on each of these requirement ids: ${requirements.join(', ')}`,
    TEST, 'toolchain:ticket-tester')
  if (test.outcome === 'blocked') return finish('blocked', test.summary)
  if (test.outcome === 'passed') {
    const gap = gapIn(test)
    return gap ? finish('blocked', gap) : finish('ready', test.summary)
  }
  defect = test.summary
}
