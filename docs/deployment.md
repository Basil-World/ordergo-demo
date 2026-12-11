# Deploying Taalbe to production

Taalbe has two halves that are deployed separately:

- **Convex** (`convex/`): database, functions, auth. One deployment per environment.
- **Next.js** (`src/`): the website. Hosted on Vercel (or any Node host).

Keep at least two Convex deployments and never point production at the dev one:

| Environment | Convex deployment | Next.js |
| --- | --- | --- |
| Development | your dev deployment (`npx convex dev`) | `pnpm dev` on localhost |
| Production | the project's **production** deployment | Vercel production |

## 1. One-time setup

### Rotate the auth secret

`noel.env` (with `BETTER_AUTH_SECRET`) was committed to the repository in the past, so treat that value as public. Use a new secret for every deployment:

```bash
openssl rand -base64 32
```

### Email (Resend)

Verification and password-reset emails go through [Resend](https://resend.com).

1. Create an account and verify the domain you will send from (DNS records).
2. Create an API key.

Without `RESEND_API_KEY` no emails are sent and nobody can confirm their email, so production sign-up will not work.

### Google sign-in (optional)

1. In Google Cloud Console create an OAuth client (type "Web application").
2. Authorized redirect URI: `https://<your-site>/api/auth/callback/google`
3. Keep the client ID and secret for step 2.

### Error reporting (optional)

Create a Sentry project (platform: Next.js) and copy its DSN. For errors inside Convex functions, connect Sentry in the Convex dashboard under **Settings -> Integrations** (needs a paid Convex plan).

## 2. Convex production variables

Set these on the **production** deployment (`--prod`), from the repository root:

```bash
npx convex env set --prod SITE_URL https://<your-site>
npx convex env set --prod BETTER_AUTH_SECRET <new secret>
npx convex env set --prod AUTH_PROXY_SECRET <openssl rand -hex 24>
npx convex env set --prod RESEND_API_KEY re_...
npx convex env set --prod EMAIL_FROM "Taalbe <no-reply@your-domain.com>"
# optional
npx convex env set --prod GOOGLE_CLIENT_ID ...
npx convex env set --prod GOOGLE_CLIENT_SECRET ...
npx convex env set --prod DEFAULT_TIME_ZONE Asia/Kolkata
```

Check with `npx convex env list --prod`.

## 3. Vercel project

1. Import the GitHub repository into Vercel.
2. **Build command:** `npx convex deploy --cmd 'pnpm build'`
   This deploys the Convex functions to production first, then builds the site with `NEXT_PUBLIC_CONVEX_URL` filled in automatically.
3. **Environment variables** (Production):

| Name | Value |
| --- | --- |
| `CONVEX_DEPLOY_KEY` | Convex dashboard -> production deployment -> Settings -> Deploy keys |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | `https://<production-deployment>.convex.site` |
| `AUTH_PROXY_SECRET` | same value as on Convex |
| `NEXT_PUBLIC_GOOGLE_SIGN_IN` | `true` only if Google is configured |
| `NEXT_PUBLIC_SENTRY_DSN` | optional |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | `production` (optional) |
| `SUPER_ADMIN_EMAIL` | the super admin account `/superadmin` signs in to (one of the emails in `super-admin.ts`) |


4. Add your domain in Vercel and make sure `SITE_URL` on Convex matches it exactly (including `https://`).

## 4. First sign-in

1. Open `https://<your-site>/signup` and create an account with the email you set as `SUPER_ADMIN_EMAIL` (it must be one of the emails in `super-admin.ts`). Use a long, unique password: it is the only thing `/superadmin` asks for. Confirm the email from your inbox.
2. Open `https://<your-site>/superadmin`, enter that password, and you land on the cafe list as super admin. Create each restaurant, choose its plan and enter its owner's email.
3. Owners sign up the same way, then add managers and staff on the Staff page. Staff can only create an account after they have been added.

If you are moving data from an older deployment, run the migrations once:

```bash
npx convex run --prod functions/manage/migrations:migrateStaffRoles
npx convex run --prod functions/manage/migrations:migrateToFeatures
```

### Features and pricing

- Each cafe's features are ticked by a super admin in the Add / Edit restaurant dialog on `/manage` (plans: Basic, Elite, Business). Only ticked features are available to that cafe; removing one hides it but keeps its data.
- Prices are set on `/manage` -> **Pricing** (base price plus a monthly price per feature). The dialog shows each cafe's monthly total. Owners see their features on Settings -> Your plan, not the prices.

### Super admin password

- `/superadmin` asks only for the password of the `SUPER_ADMIN_EMAIL` account. Wrong passwords count towards the normal sign-in limit (10 a minute per visitor).
- To change it, use **Forgot password** on `/login` with that email; the reset signs out every other session.
- Super admins can also sign in on `/login` with email and password.

## 5. Every release

- Pull requests run lint, typecheck, unit tests and a build (`.github/workflows/ci.yml`).
- Every push to `main` (anyone's merge) runs the checks, then the `deploy` job in `ci.yml` deploys to the Vercel project `taalbe` with the Vercel CLI. It needs the repository secrets `VERCEL_TOKEN` (a token of the Vercel account owner), `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`. This is needed because Vercel Hobby blocks Git deploys of commits by people outside the Vercel account; `vercel.json` turns off Vercel's own Git deploys of `main` so they do not show as stuck checks.
- Schema changes must be backwards compatible with the data already in production; Convex refuses a deploy whose schema does not match existing documents.

## Scripts that change data

These are internal Convex functions; only someone with deploy access can run them, and never on production unless you mean it:

| Command | What it does |
| --- | --- |
| `npx convex run functions/manage/reset:resetEverything` | **deletes all data and accounts** |
