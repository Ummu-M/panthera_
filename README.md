# Panthera Rover Crew Portal

The web portal for the Kenyatta University Panthera Rover Scout Crew. It supports student registration and approval, member resources, crew operations, and role-based administration.

## At a glance

- **Members:** register, sign in, manage a profile, view events, track badge progress, and configure notifications.
- **Crew leaders:** browse the crew directory and use role-specific workspaces; application approval and role assignment are restricted to system administrators.
- **System administrators:** manage users and roles, membership approvals, badges, gallery, inventory, treasury records, and notifications.
- **Technology:** Next.js 16, React 19, NextAuth, Prisma 5, and PostgreSQL.
- **Authentication:** members register with a verified `@students.ku.ac.ke` Google account; the exact configured administrator email is also allowed. Linked accounts can sign in with username or email and password, or continue with Google.
- **No paid auth add-on, SMS OTP, or SMTP password-reset flow is used.** Optional event announcement emails can use Gmail SMTP; they are not required for authentication or password recovery.

## Requirements

- Node.js **20.9 or newer** (required by the installed Next.js version)
- npm
- A PostgreSQL database
- Google OAuth credentials (required for registration and Google sign-in)

## Local setup

### 1. Install packages

From the repository root:

```bash
npm install
```

### 2. Configure environment variables

Create a private `.env` file in the repository root. Start with `.env.example` and set values for your environment:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
DIRECT_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
NEXTAUTH_SECRET="a-long-random-secret"
NEXTAUTH_URL="http://localhost:3000"

GOOGLE_CLIENT_ID="your-google-client-id"
GOOGLE_CLIENT_SECRET="your-google-client-secret"
ADMIN_EMAIL="your-admin-email@example.com"
CREW_INVITE_CODE=""

VAPID_PUBLIC_KEY=""
VAPID_PRIVATE_KEY=""
VAPID_SUBJECT="mailto:crew@example.com"

# Optional event announcement email only (not used for sign-in or password recovery)
GMAIL_USER=""
GMAIL_APP_PASSWORD=""
```

| Variable | Required for | Notes |
| --- | --- | --- |
| `DATABASE_URL` | App and Prisma | PostgreSQL connection used by the app. |
| `DIRECT_URL` | Prisma database commands | Direct/session connection for schema changes. |
| `NEXTAUTH_SECRET` | Authentication | Use a long, unique secret. |
| `NEXTAUTH_URL` | Authentication | Set to the deployed site URL in production. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in and registration | Configure the callback URL as `<NEXTAUTH_URL>/api/auth/callback/google`. |
| `ADMIN_EMAIL` | Admin bootstrap | Email address assigned the `SYSTEM_ADMIN` role; it must match the Google account email to link both sign-in methods. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional browser push | Generate keys with `npx web-push generate-vapid-keys`. Push requires HTTPS in production. |
| `CREW_INVITE_CODE` | Optional onboarding shortcut | A matching passcode approves an application immediately; omit it to require leader approval. |
| `KU_EMAIL_DOMAINS` | Admin-managed member validation | Comma-separated KU domains for administrator-managed member entry. Public Google registration still requires `@students.ku.ac.ke` (except the exact `ADMIN_EMAIL`). |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Optional event emails | Gmail account and app password for event announcements. Not needed for login, onboarding, notifications inbox, or password updates. |

Never commit `.env` or share its contents. Restart the dev server after changing environment variables.

### Database location and access

The app connects to PostgreSQL through Prisma. The example connection strings in `.env.example` point to a Supabase-hosted PostgreSQL database; the app does **not** use Supabase Auth or Supabase Storage. To find the real database host and connection strings, sign in to the crew's Supabase project and open **Connect** or **Project Settings → Database**. Use the pooler connection for the runtime `DATABASE_URL` when appropriate and the direct connection for Prisma schema commands as configured by your project. Never put either URL in browser code or commit it to GitHub.

The Supabase **Table Editor** and **SQL Editor** can be used to inspect data if your Supabase account has the required project permissions. Local development uses the values in `.env.local`; deployment uses the server-side environment-variable settings of the hosting provider. The project can use another PostgreSQL provider if both URLs and database settings are adjusted.

The code does not require paid authentication, SMS, or email-reset services. Actual costs and free-tier limits depend on the Supabase, hosting, Google OAuth, and optional Gmail accounts and their usage; verify those provider plans separately.

## Architecture

- **Frontend:** Next.js App Router pages and React components live in `app/`; shared navigation and page styling use `app/components/`, `app/globals.css`, and `lib/theme.ts`.
- **Backend:** Next.js Route Handlers and Pages API routes run server-side. Zod schemas validate important registration and API inputs.
- **Authentication:** NextAuth v4 provides Google OAuth and username/email credentials. `MemberCredential.passwordHash` stores bcrypt hashes; the app does not store raw passwords. `proxy.ts` applies route redirects, and API handlers also enforce role permissions.
- **Database:** Prisma 5 connects to PostgreSQL using `DATABASE_URL` and `DIRECT_URL`. Prisma CLI currently loads the root `schema.prisma` by default; `prisma/schema.prisma` is a duplicate and should remain in sync.
- **Optional integrations:** Web Push uses browser subscriptions and VAPID keys. Nodemailer can send optional event announcement emails over Gmail SMTP. The treasury is a record-keeping ledger and does not process payments.
- **Legacy code:** `src/App.jsx` and `server/` are not started by `npm run dev`; the active application is Next.js.

### 3. Generate Prisma Client and prepare the database

Review the schema changes and confirm the database URL points to the intended database before applying them:

```bash
npx prisma generate
npx prisma db push
```

The project currently uses `prisma db push` and does not have an established Prisma migration history. Do not use `prisma migrate deploy` unless a migration baseline has been deliberately created.

If upgrading a database with existing badge-review records, run the one-time progress backfill:

```bash
npx prisma db execute --schema prisma/schema.prisma --file prisma/backfill-badge-progress.sql
```

### 4. Set up the first administrator

Set `ADMIN_EMAIL` to the email address you intend to use for your first administrator. If you also use Google sign-in, its Google account must have this same email address.

To deliberately assign the configured account as the system administrator, verify `ADMIN_EMAIL` and the database connection, then run:

```bash
npm run seed
```

The seed command creates/updates the role records and assigns the configured account the `SYSTEM_ADMIN` role and approved membership status. Sign in with the matching Google account, open `/profile`, and set a username and password in **Set / Change Password**. Do not run the seed against a production database unless that is the intended target.

Roles are related records: the role name is in `"Role"."name"` and the user references it through `"User"."roleId"`. There is no `"User"."role"` column. If you need to promote an existing user manually in PostgreSQL, first ensure the `SYSTEM_ADMIN` role exists, then substitute the account email below:

```sql
UPDATE "User" AS u
SET "roleId" = r."id",
    "membershipStatus" = 'approved'
