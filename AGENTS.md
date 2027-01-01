# Working on Echelon Institute

Echelon helps operators prepare for certification and practise workplace decisions. Start with the [project guide](docs/project/README.md). It connects the product direction, current work, design examples and decisions. These instructions apply to this repository.

## Working defaults for every task

Read and apply the [delivery playbook](docs/project/DELIVERY.md) without waiting for the owner to request it. Scale these defaults to the work.

- Define the customer outcome and what will prove it. Check existing work first and surface important risks or opportunities proactively.
- Split independent work across available agents when useful. Assign clear ownership, use an independent review for consequential changes and have one lead verify the combined result.
- Continue through the agreed scope without requesting routine batch approvals. Work around blockers where possible and respect explicit stopping points.
- Trace defects across shared code and affected courses. Add regression coverage and test the actual user journey. For course work, review the content and simulate exam draws as applicable.
- Test how stateful changes recover from interruptions. Add a regression that stops the action mid-flow, resumes it and verifies the saved outcome, identity and write count. Follow [Interruption and recovery](docs/project/DELIVERY.md#interruption-and-recovery) and run `pnpm test:recovery` for shared recovery changes.
- Distinguish local tests, pushed work, merged code, deployment and live verification. Leave merging and deployment to Manus unless the owner directs otherwise.

## Start a task

1. Read the [roadmap](docs/project/ROADMAP.md) for related work. Check the [open pull requests](https://github.com/aybello/echelon-ai-tutor/pulls) and [issues](https://github.com/aybello/echelon-ai-tutor/issues) for newer evidence. A different chat may already be editing the feature.
2. Check your working copy with `git status --short --branch`, `git remote` and `git log -1 --oneline`. Fetch the relevant remote refs when available. Verify the base and head of any PR you are continuing.
3. For independent work, use a focused branch from the current base. For a shared feature, start from the latest requested branch, preserve existing commits and coordinate overlapping files. Use a separate worktree if the current checkout holds someone else's edits. Never overwrite another contributor's branch to resolve a race.
4. Read the relevant [decisions](docs/project/DECISIONS.md) and [design guide](docs/project/DESIGN.md). Follow current code and tests for implemented behaviour. Flag any mismatch with the requested outcome. Historical plans, examples and earlier approvals do not authorize new actions.

## Find the implementation

| Task | Start here |
| --- | --- |
| Routing, regional audiences and language | [App routes](client/src/App.tsx), [site policy](shared/sitePolicy.ts), [site language](client/src/lib/siteLanguage.tsx) |
| Study, tutor and question content | [Trades](shared/trades.ts), [course registry](shared/courseRegistry.ts), [course onboarding](docs/course-suite-onboarding.md), [question governance](server/questionGovernance.ts) |
| Purchases, team access and pricing | [Commercial availability](server/commercialAvailability.ts), [products](shared/products.ts), [team pricing](shared/teamPricing.ts) |
| Interface, equipment and accessibility | [Design references and checks](docs/project/DESIGN.md) |
| Platform and US sales | [Architecture reference](ARCHITECTURE.md), [US sales design](architecture.md), [US requirements](requirements.md). The first two filenames differ only by case. |
| Verification and publication | [Safe test setup](docs/test-safety.md), [release gate](docs/production-release-gate.md), [build identity](docs/build-release-verification.md) |

## Check the change

Use [package.json](package.json) for the supported Node and pnpm versions. In a development checkout with dependencies installed, this example exercises the visual contract without inheriting service credentials.

```sh
env -i PATH="$PATH" HOME=/tmp NODE_ENV=test node --require ./scripts/test-safety.cjs ./node_modules/vitest/vitest.mjs run client/src/lib/siteVisualIdentity.test.ts
```

Choose tests for the behaviour you changed. Keep the safety preload first for Vitest and Playwright. Follow the test guide for disposable databases and browser fixtures. For an application change, check types with `pnpm check` and exercise the affected routes. Report what actually ran, including failures and gaps. For documentation, check paths, links, factual claims and `git diff --check`.

Use synthetic examples. Keep credentials, production exports, learner records, eligibility lists, correspondence and private review material out of commits, screenshots and PR descriptions. See the [privacy check](scripts/privacyGuard.mjs).

## Hand off work

Respect the requested stopping point. If the owner asks for a preview first, share a working preview and hold the push. When asked to push, verify the remote commit and PR. Keep merge, Manus deployment, live data changes and outreach separate and within the authorized scope. A merged change can still be absent from production.

Update the applicable guide when a durable decision, design pattern or priority changes. Use the issue or PR for day-to-day progress. Leave a short handoff in the requested work product or chat so another contributor can resume.

```text
Goal and scope
Branch, commit and PR or local-only status
What changed and which files overlap other work
Checks run, evidence and remaining gaps
Deployment state and next concrete action
```
