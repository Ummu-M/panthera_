# Role permissions smoke-test checklist

Run these checks against a database with one approved account per role. Use a valid same-origin session cookie and real IDs for any request body that needs them.

## API checks

- [ ] As **RSL**, `GET /api/admin/members` returns `403` and `DELETE /api/admin/members` returns `403`.
- [ ] As **RSL**, `PATCH /api/admin/members/fee` with `{"memberId":"<member-id>","status":"PAID"}` returns `403`.
- [ ] As **RSL**, `POST /api/admin/payments`, `POST /api/events`, `POST /api/gallery`, `GET /api/badges`, `POST /api/badges`, and `POST /api/admin/inventory` return `403` (gallery GET remains read-only).
- [ ] As **TREASURER**, `DELETE /api/admin/members` and `PATCH /api/admin/members` with a role change each return `403`.
- [ ] As **MEMBER**, `GET /api/admin/payments` returns `403`.
- [ ] As **MEMBER**, own profile and badge progress can be viewed/updated; attempts to access another member's profile or badges return `403`.
- [ ] As **PATRON**, `GET /api/badges` and all badge write requests return `403`.
- [ ] As **PATRON**, `POST`, `PUT`, `PATCH`, and `DELETE` to `/api/admin/payments`, `/api/admin/inventory`, `/api/events`, and `/api/gallery` return `403`.
- [ ] As **PATRON**, `PATCH` and `DELETE` to `/api/admin/members` return `403`.
- [ ] As **PATRON**, `PATCH /api/admin/members/fee`, `POST /api/badges`, `PATCH /api/leadership`, `POST /api/admin/notifications`, `POST` or `DELETE /api/push/subscriptions`, `POST /api/push/test`, and `PUT` or `PATCH /api/profile` return `403`.
- [ ] As authenticated **PATRON**, `POST /api/register` returns `403`; unauthenticated public registration remains available.
- [ ] As **TREASURER**, marking an approved member paid sets `membershipFeeStatus=PAID`, `paidAt`, and `paidById`, and creates exactly one `PaymentLog` for the status change. Repeating the same status does not create a duplicate log.

## UI checks

- [ ] As **RSL** and **PATRON**, Treasury, Members, Inventory, and Gallery are viewable; badges are hidden and direct badge API requests are denied.
- [ ] As **RSL** and **PATRON**, no add/edit/delete, role, fee, profile-edit, badge, or notification-broadcast controls are rendered.
- [ ] As all seven crew officers, RSL, Patron, and system admins, the member directory shows member names.
- [ ] As **OG**, event create/edit/delete controls are available and event API writes succeed; as **SYSTEM_ADMIN**, **TREASURER**, **RSL**, or **PATRON**, event API writes return `403`.
- [ ] As **SYSTEM_ADMIN**, `/admin/users` allows assigning a second `SYSTEM_ADMIN` and demoting an administrator, including the `ADMIN_EMAIL` account.
- [ ] After a second administrator is assigned, demoting the `ADMIN_EMAIL` account persists after the next sign-in.
- [ ] As **SYSTEM_ADMIN**, gallery management controls are visible; other roles can view the gallery without upload/edit/delete controls.
- [ ] As **TREASURER**, Treasury and Members are readable and only the membership-fee `Mark as paid` action is available; no treasury-entry, member-removal, or role-assignment controls appear.
- [ ] As **SYSTEM_ADMIN**, role assignment includes SYSTEM_ADMIN, OG, all seven crew officer roles, RSL, PATRON, TREASURER, and MEMBER.
