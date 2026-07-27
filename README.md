# AlMorshedy Marketing ERP (AME) — Marketing Packages Module

Enterprise marketing-packages module built with Next.js 15 (App Router), React 19,
TypeScript, Tailwind + shadcn/ui, Supabase, and next-intl. Bilingual Arabic (RTL) /
English (LTR) throughout, with no hardcoded UI text.

## Core domain concept

Packages are **templates**, not fixed products. A campaign is created by deep-cloning a
template so the original is never mutated. Every quantity, cost, and price is editable and
every financial value recalculates automatically. Assets can be distributed across branches
with remaining-quantity validation.

## Architecture (Clean Architecture / DDD)

```
src/
  domain/marketing-packages/         entities, value objects, pricing-calculator (pure, tested)
  application/marketing-packages/    use-cases (Zod-validated) + repository ports
  infrastructure/marketing-packages/ Supabase + in-memory repository adapters, mappers, factory
  actions/marketing-packages/        Server Actions: role checks + audit-log writes
  app/[locale]/(dashboard)/...       routes (RTL/LTR)
  components/marketing-packages/     catalog + template UI
  i18n/, messages/{en,ar}.json       next-intl
```

The pricing engine (`domain/.../services/pricing-calculator.ts`) is the single source of
truth. It runs client-side for live recalculation, server-side on save, and is mirrored by
Postgres generated columns in the migrations so exports/reports never drift.

## Running

```bash
npm install
cp .env.example .env.local   # optional — leave Supabase vars blank for the in-memory dev store
npm run dev                  # http://localhost:3000  -> redirects to /en/marketing-packages
```

With no Supabase env vars set, the app runs against a seeded in-memory store (24 catalog
assets, 3 branches, admin dev actor) so the whole module works end-to-end without a database.

### Using a real Supabase project

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
2. Apply migrations: `supabase db push` (or `supabase start` for a local stack).
3. `supabase/seed.sql` seeds branches + the master assets catalog.

Roles live in `profiles.role` (`admin` | `sales_manager` | `sales_rep`). RLS restricts
template/catalog writes to admin/manager; cost-field edits are enforced again by trigger.

## Quality gates

```bash
npm test        # domain unit tests (spec worked examples: bags, receipts, branch math)
npm run lint
npm run build
```

## Implemented in this pass

- Master Assets Catalog: full CRUD, search/filter/sort, bilingual
- Package Templates: list (search/filter/sort/CSV export/print/duplicate) + tabbed editor
- Package Items: dynamic table with live per-row + package-total recalculation
- Branch Distribution: per-item allocation with remaining/over-allocation validation
- Server Actions with role checks + audit logging; deep-clone duplication

## Designed-for, not yet built (next passes)

Campaign creation from templates, standalone (non-package) sales, realtime dashboard/KPIs,
audit-log viewer UI, PDF print layouts. Schema tables for campaigns and audit logs already
exist in the migrations.
