# Health Services Connect — website prototype v0.4

## What is included
- Responsive mobile-friendly website / installable PWA shell.
- Client service request form and manual payment-proof submission.
- Central receiving details: Airtel Money 0779250094 and MTN MoMo 0962616617; account holder displayed as Isaac Hampande.
- Provider registration with provider-declared payout network and own-name mobile-money number.
- Demo admin dashboard to review requests, mark payment proof verified/rejected, record service receipt or hold payout, and mark provider verification/subscription states.
- Proposed provider fees: K100 one-time registration and K50 monthly subscription, pending final approval.

## Run
Open `index.html` in a browser, or upload the folder contents to a static website host. For PWA installation and service-worker support, serve over HTTPS.

## Critical limitations
This is a front-end demonstration only. Records are stored in the current browser's localStorage. The uploaded payment/credential files are not transmitted to a server or safely retained; the demo records only the file name. There is no secure admin login, shared database, real provider dispatch, payment verification, payout transfer, SMS, authentication, or encryption backend. Buttons that mark verification or payout eligibility only change local demo records. Do not use real NRCs, clinical details, ART information, payment evidence, or real patient records in this prototype. Do not advertise these numbers as a live payment channel until account ownership, business authorisation and reconciliation procedures have been confirmed.

## Before real launch
Build a secure backend and role-based accounts; encrypted file storage; payment reconciliation and receipts; provider credential verification; audited client confirmation and payout workflow; complaint/refund process; privacy notice and consent; data protection impact assessment; backups and retention/deletion controls; clinical governance and emergency escalation; and review applicable Zambian data-protection, health-professional and payment regulations. Client payments must be held and paid out only through an appropriately authorised financial arrangement. A screenshot is not proof of cleared funds by itself.
