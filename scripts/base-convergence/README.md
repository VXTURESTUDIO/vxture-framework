# DS/Base convergence CI scope

The Base UI candidate deliberately removes DS APIs that the installed 17.0.0 cannot provide. The branch-specific `base-convergence` job compiles against a pinned DS commit in an isolated directory and runs the complete source suite, migrated React suite, seven actual `pnpm pack` tarballs and a production Next consumer. It never changes the formal registry dependency to a local path.

The existing quality-gate and AF03 jobs remain active for all other branches. Their historical migration inputs remain pinned. They are not evidence that this new candidate passed live platform/Redis/browser product adoption. Those extended obligations remain open under AF03/AF06/PF08/PF09; this change does not set release readiness or bypass human approval.

`DS_CANDIDATE_ROOT` is required while the major is unpublished. After the reviewed DS release, a separate dependency update must replace candidate verification with normal registry consumption and run the full product acceptance pipeline.
