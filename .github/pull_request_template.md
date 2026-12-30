## User impact

Describe the change and affected markets.

## Verification

List the checks run, failures and gaps. For stateful changes, include the regression test and what you observed.

- Where did you interrupt the action?
- What survived on return, and what stayed private or was discarded?
- What did a retry persist, and how many times?
- For affected journeys, record the [device checklist](docs/project/RECOVERY.md#physical-devices-before-merge) results for iOS Safari and Android Chrome, including any gaps.

Mark inapplicable checks with a reason. Keep customer data and private evidence out of the PR.

## Release

List dependencies, migration order and rollback steps. Identify any checks that still need Manus.
