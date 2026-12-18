# Echelon Institute project guide

Use this guide when you start work in a new chat, return to a branch or prepare a release with Manus. The repository holds the shared context. A chat can only use changes it can read.

| If you need to know… | Read |
| --- | --- |
| Who we serve and where Echelon is going | [Vision](VISION.md) |
| What to work on next, what is in review and where branches overlap | [Roadmap](ROADMAP.md) |
| What an Echelon page, quiz or interactive model should feel like | [Design](DESIGN.md) |
| Why the product works this way and which rules to check before changing it | [Decisions](DECISIONS.md) |
| How to start, test and hand off work in this repository | [Contributor and agent instructions](../../AGENTS.md) |

## Start another chat

For a tool that does not automatically read repository instructions, copy this and add the task.

> Work in `aybello/echelon-ai-tutor`. Read `AGENTS.md` and `docs/project/ROADMAP.md` on the latest shared branch. Check related open PRs before editing. Use the linked design and decision guides for the parts you touch. Tell me which branch you used, what you verified and what remains.

## Where updates belong

- Record a new priority or a dependency between projects in the [roadmap](ROADMAP.md). Link the authoritative issue or PR. Retire the entry when the work closes.
- Record a durable choice and its reason in [decisions](DECISIONS.md). Link the implementation and mark which earlier choice it replaces. Keep implementation details in code.
- Add a reusable visual pattern or a stronger example to [design](DESIGN.md). Change the [vision](VISION.md) when the audience, direction or expansion order changes.
- Keep temporary experiments and detailed test logs in their working branch or review. Link to a shareable artifact when another person needs it. A local path or private chat transcript will not travel with a Git checkout.

When sources disagree, check the current user request for intent, the relevant revision for implementation, and the serving build plus observed behaviour for production status. Record unresolved differences where the next contributor will find them.
