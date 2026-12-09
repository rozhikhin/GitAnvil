# OpenSpec Agent Protocol for GitAnvil

1. **Specs are Source of Truth**: Canonical system behavior lives in `openspec/specs/<capability>/spec.md`.
2. **Delta Changes**: Propose new capabilities or modifications in `openspec/changes/<id>-<slug>/` with:
   - `.openspec.yaml`
   - `proposal.md`
   - `design.md`
   - `tasks.md`
   - `specs/<capability>/spec.md` using `## ADDED Requirements`, `## MODIFIED Requirements`, or `## REMOVED Requirements`.
3. **Requirement Format**: Every requirement MUST use RFC 2119 (`SHALL` / `MUST`) and at least one `#### Scenario:` block with `- **GIVEN**`, `- **WHEN**`, `- **THEN**`.
4. **TDD Execution**: Write failing tests matching the `GIVEN / WHEN / THEN` scenarios before implementing domain, adapter, or UI code.
5. **Validation**: Always run `npm run openspec:validate` before archiving or completing a change.
