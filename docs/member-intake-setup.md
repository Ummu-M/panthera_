# Member onboarding, credentials, and event notifications

Member records are stored in the Prisma `User` model and authenticated with NextAuth. Public registration starts with a verified Google account; student emails must end in `@students.ku.ac.ke`. The exact email configured in `ADMIN_EMAIL` is the only personal-email exception.

## Database schema

The repository does not currently have a Prisma migration history. After reviewing the schema changes, apply them from the repository root:

```powershell
npx prisma db push
npx prisma generate
```

The project also provides `npm run prisma:push` for the first command. Run this against the intended PostgreSQL database and review Prisma's proposed changes before confirming. This schema change adds `User.username` and drops the former `User.crewPosition` column; back up any old values first if you need to retain them. Do not use `prisma migrate deploy` until a migration baseline has been established for this existing database.

## Environment variables

Set these in `.env.local` for local development and in Vercel's Environment Variables for each deployed environment:

```env
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
ADMIN_EMAIL=<administrator Google account email>
CREW_INVITE_CODE=<optional shared passcode>
```

Register the callback URL `<NEXTAUTH_URL>/api/auth/callback/google` in the Google OAuth client. Public student registration is restricted to `@students.ku.ac.ke`; do not broaden it with `KU_EMAIL_DOMAINS`. The optional `CREW_INVITE_CODE` is checked only on the server. A matching code approves a completed application immediately; leaving it unset or leaving the onboarding field blank means leader approval is required.

Username/email and password login is available after the user has linked their Google account and set credentials from Profile. Authentication and password setup do not use SMTP, email reset links, or SMS.

## Google-only registration and onboarding

1. Open `/register` and continue with the student's verified `@students.ku.ac.ke` Google account. The application rejects other Google addresses, except the exact configured `ADMIN_EMAIL`.
2. Google supplies the student's profile name and email. The onboarding form does not let the user edit those values.
3. Choose a username and password, then enter the KU registration number, WhatsApp phone number, and year of study. Usernames are normalized to lowercase and must match `^[a-z0-9_]{3,20}$`; registration numbers are uppercased and must match `^[A-Z0-9]{2,5}/\d{3,6}/\d{4}$`, such as `E35/1234/2023` or `I13S/12345/2024`.
4. An optional matching `CREW_INVITE_CODE` approves the application. Without one, the application stays pending until an administrator approves it.
5. Onboarding stores the password as a bcrypt hash and creates the username on the existing Prisma `User` / `MemberCredential` records. Profile lets existing users, including the administrator, set or update their username and password. Sign-in accepts either username or email alongside the password; password login is refused unless that same database account has a linked Google identity.

The former Google Forms provisioning endpoint is retired and returns `410 Gone`. Disable any old Apps Script form-submit trigger; it can no longer create accounts. The admin roster does not create accounts either; leaders review and manage records created through verified Google onboarding.

## Event notifications

When an administrator creates an event, the event is saved and returned immediately. After the response, the app creates in-app notifications for approved members and sends event emails to approved members who have not opted out. Email is sent in batches. Failed deliveries are recorded and shown in the event-management view. Members can opt out of email event announcements from their profile; in-app notifications remain enabled.

## Manual verification checklist

- [ ] Confirm an unverified or non-KU Google account is rejected, and the exact `ADMIN_EMAIL` remains permitted.
- [ ] Confirm a newly linked KU Google account reaches onboarding with Google-provided name/email shown as read-only.
- [ ] Confirm a malformed registration number is rejected and valid lowercase input is stored uppercase.
- [ ] Submit onboarding without a passcode and verify the application is pending; submit with the configured passcode and verify it is approved.
- [ ] Confirm the retired member-form webhook returns `410 Gone`.
- [ ] Sign in with Google, set a username and password from `/profile`, then verify username/password, email/password, and Google sign-in use the same account.
- [ ] Confirm Profile lets a member set or change their username/password after Google sign-in without the current password; confirm the roster does not expose a password-reset button.
- [ ] Verify a new application appears in Pending Approvals until a leader reviews it; test editing details, approving, rejecting, and deleting.
- [ ] Verify a wrong password returns a generic error and repeated failures lock the member credential temporarily.
- [ ] Verify the configured `ADMIN_EMAIL` can set a username and password from `/profile`, then sign in by username/password, email/password, and the matching Google account.
- [ ] Approve a member, create an event as an admin, and verify an in-app notification appears with an unread badge in the navigation.
- [ ] Verify approved members receive in-app event notifications with no SMTP settings configured.
