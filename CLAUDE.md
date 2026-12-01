# Working agreement

- Every batch delivery or blocked handoff must report: batch ID and status; completed scope; actual validation with exact SHA/CI/artifact references; remaining tasks in this batch; remaining execution batches and their count; blockers and the next step. Use docs/70-workplan/34-progress-and-reporting.md as the current cross-plan ledger. Do not equate implementation, engineering verification, human approval, publication or product adoption. Do not decrement the remaining count for a partial delivery or hide unresolved earlier obligations. Keep failed attempts and unverified items explicit. No invented percentages or implicit authorization for the next AF batch.

- This is a private library workspace, not a deployable product or central BFF.
- Frontend and server code have distinct package boundaries. The product hosts the BFF and owns its configuration, secrets, storage and authorization.
- Share protocol mechanisms, never product identity or permission. No secrets in source, logs, tarballs, examples or browser DTOs.
- Names in the VXTURESTUDIO registry use `@vxturestudio/`; do not assume the separate `@vxture/` scope can be published with this repository's token.
- Branch from current origin/main using codex/ names. PR, checks, human review, squash merge, then fast-forward local main. Never force-reset another checkout or rewrite unrelated branches.
- Bootstrap main contained only README because no PR target existed. All substantive changes use a PR.
- Release packages only from a reviewed main commit via the approved workflow. No automatic publish on merge or tag. Missing branch/environment protection is a hard failure.
- Only a human may approve the release. Agent authorization to prepare/trigger a release is not authorization to approve it.
- The current Free plan cannot enforce the desired private-repository protections. Report the blocker; do not make the repo public or substitute a text flag for review.
- Run pnpm check and pnpm test. Package readiness intentionally fails until implementation, packed consumers, isolation checks, Figma and vxtpl evidence are complete.
- Keep source/config/root metadata ASCII. Number docs under the platform decade taxonomy; Chinese documentation is permitted in docs/.
- The user explicitly authorized PF01 on 2026-12-01 despite the recorded PF00 external blockers. Scope: package boundaries, pure contracts, local fixtures and packed consumers only. No live authentication, platform credentials, UI screens or publication. PF01 uses a stacked PR against the unmerged PF00 branch; do not merge either without the required human review.
- The user subsequently authorized continuous PF02-PF09 implementation until an actual blocker. This supersedes the per-batch confirmation requirement. Keep separate reviewable changes and all security, evidence, human-review and release gates; authorization to implement does not waive them.
