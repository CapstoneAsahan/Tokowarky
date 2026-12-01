# Repository notes

- This is a single Next.js App Router application: pages and API handlers are in `src/app`; shared auth, RBAC, audit, and Prisma helpers are in `src/lib`.
- Prisma connects to PostgreSQL using `DATABASE_URL` and `DIRECT_URL`; schema is `prisma/schema.prisma`. Run `npm run db:generate` after schema/client changes.
- `npm run db:pull` introspects the configured database and updates the Prisma schema; run only when intentionally syncing from that database.
- Auth uses NextAuth JWT sessions and `AUTH_SECRET`. Middleware gates pages/API requests; preserve endpoint-level role checks with `requireApiAuth` where needed.
- Zod is v4; validation messages are in `parsed.error.issues` (not `.errors`).
- Commands in `package.json`: `npm run dev`, `npm run build`, `npm run lint`, `npm run db:pull`, `npm run db:generate`, `npm run db:backup`. No test or typecheck script is defined.
- `npm run db:backup` accesses the configured database via `scripts/backup-db.ts`; database credentials must be available in the environment.
