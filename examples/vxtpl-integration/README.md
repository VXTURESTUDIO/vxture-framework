# Vxtpl product integration candidate

Not an installed product migration and not a publishable package. Imports use the intended published names for type/isolated integration validation only. The production product manifest stays unchanged until approved versions exist.

This directory holds product-owned adapters, not shared framework internals. PostgreSQL CAS uses vxtpl_ai; the application must not run the DDL. Move reviewed SQL to the next product db-init increment and grant only SELECT/INSERT/UPDATE to the product role. Product owns PostgreSQL pool, Prisma mapping, lifecycle, retention, encryption, audit and worker scheduling.

planes.ts requires independent customer/workforce config and authorization accessors. ai-binding.ts revalidates App authority and product AI permissions for every runtime operation; no request body selects identity, product credential or plane. No fallback is provided for missing staff registration.

Remaining integration is explicit: canonical session/display model, real Atlas/Runos dispatch and receipts, server-owned history/drafts, worker/reconciliation policy, published package pinning, Node24 CI/container, Shell/gates/AI frontend replacement, data migration, Figma/HTML and full product design/security acceptance. These adapters do not make those tasks complete.
