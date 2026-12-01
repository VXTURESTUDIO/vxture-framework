# Vxture Framework

Private source repository for App Framework and an independent AI domain framework. App packages implement PF01-PF07 mechanisms and an interactive developer showcase; AI currently provides AF02 pure contracts. No framework package has been released.

The product owns its deployment, credentials, authorization and business data. The framework shares mechanisms, not product authority. The design system remains a separate dependency.

## Status

The two App packages and AI contracts package remain private at 0.0.0 and cannot be released. AI server, transport and UI remain planned. Libraries are embedded in each product; there is no shared credential store or central BFF.

- Frontend: `@vxturestudio/app-framework`
- BFF library: `@vxturestudio/app-framework-server`
- AI pure contracts (AF02, private): `@vxturestudio/ai-framework/contracts`
- Planned AI server: `@vxturestudio/ai-framework-server`
- Source and package registry owner: `VXTURESTUDIO` (private)
- Design dependency: `@vxture/design-system` (different registry organization; explicit read access will be required)

Package names are reserved locally in this plan, not published or registered remotely. Product credentials remain in each product deployment.

See [ownership and dependencies](docs/30-design/90-app-ai-boundaries.md) and [AF00-AF06 batches](docs/70-workplan/30-app-ai-batches.md). Existing source directories and the ProductShell API are intentionally retained. App and AI do not import each other; products compose them through public contracts.

## Development

Node 24 and pnpm 10.30.3:

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm test
pnpm test:packed
pnpm test:browser-boundary
pnpm test:next-consumer
pnpm check:pf01:evidence
```

See [documentation map](docs/00-meta/00-index.md), [architecture](docs/30-design/10-architecture.md), [release approval](docs/50-deployment/10-package-release.md) and [batch plan](docs/70-workplan/10-framework-batches.md).

## Approval status

Publishing is fail-closed. GitHub Free rejected required reviewers for this private repository (HTTP 422), and branch protection is unavailable (HTTP 403). The `package-release` environment exists **without protection** and is not an effective approval gate. The release preflight rejects that state before any publish job receives package-write permission. Retain private visibility; resolve plan support and verify protection before a release.
