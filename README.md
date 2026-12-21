# Health Services Connect

## Current build
- Mobile-friendly website / installable PWA shell.
- Supabase Auth email-and-password sign-in.
- Account type selection: client, healthcare provider, administrator.
- New client/provider profile rows are created automatically after Auth signup.
- Provider accounts start inactive and require administrator verification.
- GPS capture for signed-in clients and providers, saved to Supabase location tables.
- Administrator role cannot be self-selected during public signup.

## Supabase setup
The frontend uses the project's Supabase URL and publishable key. The database migration `hsc_auth_profiles_and_provider_signup`:
- Adds a unique username field to profiles.
- Creates a profile after Auth signup.
- Assigns only client/provider roles through public signup; admin must be authorised separately.
- Prevents non-admin users from changing their own role.
- Allows providers to create their own provider profile row.

## Sign-in notes
Supabase currently authenticates with email and password. The username is collected as a profile identifier during registration, but username-only login is not yet implemented. Users should sign in with the email address used during registration.

## GPS
GPS requires HTTPS and the user's explicit browser permission. A user must be signed in before coordinates can be saved. Location is sensitive data; collect it only when needed for service delivery and explain the purpose to users.

## Not yet ready for live healthcare operations
The current build is an authentication and GPS foundation, not a complete production healthcare marketplace. Booking, provider credential upload/review, payment screenshot upload, payment reconciliation, secure admin workflows, client confirmation, provider payouts, audit logs, privacy/consent notices, and operational safeguards still need implementation and testing. Do not collect real patient information or use the platform for live clinical care or payments until those controls and applicable Zambian legal/professional requirements have been reviewed.
