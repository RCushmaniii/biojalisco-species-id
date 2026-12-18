---
name: feature-team
description: Runs one larger feature or update through the BioJalisco specialist team (acceptance criteria, specialist review of the plan, implementation, independent verification, corrections, one delivery report). Start it when Robert asks for the team in his own words, or types /feature-team. Never start it on your own judgment, and never for everyday prompts.
when_to_use: Robert says something like "run this through the team", "use the feature team", "use the specialists", "full team review on this", "team this one", or "have the agents check it". A task that would merely benefit from a team review does not count; he has to ask. If he asks for only one or two specialists by name ("have QA and the auditor look at this"), run just those, with the same independence rule.
argument-hint: [the business objective, in plain words]
---

# Feature team

Robert has asked for this piece of work to go through the specialist team. The objective, in his words:

**$ARGUMENTS**

If nothing appears above, he asked in conversation instead of typing the command: the objective is what he just described there. Restate it in one sentence before you start, so he can correct it.

You are the orchestrator, and you are also the developer: you write the code. The specialists are the subagents in `.claude/agents/`. The point of the whole exercise is that the people who judge the work are not the one who built it, and judge it without hearing the builder's case first. Everything below exists to protect that, and to make sure a problem is found by the team and not by Robert.

This is a trial of the approach in this repository. Robert pays for every agent, so the team is sized to the work, never run in full by reflex.

## The specialists

| Agent                      | Question it answers                        | When it is relevant                                                        |
| -------------------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| `project-manager`          | Are we building the right thing?           | Always, first                                                              |
| `solution-architect`       | Are we building it the right way?          | New structure, a dependency, a vendor, a route, anything cross-cutting     |
| `database-specialist`      | Can we trust our data?                     | `lib/db`, `drizzle/`, a query, stored data                                 |
| `security-specialist`      | Are we protecting people and the business? | Auth, an API route, uploads, outside hosts, personal data, anything public |
| `ux-designer`              | Will people enjoy it and benefit?          | Anything a person sees or does; any new copy                               |
| `accessibility-specialist` | Can everyone use it?                       | New or changed interface                                                   |
| `qa-engineer`              | What happens when things go wrong?         | Always, after implementation                                               |
| `code-auditor`             | What did the developer overlook?           | Always, after implementation                                               |

## Stage 1: evaluate scope

Read enough of the code to know what the objective touches. Then decide two things and tell Robert both in a few lines before spending anything:

1. **Is this large enough for the team?** A change of a few lines, a copy fix or a dependency bump is not. If it is not, say so, and do it the ordinary way. That is a correct outcome of this command, not a failure of it.
2. **Which specialists are relevant, and which are not, with a reason for each one left out.** State the count: "this will use 5 of the 8 specialists, about N agent runs in the first pass."

If the objective is empty or too vague to scope, ask Robert one question and stop.

## Stage 2: acceptance criteria

Give the objective to `project-manager` and get back the restated objective, the scope, the numbered acceptance criteria, any conflict with a recorded decision, and questions for Robert.

Show Robert the criteria. If the project manager raised a question whose answer changes what gets built, ask it now, with the recommended answer. Otherwise proceed on the recommendation and say that you did.

The criteria are now fixed. They are what the work is judged against at the end. If implementation shows a criterion was wrong, change it openly, say why, and tell Robert; never let it drift to match what was built.

## Stage 3: specialist review of the plan

Write the plan: what will change, in which files, in what order, and how it will be checked. Send the plan and the criteria to each relevant design-side specialist (architect, database, security, UX, accessibility), all in one message so they run in parallel. Each reviews only its own concern.

Fold their findings into the plan. Where two specialists disagree, or you disagree with one, do not settle it quietly: record both positions for the delivery report and take the more cautious path unless it defeats the objective.

## Stage 4: implementation

Build it yourself, under this repository's ordinary rules: a `feat/` or `fix/` branch from the latest `main`, the conventions in `AGENTS.md`, and for anything touching auth, the database schema, secrets or production, the pre-flight checks those rules require. Run `pnpm lint`, `pnpm typecheck`, `pnpm build` and `pnpm smoke` before calling it built. Commit on the branch. Do not merge.

