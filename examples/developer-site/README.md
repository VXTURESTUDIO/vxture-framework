# Developer showcase

Run from the repository root after installing the pinned workspace dependencies:

```sh
pnpm dev:showcase
# http://127.0.0.1:4117/
```

Production preview: `pnpm build:showcase`, then `pnpm start:showcase`.
Browser acceptance: `pnpm test:showcase`.

This example resolves the framework's built dist entries and DS17 from this
workspace. It is not a packed-consumer acceptance substitute. Existing packed
checks remain independent and mandatory. No new dependency or service is required.
AI GIF/PNG assets are copied from the installed DS during preparation; the logo
is the existing vxtpl product mark.

Routes: `/overview`, `/shell`, `/gates`, `/resources`, `/writes`, `/integration`.
The workforce counterparts use `/operations/` as their prefix. All routes can be
opened directly and refreshed. The displayed plane is sample context, not a
production role switch.

The site composes actual ProductShell, GateCard/Page/Recovery, ResourcePanel,
HistoryPanel and DS controls. Custom CSS is limited to demonstration-page layout,
responsive grids and code examples. It does not override DS control internals.

Staff command examples use the actual browser coordinator with an in-memory
transport. This transport never leaves the browser or authorizes a real user.
Scenario results, revisions and event rows reset when changing scenario/page.
No credentials, platform writes or production authorization are present. The page
is a developer guide, not a deployed product or a BFF service.
