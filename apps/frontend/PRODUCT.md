# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: the sagra manager (pro loco president or event organizer, sometimes their trusted deputies). Non-technical, often a volunteer. Uses MyAmministratore on a laptop at the cash desk or office, on a tablet near the counter or kitchen, and on their phone while walking around the festival grounds.

Roles (enforced by the backend and the panel):

- **admin**: everything, including users.
- **maintainer**: everything except user management.
- **operator**: read-only on menu (categories, foods, ingredients), stations, printers and cash registers.

## Product Purpose

MyAmministratore is the management panel of the MySagra core. It configures everything the other apps (MyCassa, MyStampa, MyNumeri, MyComanda, MyClienti) run on, and it is the manager's control room during event nights. Success means the manager can prepare a sagra in its setup week without help, and during service can react in seconds without hunting through screens.

## Operating Context

Two distinct moments of use:

1. **Setup week (calm, desktop, long sessions)**: first-run setup wizard, building the menu (categories, foods, ingredients, prices, images, separate tickets, printer routing), stations, printers, cash registers, public displays, customer-app banners and instructions, discount campaigns, users, API keys, sagra settings (currency, time zone, cash-desk fields, order identification, ordering hours of the customer app, preparation behavior, receipt logo).
2. **Event nights (live, interrupted, any device)**, most frequent and most urgent actions:
   - marking dishes or ingredients as sold out and back available;
   - finding an order and handling it (state per station, reprint, cancel).
   Occasional, 2–3 times per night, never urgent: watching live takings and best sellers, general closure / blocking orders, end-of-night report.

Event conditions: volunteer staff, unreliable outdoor Wi-Fi (LAN-first deployments), multi-night events with zero tolerance for downtime, use outdoors and under low evening light.

## Capabilities and Constraints

- Stack: Next.js (App Router) in `apps/frontend` of the MySagra monorepo, served on port **3030** (dev and start).
- Talks to the MySagra backend only through server actions; the backend session cookie (`mysagra_session`) is forwarded server-side, and a signed JWT cookie carries username and role for the UI.
- API contract: `@mysagra/schemas` (Zod) is the single source of truth for request/response types; endpoints follow the actions of branch `refactor/admin-panel-ui`.
- Real-time updates are available from the backend via SSE events (orders, settings, displays).
- Settings (currency, time zone, ordering hours) are global for the whole panel and must format every amount and time.
- Optional table service (`ENABLE_TABLE_SERVICE`).
- Bilingual: Italian (primary) and English.

## Brand Commitments

Same family as the MySagra website design system (`website/DESIGN.md`): MySagra Yellow `#FECC01` as the single accent (never a background fill), ink `#111111`, Inter for headings, Work Sans for body, rounded shape system (8 / 12 / 20 px, pill buttons). Adapted to a dense, operational app rather than a marketing page. A carefully designed **dark mode** is required, for evening and outdoor use, alongside light mode.

## Evidence on Hand

Previous admin UIs exist as evidence only, not as authority: `main` (legacy, mounted as worktree `apps/mysagra-legacy`) and branch `refactor/admin-panel-ui`. Both organize the panel as one CRUD table per database entity ("phpMyAdmin but nicer"), which the redesign explicitly replaces.

## Product Principles

1. Organize around the manager's jobs (prepare the sagra, run the night, close the night), not around database tables.
2. Live actions first: sold-out toggles and order lookup must be reachable in one or two taps from anywhere, on phone and tablet too.
3. Calm under pressure: clear state, no ambiguity about what is live for customers and cashiers, and confirmations only where an action is hard to undo.
4. Setup should guide a non-technical volunteer from an empty sagra to a working one.
5. Every screen works on laptop, tablet and phone; touch targets fit use outdoors.