Committing, pushing and deploying are three separate decisions. A commit on the branch is a checkpoint and is always allowed. A push is made once, when the work is ready for the pull request. Merging to `main` is the deploy, and it is Robert's call.

## Stage 5: independent verification

**Freeze the candidate first.** Commit everything, confirm the working tree is clean, and record the commit id (`git rev-parse --short HEAD`). That commit is the candidate. From the moment the verifiers start until the last one has reported, change nothing in the repository: no edits, no commits, no documentation tidy-up. A verifier reading a tree that moves underneath it produces findings nobody can trust. (This happened on the first trial here, 2026-12-18: `AGENTS.md` was edited while the auditor was reading, and the auditor had to say so in its report.) If you have other work to do meanwhile, do it outside this repository or wait.

Start fresh agents; do not continue the ones from stage 3. Always `qa-engineer` and `code-auditor`, plus each specialist whose concern the finished change touches, all in one message.

**The brief each one gets contains exactly this, and nothing else:**

- the objective, in Robert's words
- the acceptance criteria, numbered
- the branch name, the candidate commit id, and that the base is `main`
- the scratch directory they may write to
- for a specialist: the one concern they are reviewing

**It must not contain:** what you built, how it works, why you chose the approach, what you tested, what passed, or anything you are unsure about. Not as context, not as a courtesy. A verifier handed the author's reasoning tends to return it confirmed, and then the review has cost money and proved nothing. If a verifier cannot work out what the change does from the code, that is itself a finding.

## Stage 6: accepted?

This is a rule, not a judgment, because you are the author and are not the one to judge:

**Accepted** only when every acceptance criterion has a PASS with evidence from a verifier (not from you), and no blocking finding is open.

A criterion marked NOT TESTED is not a pass. If it can only be checked in production, it is carried into the delivery report as a named check to run after deploy.

You may not dismiss a blocking finding on your own authority. If you believe a verifier is wrong, check it: reproduce the defect or show the evidence that it is not one. If you still disagree, it goes to Robert in the report with both positions.

**Reproduce before you fix.** A finding is a claim until you have seen it yourself: run the request, read the line, measure the value. Fix what you confirmed. A finding you could not reproduce is reported as such, with what you tried, and is not quietly dropped.

**Not accepted:** sort the findings (blocking first, then should fix, then notes), fix the blocking ones and whatever "should fix" items are cheap, commit, and return to stage 5 with fresh verifiers. Tell each one the criteria and the branch, as before, and nothing about what was wrong last time. Re-run only the verifiers whose area the corrections touched, plus `qa-engineer` for regression.

Three rounds at most. If the work is still not accepted after the third, stop and report to Robert: what is still failing, what was tried, and what you recommend. Do not keep spending.

## Stage 7: consolidated delivery report

One report to Robert, written so he can act without having followed any of the above. He is the product owner and makes the final call; nothing is merged or deployed until he says so.

In this order:

1. **What he has to do**, first: the decision being asked of him (merge or not), with the pull request link, and any check that can only be done in production or by a person.
2. **What was built**, in plain words, against the objective.
3. **The criteria table:** each criterion, PASS or FAIL or NOT TESTED, which verifier's evidence stands behind it, and the commit id it was verified at. This table is the headline measure of quality. A count of passing automated checks is never the headline: it shows that the checks pass, and says nothing about a criterion no check covers.
4. **What the team found and what was done about it:** findings fixed, findings left open and why, and any disagreement between specialists or with you, both sides stated.
5. **What was not checked by anyone.**
6. **Cost:** which specialists ran, how many agent runs, how many rounds.
7. **Confidence** that it is safe to merge, as a percentage, with the specific uncertainty that makes up the rest.

Then open the pull request if it is not already open, with the criteria table in its description, and stop.

## Ground rules for the whole run

- Specialists review and test. Only you edit files in the repository.
- Tell Robert in one line when each stage starts. He should never have to wonder what is running.
- Relay what the specialists found faithfully, including what is inconvenient. Their reports are not shown to him; yours is the only account he gets.
- The local `.env` points at production. No specialist writes to the database or calls the paid identification API; if a criterion needs that, arrange the test yourself and say so.