FROM "Role" AS r
WHERE r."name" = 'SYSTEM_ADMIN'
  AND lower(u."email") = lower('your-admin-email@example.com');
```

### 5. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Pages and interfaces

### Public and account pages

| Route | What it shows and does |
| --- | --- |
| `/` | Public crew landing page with crew leadership, upcoming events, and photo gallery. Signed-in authorized officers can manage the public event/leadership/gallery content available to their role. |
| `/login` | Shared Google and username-or-email/password sign-in. “Forgot password?” explains that a member can sign in with their verified KU Google account and change credentials in Profile; there is no email reset flow. |
| `/register` | Starts Google sign-in for a verified `@students.ku.ac.ke` account, with the exact `ADMIN_EMAIL` as the administrator exception. |
| `/onboarding` | Shows the name/email from the verified Google profile and collects username, password, KU registration number, phone, year of study, and optional crew passcode. A matching configured passcode approves the member; otherwise the application waits for leader approval. |
| `/pending-approval` | Reassuring pending state with a status refresh and sign-out action. |
| `/change-password` | Password update screen for accounts flagged as requiring a password change. |
| `/dashboard` | Member dashboard with Overview, Events, Badges (when permitted), and Profile tabs; shows upcoming events and the member's own badge progress. `SYSTEM_ADMIN` accounts are redirected to `/admin` and do not use a member dashboard. |
| `/profile` | Members can review/update their crew details and event-email preference and set/change their username and password. System administrators see an administrator identity panel rather than a student membership profile, plus their credential settings. |
| `/notifications` | Inbox of received notifications, read/unread state, and (for authorized senders) Sent history and a Send Message composer. |
| `/access-denied` | Permission-denied explanation and a route back to an allowed page. |
| `/privacy`, `/terms` | Privacy notice and terms of use. |
| Not-found page | Friendly 404 screen for unknown routes. |

### Crew and administration pages

| Route | What it shows and does |
| --- | --- |
| `/admin` | System-administrator command centre: scout count, treasury balance, inventory/repair counts, recent activity, leadership workspaces, and the Pending Approvals/member management table. |
| `/admin/users` | System-administrator member/leadership roster. Includes pending applications, approval/rejection, edit details, remove, fee-status actions when permitted, and annual role assignment. The former roster password-reset button is not shown. |
| `/admin/members` | Role-permitted crew directory with member details and badge summary where allowed; authorized finance roles can record or reverse membership-fee status. |
| `/admin/badges` | Crew-wide badge progress and submitted evidence for roles with badge-review permission. |
| `/admin/treasury` | Searchable/filterable, paginated income/expense ledger; authorized users can record, edit, and delete entries. |
| `/admin/inventory` | Equipment list with add, edit, and remove controls for authorized roles. |
| `/admin/gallery` | Public gallery view; authorized administrators can add images, edit captions, and remove images. |
| `/admin/notifications` | Direct legacy route to the notification composer for authorized senders; the primary flow is now `/notifications`. |

The top navigation provides role-aware Dashboard, Members, and Treasury links, a **Resources** menu for available Inventory/Gallery/Badges pages, and a bell with the unread count. Admins use the Admin Dashboard instead of a member Dashboard.

### Registration and password behavior

Google supplies the registration name and email; they are read-only during onboarding. Registration numbers are uppercased and must match `^[A-Z0-9]{2,5}/\d{3,6}/\d{4}$` (for example `E35/1234/2023`). Usernames are 3–20 lowercase letters, numbers, or underscores. Passwords are bcrypt-hashed. Profile credential changes do not require the previous password because a member can first authenticate with Google. Core login and password recovery require no SMTP or SMS; event announcements can optionally use Gmail SMTP.

## API reference

The backend uses Next.js route handlers and Pages API routes. Protected operations enforce their route-specific session and role checks; writes validate their inputs, and sensitive writes also check the request origin. Successful responses are JSON; errors generally use `{ "error": "..." }`.

| Endpoint | Methods | Purpose and successful response |
| --- | --- | --- |
| `/api/auth/[...nextauth]` | `GET`, `POST` | NextAuth Google/credentials sign-in, callback, and session operations. |
| `/api/register` | `POST` | Completes onboarding for the signed-in, verified Google user; returns `{ status, message }` (or `alreadyCompleted` for completed onboarding). |
| `/api/profile` | `GET`, `PUT`, `PATCH` | Reads `{ user }`; updates the signed-in user's details and returns `{ user, message }`. |
| `/api/auth/change-password` | `POST` | Updates the signed-in user's username and/or bcrypt password; returns `{ ok: true }`. |
| `/api/events` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Public event list; authorized event creation/update returns an event, deletion returns `{ ok: true }`. Creation also schedules member in-app notifications and optional opted-in emails. |
| `/api/notifications` | `GET`, `PATCH` | Inbox returns `{ notifications, unreadCount }`; authorized `?view=sent` returns `{ sentNotifications }`; PATCH marks one/all of the current user's messages read and returns `{ ok: true }`. |
| `/api/notifications/preferences` | `GET`, `PATCH` | Reads or updates `{ emailEventOptOut }` for the signed-in user. |
| `/api/admin/notifications` | `POST` | Authorized browser-push broadcast; returns `{ sent, failed, total }`. Requires VAPID configuration and registered browser subscriptions. |
| `/api/push/public-key` | `GET` | Returns `{ publicKey }` when push is configured; otherwise responds with `503`. |
| `/api/push/subscriptions` | `GET`, `POST`, `DELETE` | Checks, saves, or removes the signed-in user's browser subscription; returns `{ enabled: boolean }`. |
| `/api/push/test` | `POST` | Sends a test push to the current user's registered device; returns `{ sent: true }`. |
| `/api/admin/members` | `GET`, `PATCH`, `DELETE` | System-admin roster list `{ members }`, member update `{ member }`, or removal `{ ok: true }`; updates include status/role assignments. |
| `/api/admin/members/password` | `POST` | Protected legacy admin operation to set a temporary password and require a change at next login. It is not exposed as a button in the roster UI; members should use Google sign-in and Profile for self-service recovery. |
| `/api/admin/members/fee` | `PATCH` | Marks an approved member's annual fee paid/unpaid, writes an audit log, and returns `{ member }`. |
| `/api/admin/payments` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Treasury ledger query returns `{ items, total, page, pageSize }`; writes return the payment or `{ ok: true }`. |
| `/api/admin/inventory` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Lists inventory items; writes return the item or `{ ok: true }`. |
| `/api/badges` | `GET`, `POST` | Returns permitted badge progress records; creates/updates a member's own progress or an authorized administrator's selected member record. |
| `/api/gallery` | `GET`, `POST`, `PUT`, `PATCH`, `DELETE` | Public photo list; authorized photo changes return the photo or `{ ok: true }`. |
| `/api/leadership` | `GET`, `PATCH` | Returns the public leadership roster or saves one authorized leadership name. |
| `/api/leadership/members` | `GET` | Returns `{ member, badges }` for an authorized crew-directory lookup. |
| `/api/admin/event-email-logs` | `GET` | Returns the most recent failed event email deliveries as `{ failures }`. |
| `/api/webhooks/member-form` | `POST` | Retired form-provisioning endpoint; always returns `410 Gone`. |

Browser push broadcasts are stored as per-recipient notification rows for accounts with registered push subscriptions. Sent history is grouped from those rows, so a broadcast with no registered recipients does not create a Sent-history entry.

## Roles and access

Role values are stored in the `Role` table and linked from `User.roleId`. The application uses uppercase role identifiers:

| Role | Typical access |
| --- | --- |
| `SYSTEM_ADMIN` | Approvals, role assignment, treasury ledger, badges, inventory, gallery, leadership, and member administration. Event management is assigned to `OG`. |
| `OG` | Create and manage crew events, read the member directory, and send notifications. |
| `TREASURER` | Read the treasury/member directory and mark eligible membership fees; general ledger edits are reserved for `SYSTEM_ADMIN`. |
| `SECRETARY`, `QUARTERMASTER`, `DISCIPLINARIAN`, `CREW_LEADER`, `ASSISTANT_CREW_LEADER` | Directory and profile access with narrower role-specific tools; `SECRETARY` and crew leaders can also send notifications. |
| `RSL`, `PATRON` | Read-only crew workspaces; no badge access. |
| `MEMBER` | Own profile and badge progress, plus member pages. |
| `PENDING` | Limited access to complete or review their own registration. |

`SYSTEM_ADMIN` is the role that can approve/reject applications and assign roles. `OG` manages events and can send announcements; `TREASURER` can view the ledger and mark eligible membership fees; other leadership roles have narrower directory/resource permissions. `RSL` and `PATRON` are read-only roles. `MEMBER` can update their own profile and badge progress. Pending users have limited profile/onboarding access.

Newly approved members receive an in-app notification with sign-in and password setup guidance; it never includes a password and does not send email or SMS. There is no password-reset control in the roster. A protected legacy admin-password endpoint remains, but members should sign in with Google and use Profile for self-service credential changes. Route-level checks are enforced by `proxy.ts`; API handlers also check authorization for protected operations.

## Data and integrations

The active Prisma schema is [`schema.prisma`](./schema.prisma); the duplicate [`prisma/schema.prisma`](./prisma/schema.prisma) currently has the same contents. PostgreSQL stores:

- Accounts and authorization: `User`, `Role`, `MemberCredential`, NextAuth `Account`, `Session`, and `VerificationToken`.
- Crew operations: `Event`, `CrewLeadership`, `Photo`, and `InventoryItem`.
- Communications: `Notification`, `PushSubscription`, and `EventEmailLog`.
- Finance and badge records: `Payment`, `PaymentLog`, and `BadgeCompletion`.

The database has no Patrol/Unit field. `User.roleId` references `Role.id`; the role identifier is in `Role.name` (for example `SYSTEM_ADMIN`), not in a `User.role` column.

- Member passwords are hashed with bcrypt; the app does not use a registration number as a password.
- Google-authenticated users can set a username and password from their signed-in profile. Profile credential updates do not require a current password. The roster has no password-reset control; the legacy protected endpoint is documented in the API reference.
- Legacy Google Forms account provisioning has been disabled; `/api/webhooks/member-form` returns `410 Gone`. New members must register through Google sign-in and onboarding.
- Optional browser push notifications require VAPID keys and a device subscription. If the public-key API returns `503`, configure the VAPID variables and restart the app. In-app event notifications do not depend on SMTP or browser push.
- Optional event announcement email uses `GMAIL_USER` and `GMAIL_APP_PASSWORD`; failures are logged and can be inspected by authorized event managers. These settings are unrelated to authentication or password recovery.
- Treasury features record payments and dues; the app does not include a payment processor.

## Development and verification

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Build the production app using the Prisma Client generated during install. |
| `npm start` | Run the production build. |
| `npm test` | Run the Node.js test suite. |
| `npm run prisma:generate` | Generate Prisma Client. |
| `npm run prisma:push` | Apply the Prisma schema to the configured database. |
| `npm run seed` | Seed roles and promote the account configured in `ADMIN_EMAIL`. |

`npx tsc --noEmit` checks TypeScript. Run `npm run prisma:generate` after changing the Prisma schema and before building. `npm run lint` uses the ESLint CLI with the Next.js config and currently exits successfully with existing warnings; review the output rather than treating a zero exit code as zero warnings.

Before deploying, configure environment variables for the target environment, verify database connectivity, apply reviewed schema changes, configure the Google OAuth callback, and build the app. Keep `NEXTAUTH_SECRET`, OAuth credentials, database credentials, VAPID private keys, and webhook secrets private.

## Project structure

```text
app/         Next.js App Router pages, layouts, UI components, and Route Handlers
lib/         Shared Prisma, authentication, permissions, and domain helpers
pages/api/   Next.js Pages API routes
prisma/      Prisma schema, seed, and database scripts
public/      Static assets and service worker
tests/       Automated tests
docs/        Integration and operations guides
src/         Separate legacy Vite/React prototype
server/      Legacy Node server entry point
```

The normal `npm run dev` command starts **Next.js**. The separate `src/App.jsx` Vite prototype is not the main application entry point.
