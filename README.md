# RepairTrail

Phase 1 HVAC MVP built on Next.js + Auth0 + Prisma + Postgres.

## What this MVP includes

- Technician login and role-aware dashboard
- Admin job creation and technician assignment
- Property profile creation and history tracking
- Job workspace for:
  - status updates
  - part/material logging with barcode field support
  - photo URL attachments
  - technician notes
- Property part/material library with serial/warranty/install dates
- Admin overview dashboard for company-level activity

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Configure env vars in `.env` / `.env.local`:

- `DATABASE_URL`
- Auth0 values expected by `@auth0/nextjs-auth0`

3. Run migrations:

```bash
npx prisma migrate dev
```

4. Start app:

```bash
npm run dev
```

## Key routes

- `/` role-based dashboard
- `/choose-role` role selector
- `/jobs/new` admin job creation
- `/jobs/[jobId]` job workspace
- `/properties/[propertyId]` property history + part library
- `/admin` company admin overview
