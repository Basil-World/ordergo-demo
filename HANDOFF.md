# Continue OrderGo work — handoff prompt

Paste everything below the line into Claude Code on the new account.

---

I'm continuing work on OrderGo (https://github.com/Basil-World/ordergo-demo), a restaurant ordering app: Next.js 16 App Router + React 19 + Convex + Better Auth (`@convex-dev/better-auth`), pnpm, TypeScript strict. Read AGENTS.md first (no emojis or gradients in new UI code, Lucide icons).

Check out branch `chore/upgrade-deps` (4 commits ahead of `main`, not merged yet):

1. `631cce7 chore: upgrade dependencies to latest` — Next 16.4, React 19.3, Convex 1.51, better-auth 1.7.29, `@convex-dev/better-auth` 0.13.1, ESLint 9 flat config, `strict: true`.
2. `84a55d6 feat: owner/manager role hierarchy with per-role access` — Super admin (devs in `super-admin.ts`) creates shops only -> Owner (restaurants.ownerEmail) -> Manager -> Cashier / Waiter / Kitchen / Cleaner. Shared rules in `convex/lib/roles.ts` (`can`, `canManageRole`, `canSetOrderStatus`, `homePage`); server checks in `convex/functions/permissions.ts` (`requireCapability`, `requireCanManageRole`); client gating via `src/hooks/use-shop-role.ts` and `src/components/role-gate.tsx`. New cleaner board at `src/app/(staff-ops)/cleaning`. Only the Owner manages managers. Migration `convex/functions/manage/migrations.ts` (`migrateStaffRoles`) turns legacy `admin` -> `manager`, `staff` -> `waiter`.
3. `407d6a7 feat(qr): redesign customer QR ordering screens` — dark menu, white "My Order" sheet, restyled order-tracking page under `src/app/qr/[restaurantId]/[tableId]/`.
4. `d20d8ca docs: Next.js agent rules block`.

Important: `convex/_generated/api.d.ts` was hand-edited because the previous machine had no Convex access. Running `npx convex dev` will regenerate it — that is expected; commit the regenerated output.

KNOWN BLOCKER — Google sign-in loops back to /login:
The Convex deployment still runs the OLD backend (adapter 0.10 / better-auth 1.4), which returns cookies in a `Set-Better-Auth-Cookie` header. The upgraded Next handler (adapter 0.13) doesn't translate that, so no session cookie is ever set. Fix: deploy the new backend, then migrate:

```
pnpm install
npx convex dev            # log in to the Convex team that owns the deployment in noel.env / .env.local
npx convex run functions/manage/migrations:migrateStaffRoles
pnpm dev
```

Then sign in with Google on http://localhost:3000, open /manage as a super admin and assign an Owner email to each shop. If the production site shares this Convex deployment, deploy the frontend (this branch) at the same time, or prod breaks the same way in reverse.

Open follow-ups (not started):
- `noel.env` with `BETTER_AUTH_SECRET` is committed to the public repo since the initial commit — rotate the secret, `git rm --cached noel.env`, add it to `.gitignore`.
- Public reset/seed Convex actions should be locked to super admins.
- `.windsurf/rules/role-system.md` describes the old roles; update or delete it.
- Pre-existing lint errors outside the touched files.
- Open a PR from `chore/upgrade-deps` into `main` once sign-in works.

First task: get me through the Convex deploy and confirm Google sign-in works end to end.

## Convex setup on a new machine

The Convex CLI reads `.env.local`, not `noel.env`. Logging in (`npx convex login`) opens a browser, so the user runs it themselves.

Path A — the user can log into the Convex account that owns the existing deployment (keeps all data):

```
pnpm install
cp noel.env .env.local
npx convex login
npx convex dev
```

Path B — fresh Convex project under a new account (empty database):

```
pnpm install
npx convex login
npx convex dev --configure=new      # creates the project and writes .env.local
npx convex env set SITE_URL http://localhost:3000
npx convex env set BETTER_AUTH_SECRET <run: openssl rand -base64 32>
npx convex env set GOOGLE_CLIENT_ID <from Google Cloud console>
npx convex env set GOOGLE_CLIENT_SECRET <from Google Cloud console>
```

Then add `NEXT_PUBLIC_CONVEX_SITE_URL` to `.env.local` (same as `NEXT_PUBLIC_CONVEX_URL` but ending in `.convex.site`). In the Google Cloud console OAuth client, add the authorized redirect URI `http://localhost:3000/api/auth/callback/google`. Make sure the user's email is in `super-admin.ts`, then sign in and create a shop on `/manage`.

Both paths: keep `npx convex dev` running in one terminal, run `pnpm dev` in another, then `npx convex run functions/manage/migrations:migrateStaffRoles` (Path A only matters; harmless on B).
