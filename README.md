# Vxture Product Framework

Private source repository for the shared product UI framework and the server-side integration library. PF01 provides local boundary foundations; no framework package is released yet.

The product owns its deployment, credentials, authorization and business data. The framework shares mechanisms, not product authority. The design system remains a separate dependency.

## Status

Both packages remain private at 0.0.0 and cannot be released. PF01 implements strict display contracts, a controlled React provider, a display scope coordinator and a Node-only instance namespace; it does not implement authentication or product screens. No container, listening service, shared credential store or platform grant is created here.

- Frontend: `@vxturestudio/product-framework`
- BFF library: `@vxturestudio/product-framework-server`
- Source and package registry owner: `VXTURESTUDIO` (private)
- Design dependency: `@vxture/design-system` (different registry organization; explicit read access will be required)

Package names are reserved locally in this plan, not published or registered remotely. Product credentials remain in each product deployment.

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
