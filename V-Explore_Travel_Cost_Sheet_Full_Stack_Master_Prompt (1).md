# V-Explore Travel Cost Sheet — Full-Stack Master Build Prompt

**Purpose:** Build a complete, production-minded Travel Cost Sheet web application for V-Explore. Implement both the React frontend and FastAPI backend, backed by PostgreSQL. The attached screenshots are the visual and navigation reference. The agreed business rules in this document are authoritative.

---

## 1. Project objective and delivery approach

Build a complete application that lets authorized staff create trip estimates, enter participant counts and expenses, automatically calculate room allocation and trip costs, submit estimates for approval, review approval history, and export a calculation-consistent Excel workbook.

This is now a **full-stack project**:
- Frontend: React + Vite + TypeScript.
- Backend: Python + FastAPI.
- Database: PostgreSQL.
- ORM and migrations: SQLAlchemy 2.x + Alembic.
- Validation: Pydantic.
- Authentication: JWT access/refresh tokens and secure password hashing with Argon2id (preferred) or bcrypt.
- Excel: openpyxl.
- Email: SMTP with environment-based credentials and non-blocking notification processing.
- Deployment: Docker Compose, Nginx reverse proxy, Ubuntu VPS.
- API prefix: `/api/v1/`.

Build the frontend and backend as separate applications in one repository. The frontend must call the backend API; it must not contain authoritative business calculations. The backend must work independently and expose documented APIs. Do not build a monolith where UI and business logic are mixed.

### Required implementation order

1. Review this specification and present the proposed database schema, ER relationships, calculation architecture, API plan, and implementation milestones.
2. Create repository structure, configuration, PostgreSQL connection, migrations, health checks, logging and error handling.
3. Implement authentication, users, roles and permissions.
4. Implement trip creation, classification, basic information and participant counts.
5. Implement deterministic room allocation.
6. Implement Travel, Accommodation, Meals, Activities, Visa, Insurance and Overheads modules.
7. Implement the central financial calculation engine and configurable tax/admin/profit rules.
8. Implement approvals, audit trail and email notifications.
9. Implement Excel export.
10. Implement the React frontend page-by-page against the real APIs.
11. Add automated tests, Docker deployment, Nginx configuration, backup/restore instructions and Hostinger Ubuntu VPS deployment documentation.

Do not skip ahead by generating a superficial prototype. Deliver working modules with migrations, validation, permissions and tests. Do not use mock data as a substitute for persisted application data. Seed only essential system roles and explicitly configured starter lookup values; do not seed fake trips or expenses.

---

## 2. Repository structure

Use this structure (minor improvements are acceptable if documented):

```text
v-explore-travel-cost-sheet/
├── frontend/
│   ├── public/
│   │   └── assets/
│   ├── src/
│   │   ├── app/
│   │   ├── api/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   ├── forms/
│   │   │   ├── tables/
│   │   │   ├── feedback/
│   │   │   └── summary/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── trips/
│   │   │   ├── classifications/
│   │   │   ├── participants/
│   │   │   ├── travel/
│   │   │   ├── accommodation/
│   │   │   ├── meals/
│   │   │   ├── activities/
│   │   │   ├── visa/
│   │   │   ├── insurance/
│   │   │   ├── overheads/
│   │   │   ├── cost-summary/
│   │   │   ├── approvals/
│   │   │   └── users/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── routes/
│   │   ├── styles/
│   │   ├── types/
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── database.py
│   │   │   ├── security.py
│   │   │   ├── permissions.py
│   │   │   ├── logging.py
│   │   │   └── exceptions.py
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── api/
│   │   │   └── v1/
│   │   ├── services/
│   │   │   ├── room_allocation.py
│   │   │   ├── cost_calculator.py
│   │   │   ├── tax_calculator.py
│   │   │   ├── approval_service.py
│   │   │   ├── email_service.py
│   │   │   └── export_service.py
│   │   ├── repositories/
│   │   └── utils/
│   ├── migrations/
│   │   ├── env.py
│   │   └── versions/
│   ├── tests/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── api/
│   ├── scripts/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── alembic.ini
│
├── deployment/
│   ├── nginx/
│   └── scripts/
├── docker-compose.yml
├── .gitignore
├── .env.example
└── README.md
```

Keep `frontend/` and `backend/` independently installable and runnable. Do not put frontend source code on the backend server as a requirement for API operation. For production, the frontend may be built and served by Nginx or a static hosting layer; the FastAPI service remains a separate API service.

---

## 3. Screenshot-based visual design and application shell

Treat the supplied screenshots as the primary visual direction, not as a pixel-perfect implementation mandate.

### 3.1 Brand and theme

Create a polished, warm, premium travel-planning interface:
- Main canvas: warm off-white / ivory.
- Cards and panels: white or very pale warm cream.
- Primary accent: golden yellow / amber.
- Text: deep navy for major headings and dark charcoal for body text.
- Secondary text: muted slate blue-grey.
- Borders: subtle warm grey.
- Selected navigation and selected option cards: pale gold background with gold border/accent.
- Primary action buttons: gold/yellow fill, dark text, rounded pill or soft rounded rectangle.
- Secondary buttons: white/transparent with fine gold or neutral border.
- Main page heading: elegant serif display font similar in character to the screenshot; body and controls use a clean sans-serif.
- Logo: reserve a brand/logo area for the V-Explore mark. Use a supplied official logo asset if one is provided; otherwise create a simple text-based placeholder without inventing a trademark graphic.
- Use consistent spacing, soft radii, restrained shadows and clear focus states. Avoid excessive gradients, visual clutter and unnecessary animations.

Suggested design tokens (adjust only for consistency):
- Background: `#FFFCF6` / warm ivory.
- Surface: `#FFFFFF`.
- Soft accent surface: `#FFF3D3`.
- Primary gold: `#FFC928` or a visually similar warm amber.
- Deep navy: `#10264B`.
- Body text: `#26364D`.
- Muted text: `#64748B`.
- Border: `#EEE9DF`.
- Error: accessible red; success: accessible green.
Check text contrast and keyboard focus visibility. Gold buttons must retain readable dark text.

### 3.2 Desktop application shell

Use a persistent left sidebar and a main content region, following screenshot 1 and screenshot 2.

**Left sidebar**
- Brand/logo at top.
- Vertical numbered stepper with 11 steps:
  1. Trip Classification
  2. Basic Information
  3. Participants
  4. Travel
  5. Accommodation
  6. Meals
  7. Activities
  8. Visa
  9. Insurance
  10. Overheads
  11. Cost Summary
- Each step has a number circle and a small relevant icon.
- Current step: gold number circle, pale-gold highlighted rounded panel and gold accent.
- Completed step: clear completed state (check mark or completed styling); not started: neutral circle.
- Clicking a step navigates only if the trip exists and the user has permission. Unsaved changes must trigger a save/discard confirmation.
- On narrow screens, collapse sidebar into a drawer or compact step navigation; do not let it consume the whole viewport.

**Top bar**
- `All Trips` navigation tab.
- `Create New` action/tab.
- User profile icon/menu at top-right with Profile and Logout (and permitted administration links).
- On a trip wizard page, show the current trip reference/name where useful.

**Main content**
- Large page heading and short subtitle.
- White rounded content cards with subtle borders.
- Each section title may use a pale-gold pill/header treatment like the screenshot.
- Form content arranged in responsive columns on desktop and stacked on mobile.
- Tables must have clear headers, row actions, empty states and horizontal scrolling on small screens.
- Sticky bottom action area where appropriate: Previous, Save Draft, Next Step.
- Show save state (`Saving`, `Saved`, `Unsaved changes`, `Save failed`) and never imply a save succeeded before the API confirms it.
- Show validation errors beside the relevant field and a concise summary at top when submission fails.

### 3.3 Responsive and accessibility requirements

- Support desktop, tablet and mobile widths.
- On mobile, use a compact top bar and collapsible step navigation.
- All controls must be keyboard accessible, have labels, visible focus, semantic headings and accessible names.
- Do not communicate selected/invalid/completed state through colour alone.
- Confirm destructive actions (delete row, archive, discard unsaved changes).
- Tables should become scrollable or use stacked row cards on mobile without losing data or actions.

---

## 4. Roles, permissions and workflow access

Implement role-based access control (RBAC).

### Roles

**Super Admin**
- Manage users, roles and permissions.
- Manage client classifications, trip types/planning modes where configured, system configuration, tax configuration and approval workflows.
- View/manage all trips.
- Configure administrative charges and profit settings.
- Review approvals, exports and audit logs.
- Perform authorized revisions/unlocks with an audit record.

**Operator**
- Create trips and edit trips they are authorized to access.
- Enter participants and expenses.
- View backend-calculated totals.
- Save drafts and submit for approval.
- Export only if granted permission.
- Cannot change own role, create Super Admins, bypass approvals, change global tax/system settings without explicit permission, edit audit history, or alter finally approved/locked sheets without an authorized revision.

Design permissions as granular capabilities rather than hard-coded role checks scattered through the code. Enforce permissions on the backend for every protected API; frontend route guards are convenience only.

---

## 5. Trip workflow and classification

### 5.1 Trip Classification page (step 1)

The screenshot shows three separate required choice groups. Build these as accessible selectable cards/radio groups.

**A. Trip Category** (required)
- Domestic
- International

**B. Trip Type** (required)
- Institute Trip
- Commercial Trip
- FTI Trip

**C. Planning Mode** (required)
- Self-Planned
- Tour Planner

These values must be persisted independently. Do not merge them into a single classification field.

**Important distinction:** The previously agreed client/business classification examples (Corporate, School, College, Institutional) are a separate configurable field, referred to as **Client Classification**. It is selected/entered on Basic Information, not substituted for Trip Category. If product owners later decide that client classification is unnecessary, make it removable through a documented migration; do not silently conflate the concepts.

Page layout:
- Heading: `Travel Cost Sheet`; subtitle such as `Plan your perfect trip with confidence`.
- Card heading `Trip Classification`.
- Three horizontal groups separated by subtle vertical dividers on desktop.
- Each option is a selectable rounded card; selected option uses pale gold and gold border.
- `Next Step` primary button at bottom-right.
- Show validation if any of the three required selections is missing.
- Save classification as a draft as soon as the user saves or proceeds; do not lose choices on navigation.

### 5.2 Basic Information page (step 2)

Required fields:
- Trip Name (text, required).
- Client / Institution Name (text, required).
- Client Classification (configurable lookup: Corporate, School, College, Institutional, etc.; required if enabled by system configuration).
- Duration (Days) (positive integer, manually entered, required).

Generate a unique human-readable Trip Reference on the backend. Show it read-only after creation.

Explicitly excluded from the trip's basic information:
- Origin / Starting Location.
- Destination.
- Travel Start Date.
- Travel End Date.
- Total Nights.
- Description / Optional Notes.

Do not add these fields to the UI or database as normal trip fields. Duration is manual and must never be calculated from dates.

Page layout:
- Form card with Trip Name and Client / Institution Name.
- Client Classification dropdown.
- Duration numeric input (integer, min 1).
- Trip Reference displayed as generated/read-only after initial save.
- A compact Trip Summary panel, similar to the screenshot, showing Trip Name, Client / Institution and Duration.
- Buttons: Previous, Save Draft, Next Step.

### 5.3 Trip status values

Backend-controlled statuses:
- Draft
- Submitted for Approval
- Under Review
- Approved
- Rejected
- Revision Required
- Archived

Only valid state transitions are permitted. Do not let the frontend directly set status by sending arbitrary strings.

---

## 6. Detailed page-by-page frontend specification

The 11 pages below are the primary wizard steps in the screenshot. All data must be persisted through APIs and reloaded when a user returns to a page. Do not rely on browser state as the only storage.

### Page 1 — Trip Classification

See Section 5.1. Required controls: Trip Category radio-card group, Trip Type radio-card group, Planning Mode radio-card group. Buttons: Next Step; optional Save Draft. Validation: all three choices required.

### Page 2 — Basic Information

See Section 5.2. Required controls: Trip Name, Client / Institution Name, Client Classification, Duration (Days), read-only Trip Reference. Show Trip Summary. Buttons: Previous, Save Draft, Next Step.

### Page 3 — Participants

Collect gender-separated counts:

| Participant group | Count fields |
|---|---|
| Students | Boys, Girls |
| Adults | Male, Female |
| Tour Guides | Male, Female |

Page layout:
- Three clearly labelled cards or sections: Students, Adults, Tour Guides.
- Each count is a non-negative integer input; reject decimals, negative values and invalid text.
- Display live totals (read from the backend response or recalculated by the authoritative participant service):
  - Total Students = Boys + Girls.
  - Total Adults = Male + Female.
  - Total Guides = Male + Female.
  - Total Participants = Total Students + Total Adults + Total Guides.
- Show a compact totals strip/cards.
- Buttons: Previous, Save, Next Step.
- Saving participant counts should trigger room allocation recalculation on the backend. If a manual room override exists and the new counts make it invalid, do not silently overwrite it; flag the conflict and ask the user to confirm reset/recalculation.

### Page 4 — Travel

This page covers transportation costs. It must support multiple entries in each category.

**Flights table**
- Optional Flight / Airline / Segment Name.
- Total Airfare Amount.
- Row actions: Add Flight, Edit, Delete.
- Flight amount is the total amount for that flight entry, inclusive of base fare, taxes, baggage and included charges. Do not multiply it by passenger count.

**Buses table**
- Optional Bus Name.
- Cost Per Bus.
- Number of Buses (positive integer).
- Calculated Line Total = Cost Per Bus × Number of Buses.
- Row actions: Add Bus, Edit, Delete.

**Trains table**
- Optional Train / Route Name.
- Cost Per Train Trip.
- Number of Train Trips (positive integer).
- Calculated Line Total = Cost Per Train Trip × Number of Train Trips.
- Row actions: Add Train, Edit, Delete.

Show subtotals for Flights, Buses and Trains and a Transportation Total. Backend recomputes all totals. Do not trust frontend-calculated amounts.

Recommended layout:
- Three stacked cards or tabs: Flights, Buses, Trains.
- Each card has an `Add ...` button and editable table.
- Money inputs use configured currency and two decimal places by default; use decimal-safe string handling.
- Empty states explain that no entries have been added.
- Buttons: Previous, Save, Next Step.

### Page 5 — Accommodation

Allow multiple hotel entries. Each hotel must be independently configurable.

**Hotel fields**
- Hotel Name (required).
- Optional Hotel Cost Details / internal note.
- Breakfast Available (Boolean per hotel).
- Pricing Basis (required configurable selection):
  - Package / fixed hotel amount.
  - Per room.
  - Per night.
  - Per room per night.
  - Total stay amount.
  - Other configurable basis only if its calculation semantics are explicitly defined.
- Amount and, only where relevant to the selected basis, room count / nights / quantity.
- Do not multiply an amount by trip duration, room count or participant count unless the selected pricing basis explicitly defines that multiplication.

**Room allocation integration**
- Show required room allocation by Students, Adults and Tour Guides, separated by gender and Single / Double / Triple occupancy.
- Provide a way to assign room requirements to a hotel if multiple hotels are used.
- If the application supports hotel-specific room allocation, prevent assigned room totals from exceeding the generated requirements unless an authorized override is recorded.
- Keep room requirements separate from hotel pricing. Room counts alone do not establish a price formula.
- Breakfast availability is a hotel attribute. Do not automatically create or price breakfasts; meals remain explicit meal entries unless a future confirmed rule says otherwise.

**Accommodation table**
Columns: Hotel, Breakfast, Pricing Basis, Quantity / Rooms (when applicable), Amount, Calculated Total, Actions.
Show Accommodation Total.

Buttons: Previous, Add Hotel, Save, Next Step.

### Page 6 — Meals

Generate meal rows from manually entered Duration (Days):
- For every day from Day 1 through Day N, create Lunch and Dinner.
- Each row contains Day Number, Meal Type, Hotel Name, Total Meal Amount.
- Meal amount is the total for the entire group for that meal. Never multiply it by participant count.
- Allow multiple hotels only if the user explicitly selects the hotel for a meal; hotel name may be selected from accommodation hotels or entered according to permissions.
- Sum all meal entries for Meals Total.

**Duration changes**
- If duration increases, offer to add the newly required meal rows.
- If duration decreases, do not silently delete meals outside the new range. Mark them as requiring user confirmation and preserve their values until confirmed.
- Preserve unaffected meal rows and amounts.
- Regeneration must be transactional and must not erase user-entered amounts without explicit confirmation.

Page layout:
- Show Day sections, each with Lunch and Dinner rows.
- Table columns: Day, Meal, Hotel, Total Amount, Status/Action.
- `Generate / Reconcile Meals` action with confirmation when rows would be affected.
- `Add Meal` only if product configuration permits additional meal types; do not silently expand beyond lunch/dinner as the default.
- Show Meals Total.
- Buttons: Previous, Save, Next Step.

### Page 7 — Activities

Support multiple activity entries.

Fields:
- Activity Name (required).
- Cost Type: Per Person or Lump Sum.
- Cost Amount.
- Participant Basis (required for Per Person): Students Only or All Participants. Keep this explicit and configurable; never guess.
- For Lump Sum, the entered amount is the full activity total; do not multiply it.
- For Per Person, total = amount × selected participant basis count.

Table columns: Activity, Cost Type, Participant Basis, Unit Amount, Calculated Total, Actions.
Show Activities Total. Backend validates that participant basis is present for per-person activities.

Buttons: Previous, Add Activity, Save, Next Step.

### Page 8 — Visa

Support multiple visa/country entries.

Fields:
- Country (required).
- Cost Per Person.
- Count (explicitly entered, non-negative integer).
- Line Total = Cost Per Person × Count.

Do not assume count equals student count, total participants or any other participant group. Count must be explicitly entered. Support optional notes only if useful and authorized; do not make notes a required business field.

Table columns: Country, Cost Per Person, Count, Total, Actions.
Show Visa Total. Buttons: Previous, Add Visa Entry, Save, Next Step.

### Page 9 — Insurance

Support multiple insurance entries.

Fields:
- Insurance Name / Provider / Coverage Label.
- Cost Per Person.
- Count (explicitly entered, non-negative integer).
- Line Total = Cost Per Person × Count.

Do not assume count equals participant total. Do not automatically multiply by duration unless a separately configured pricing basis explicitly requires it.

Table columns: Insurance / Coverage, Cost Per Person, Count, Total, Actions.
Show Insurance Total. Buttons: Previous, Add Insurance Entry, Save, Next Step.

### Page 10 — Overheads

Support multiple overhead entries.

Fields:
- Overhead Name (required).
- Cost Per Person.
- Count (explicitly entered, non-negative integer).
- Line Total = Cost Per Person × Count.

Do not assume count equals participant total. The explicit count is authoritative.

Table columns: Overhead Name, Cost Per Person, Count, Total, Actions.
Show Overheads Total. Buttons: Previous, Add Overhead, Save, Next Step.

### Page 11 — Cost Summary

This is the read-only financial overview and final review page. All values must be obtained from the backend calculation service.

Display:

**A. Trip overview**
- Trip Reference.
- Trip Name.
- Trip Category.
- Trip Type.
- Planning Mode.
- Client / Institution.
- Client Classification.
- Duration.
- Participant counts and totals.

**B. Operational summaries**
- Room allocation summary by group/gender/occupancy.
- Transportation totals by Flights, Buses and Trains.
- Accommodation total and hotel breakdown.
- Meals total.
- Activities total.
- Visa total.
- Insurance total.
- Overheads total.

**C. Financial calculation**
- Transportation Total.
- Accommodation Total.
- Meals Total.
- Activities Total.
- Visa Total.
- Insurance Total.
- Overheads Total.
- Base Expense Total.
- Administrative Charges (line-by-line and total).
- Cost Before Taxes.
- GST (if enabled).
- TCS (if enabled).
- TDS deduction (if enabled).
- Grand Total / Cost Price.
- Total Students.
- Final Cost Per Student = Grand Total ÷ Total Students.

All adult and guide expenses remain in Grand Total and are divided by Total Students, not Total Participants. If Total Students is zero, show a clear validation error and do not show a misleading per-student amount.

**D. Optional profit / selling price section**
- Disabled by default.
- When enabled by an authorized user/configuration, show profit type (fixed or percentage), configured percentage basis, profit amount, Selling Price, Selling Price Per Student.
- Keep expense cost, tax/deduction, grand total, profit and selling price visually distinct.
- Profit is not an expense and must not be added to Grand Total.
- Selling Price Per Student = Selling Price ÷ Total Students.

**E. Actions**
- Recalculate (backend call).
- Save Draft.
- Export Excel.
- Submit for Approval (only when validation passes and user has permission).
- View Approval History.
- If approved/locked, show read-only state and the authorized revision route rather than normal edit controls.

Show calculation timestamp/version and a clear breakdown of formulas/inputs. Do not allow frontend edits to calculated totals.

---

## 7. All Trips page and Create New flow

Although not numbered in the 11-step sidebar, the screenshot shows `All Trips` and `Create New` at the top. Implement both.

### All Trips

A dashboard/list page with:
- Page title `All Trips`.
- Primary `Create New` button.
- Search by Trip Reference, Trip Name or Client / Institution.
- Filters: Status, Trip Category, Trip Type, Planning Mode, Client Classification, Created By and date range only for audit/created timestamps (do not add trip travel dates).
- Sort by updated date, created date, trip name, status and reference.
- Paginated table.

Suggested columns:
- Trip Reference.
- Trip Name.
- Client / Institution.
- Category.
- Trip Type.
- Planning Mode.
- Duration (Days).
- Total Students.
- Grand Total (when calculated/authorized).
- Cost Per Student (when calculable/authorized).
- Status.
- Last Updated.
- Actions.

Actions depend on role and status: Open / Continue, View, Duplicate (only if allowed and with a new reference), Export Excel, Submit for Approval, Archive. Do not expose edit actions on finally approved trips unless revision permission is granted.

Include useful empty state, loading state, API error state and no-results state.

### Create New

Start a new Draft trip and route to Step 1. Do not create a permanent incomplete record until the user saves or proceeds, unless the API explicitly creates a Draft on entry. If a draft is created on entry, provide safe abandonment/cleanup policy and retain audit requirements.

---

## 8. Room allocation engine — authoritative backend rule

Room capacities:
- Single = 1 person.
- Double = 2 persons.
- Triple = 3 persons.

Apply separately to:
- Students: Boys and Girls.
- Adults: Male and Female.
- Tour Guides: Male and Female.

Default deterministic priority:
1. Prefer Double rooms.
2. Use a Triple only when required to accommodate an odd group size greater than one.
3. Use a Single when the group contains exactly one person.
4. Never exceed capacity or leave a person unallocated.

Examples that must pass:
- 30 boys + 30 girls: boys 15 doubles; girls 15 doubles; total 30 doubles.
- 30 boys + 31 girls: boys 15 doubles; girls 14 doubles + 1 triple; total 29 doubles + 1 triple.
- Adults 4 male + 3 female: male 2 doubles; female 1 triple.
- Adults 1 male + 5 female: male 1 single; female 1 double + 1 triple.
- Apply the same algorithm to guides.

Return per category/gender:
- Persons.
- Singles.
- Doubles.
- Triples.
- Total Rooms.
- Accommodated Persons.

Also return consolidated totals. Validate that accommodated persons exactly equal the input headcount and no room exceeds capacity.

Manual overrides may be supported for authorized users. Validate every override. If participant counts change and invalidate an override, flag it and request confirmation; never silently preserve invalid allocation or silently discard the override. Record overrides in audit history.

---

## 9. Centralized financial calculation rules

All financial calculation must happen in one authoritative backend service. Use Python `Decimal` and PostgreSQL `NUMERIC`; never use binary floating-point for money. Frontend may preview input arithmetic for usability, but backend result is authoritative.

### 9.1 Component totals

- Flights Total = sum of flight entry total airfare amounts. Do not multiply by participants.
- Buses Total = sum(cost per bus × number of buses).
- Trains Total = sum(cost per train trip × number of train trips).
- Transportation Total = Flights + Buses + Trains.
- Accommodation Total = sum of hotel calculated totals using each selected pricing basis.
- Meals Total = sum of meal total amounts. Do not multiply by headcount.
- Activities Total = sum of lump sums plus per-person amounts multiplied by the explicitly selected participant basis.
- Visa Total = sum(cost per person × explicit count).
- Insurance Total = sum(cost per person × explicit count).
- Overheads Total = sum(cost per person × explicit count).

Base Expense Total:

`Transportation + Accommodation + Meals + Activities + Visa + Insurance + Overheads`

### 9.2 Administrative charges

Support configurable charge rules:
- Fixed amount.
- Per-person amount.
- Percentage of a configured cost base.

Do not hardcode rates or bases. For per-person charges, the participant basis must be configured (for example, students or all participants); do not guess. For percentage charges, store the configured percentage base and calculation order. Show every charge separately.

### 9.3 Taxes and deductions

GST, TCS and TDS must be independently selectable and combinable in any combination.

Each tax configuration must support:
- Enabled / disabled.
- Rate.
- Calculation base.
- Calculation method.
- Whether it is an addition or deduction.
- Calculation sequence/order.
- Applicable amount and calculated amount.
- Effective dates / active state where appropriate.
- Configuration ownership and audit history.

Do not hardcode tax rates or assume all taxes use the same base. Treat TDS as a deduction where configured/applicable; do not blindly add it. Avoid circular dependencies. Tax handling is configurable software behavior, not legal or tax advice.

Baseline formula:

`Cost Before Taxes = Base Expense Total + Administrative Charges`

`Grand Total = Cost Before Taxes + GST + TCS - TDS`

The configurable calculation sequence and tax bases may alter intermediate bases; the final result must follow the saved configuration and be reproducible. Make the exact calculation sequence visible in the summary and stored calculation snapshot.

### 9.4 Cost per student

`Final Cost Per Student = Grand Total / Total Students`

All expenses relating to students, adults and guides are included in Grand Total. Divide by Total Students only, never by Total Participants. If Total Students is zero, return a domain validation error and do not calculate a per-student value.

### 9.5 Optional profit and selling price

Profit section is disabled by default. When enabled:
- Support fixed profit or percentage profit.
- Percentage base must be configurable.
- Store the profit configuration and resulting amount.
- Selling Price = configured applicable cost + profit.
- Selling Price Per Student = Selling Price ÷ Total Students.
- Do not add profit to expense totals or Grand Total.
- Keep Cost Price, Profit and Selling Price separate.

### 9.6 Rounding and currency

Use INR as the initial configured currency unless changed by an authorized system setting. Store currency code on the trip or system configuration. Define one consistent rounding policy (default two decimal places, half-up) and use it identically in APIs, calculations and Excel. Never round intermediate values unless the configured calculation policy explicitly requires it.

---

## 10. Approval workflow, audit trail and notifications

Implement configurable multilevel approvals:
- Super Admin configures levels and approvers.
- Submission creates an approval instance for the trip/version.
- Approvals must follow configured sequence; no skipping.
- Approver can Approve, Reject or Request Revision.
- Record approver user, stage/level, decision, comments, timestamp, previous status and new status.
- Operators cannot approve their own submission unless an explicit system policy permits it.
- Rejection/revision returns the trip to the appropriate revision state.
- Important changes after approval invalidate/restart relevant approvals.
- Final approval locks the trip against unauthorized edits.
- Preserve permanent approval history; never overwrite prior decisions.

Email events:
- Submitted for approval.
- Approval pending.
- Approved at a stage.
- Rejected.
- Revision requested.
- Final approval completed.

Use SMTP credentials from environment variables. Email failures must be logged and retried without blocking the main API response. Use a lightweight background task/outbox pattern suitable for a small VPS; do not require a heavyweight message broker unless justified.

Audit log records:
- Actor user.
- Action.
- Entity type and ID.
- Before/after values where appropriate.
- Timestamp.
- Request metadata (safe IP/user-agent/request ID as policy allows).
- Reason/comment for sensitive administrative actions.

Audit trip edits, participant changes, room overrides, expenses, pricing basis, tax/admin/profit configuration changes, approvals, user/permission changes, exports and archive/unarchive actions. Operators cannot edit or delete audit records.

---

## 11. PostgreSQL database schema — required baseline

Use PostgreSQL with SQLAlchemy models and Alembic migrations. Use UUID primary keys for application entities (or document a consistent alternative), `TIMESTAMPTZ` for timestamps, `NUMERIC(14,2)` or an appropriately sized `NUMERIC` for money, `VARCHAR`/lookup tables for controlled values, foreign keys, unique constraints, indexes and check constraints. Store all timestamps in UTC. Use soft deletion only where appropriate; do not soft-delete immutable history.

The following is the logical table design. It is a required baseline, not a mandate to cram every concept into one table. Normalize repeating entries and preserve historical configuration/calculation snapshots.

### 11.1 Identity and access control

**`users`**
- `id UUID PK`
- `full_name VARCHAR(150) NOT NULL`
- `email CITEXT UNIQUE NOT NULL`
- `password_hash TEXT NOT NULL`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `last_login_at TIMESTAMPTZ NULL`
- `created_at`, `updated_at TIMESTAMPTZ`
- `deleted_at TIMESTAMPTZ NULL` (optional soft delete)

**`roles`**
- `id UUID PK`
- `code VARCHAR(50) UNIQUE NOT NULL` (SUPER_ADMIN, OPERATOR)
- `name VARCHAR(100) NOT NULL`
- `description TEXT NULL`
- `is_system BOOLEAN NOT NULL DEFAULT FALSE`

**`permissions`**
- `id UUID PK`
- `code VARCHAR(100) UNIQUE NOT NULL`
- `description TEXT NULL`

**`user_roles`**
- `user_id UUID FK users`
- `role_id UUID FK roles`
- `assigned_by UUID FK users NULL`
- `assigned_at TIMESTAMPTZ`
- Composite PK (`user_id`, `role_id`)

**`role_permissions`**
- `role_id UUID FK roles`
- `permission_id UUID FK permissions`
- Composite PK (`role_id`, `permission_id`)

**`refresh_tokens`** (or secure token-session table)
- `id UUID PK`
- `user_id UUID FK users`
- `token_hash TEXT UNIQUE NOT NULL`
- `expires_at TIMESTAMPTZ NOT NULL`
- `revoked_at TIMESTAMPTZ NULL`
- `created_at TIMESTAMPTZ`
- Store token hashes, never raw refresh tokens.

### 11.2 Lookup and configuration tables

**`client_classifications`**
- `id UUID PK`
- `name VARCHAR(100) UNIQUE NOT NULL` (e.g. Corporate, School, College, Institutional)
- `description TEXT NULL`
- `is_active BOOLEAN DEFAULT TRUE`
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`trip_categories`**
- `id UUID PK`
- `code VARCHAR(30) UNIQUE NOT NULL` (DOMESTIC, INTERNATIONAL)
- `name VARCHAR(80) NOT NULL`
- `is_active BOOLEAN DEFAULT TRUE`
- `sort_order INTEGER`

**`trip_types`**
- `id UUID PK`
- `code VARCHAR(40) UNIQUE NOT NULL` (INSTITUTE, COMMERCIAL, FTI)
- `name VARCHAR(100) NOT NULL`
- `is_active BOOLEAN DEFAULT TRUE`
- `sort_order INTEGER`

**`planning_modes`**
- `id UUID PK`
- `code VARCHAR(40) UNIQUE NOT NULL` (SELF_PLANNED, TOUR_PLANNER)
- `name VARCHAR(100) NOT NULL`
- `is_active BOOLEAN DEFAULT TRUE`
- `sort_order INTEGER`

**`system_settings`**
- `id UUID PK`
- `setting_key VARCHAR(120) UNIQUE NOT NULL`
- `setting_value JSONB NOT NULL`
- `description TEXT NULL`
- `updated_by UUID FK users`
- `updated_at TIMESTAMPTZ`

Use lookup tables for values managed by administrators. Do not hardcode editable lookup labels in frontend source.

### 11.3 Trips and participants

**`trips`**
- `id UUID PK`
- `trip_reference VARCHAR(40) UNIQUE NOT NULL` (generated by backend)
- `trip_name VARCHAR(200) NOT NULL`
- `client_institution_name VARCHAR(200) NOT NULL`
- `client_classification_id UUID FK client_classifications NULL`
- `trip_category_id UUID FK trip_categories NOT NULL`
- `trip_type_id UUID FK trip_types NOT NULL`
- `planning_mode_id UUID FK planning_modes NOT NULL`
- `duration_days INTEGER NOT NULL CHECK (duration_days > 0)`
- `status VARCHAR(40) NOT NULL` (validated against allowed workflow states)
- `created_by UUID FK users NOT NULL`
- `assigned_to UUID FK users NULL`
- `created_at`, `updated_at`
- `submitted_at TIMESTAMPTZ NULL`
- `approved_at TIMESTAMPTZ NULL`
- `archived_at TIMESTAMPTZ NULL`
- `version INTEGER NOT NULL DEFAULT 1` (optimistic concurrency / revision version)

Do not add origin, destination, travel start/end dates, total nights or description columns as ordinary trip fields.

**`trip_participants`**
- `id UUID PK`
- `trip_id UUID FK trips UNIQUE NOT NULL`
- `student_boys INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `student_girls INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `adult_male INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `adult_female INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `guide_male INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `guide_female INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `updated_at TIMESTAMPTZ`
- Totals can be derived; if cached, enforce that they are recalculated by backend and never treated as user inputs.

### 11.4 Room allocation

**`room_allocations`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `participant_group VARCHAR(20) NOT NULL` (STUDENT, ADULT, GUIDE)
- `gender_group VARCHAR(20) NOT NULL` (BOYS, GIRLS, MALE, FEMALE)
- `persons INTEGER NOT NULL CHECK >= 0`
- `single_rooms INTEGER NOT NULL CHECK >= 0`
- `double_rooms INTEGER NOT NULL CHECK >= 0`
- `triple_rooms INTEGER NOT NULL CHECK >= 0`
- `total_rooms INTEGER NOT NULL CHECK >= 0`
- `accommodated_persons INTEGER NOT NULL CHECK >= 0`
- `allocation_mode VARCHAR(20) NOT NULL` (AUTO, MANUAL)
- `is_valid BOOLEAN NOT NULL DEFAULT TRUE`
- `updated_at TIMESTAMPTZ`
- Unique (`trip_id`, `participant_group`, `gender_group`)
- Validate capacity in service and tests: `single_rooms + 2*double_rooms + 3*triple_rooms = accommodated_persons = persons` for valid allocations.

### 11.5 Transportation

**`flight_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `segment_name VARCHAR(180) NULL`
- `total_airfare_amount NUMERIC(14,2) NOT NULL CHECK >= 0`
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`bus_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `bus_name VARCHAR(180) NULL`
- `cost_per_bus NUMERIC(14,2) NOT NULL CHECK >= 0`
- `bus_count INTEGER NOT NULL CHECK > 0`
- `line_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated/cache only)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`train_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `route_name VARCHAR(180) NULL`
- `cost_per_train_trip NUMERIC(14,2) NOT NULL CHECK >= 0`
- `trip_count INTEGER NOT NULL CHECK > 0`
- `line_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated/cache only)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

### 11.6 Accommodation

**`hotels`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `hotel_name VARCHAR(200) NOT NULL`
- `cost_details TEXT NULL`
- `breakfast_available BOOLEAN NOT NULL DEFAULT FALSE`
- `pricing_basis VARCHAR(40) NOT NULL`
- `base_amount NUMERIC(14,2) NOT NULL CHECK >= 0`
- `quantity NUMERIC(10,2) NULL` (used only when basis requires it)
- `room_count INTEGER NULL CHECK room_count >= 0`
- `calculated_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`hotel_room_assignments`**
- `id UUID PK`
- `hotel_id UUID FK hotels NOT NULL`
- `participant_group VARCHAR(20) NOT NULL`
- `gender_group VARCHAR(20) NOT NULL`
- `single_rooms INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `double_rooms INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- `triple_rooms INTEGER NOT NULL DEFAULT 0 CHECK >= 0`
- Unique (`hotel_id`, `participant_group`, `gender_group`)

Do not infer hotel amount from room assignment. Pricing basis must explicitly define how `base_amount`, `quantity`, room count and duration are applied. If a pricing basis cannot be interpreted unambiguously, block calculation until configured.

### 11.7 Meals

**`meal_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `day_number INTEGER NOT NULL CHECK (day_number > 0)`
- `meal_type VARCHAR(30) NOT NULL` (LUNCH, DINNER by default)
- `hotel_id UUID FK hotels NULL`
- `hotel_name_snapshot VARCHAR(200) NULL` (optional snapshot if hotel is renamed/deleted)
- `total_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK >= 0`
- `requires_confirmation BOOLEAN NOT NULL DEFAULT FALSE`
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`
- Add uniqueness for (`trip_id`, `day_number`, `meal_type`) if the design permits exactly one meal of each type per day. If multiple hotel-split meal rows are required, use a meal-group/sequence key instead; document the chosen model.

Meal totals are group totals. Never multiply by participant count.

### 11.8 Activities, visa, insurance and overheads

**`activity_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `activity_name VARCHAR(200) NOT NULL`
- `cost_type VARCHAR(20) NOT NULL` (PER_PERSON, LUMP_SUM)
- `participant_basis VARCHAR(30) NULL` (STUDENTS_ONLY, ALL_PARTICIPANTS; required for PER_PERSON)
- `cost_amount NUMERIC(14,2) NOT NULL CHECK >= 0`
- `calculated_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`visa_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `country VARCHAR(120) NOT NULL`
- `cost_per_person NUMERIC(14,2) NOT NULL CHECK >= 0`
- `person_count INTEGER NOT NULL CHECK >= 0`
- `line_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`insurance_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `insurance_label VARCHAR(200) NOT NULL`
- `cost_per_person NUMERIC(14,2) NOT NULL CHECK >= 0`
- `person_count INTEGER NOT NULL CHECK >= 0`
- `line_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

**`overhead_entries`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `overhead_name VARCHAR(200) NOT NULL`
- `cost_per_person NUMERIC(14,2) NOT NULL CHECK >= 0`
- `person_count INTEGER NOT NULL CHECK >= 0`
- `line_total NUMERIC(14,2) NOT NULL CHECK >= 0` (backend-calculated)
- `sort_order INTEGER DEFAULT 0`
- `created_at`, `updated_at`

Counts in these three modules are explicit user inputs; do not automatically copy participant totals.

### 11.9 Administrative charges, tax configuration and profit

**`administrative_charge_rules`**
- `id UUID PK`
- `name VARCHAR(150) NOT NULL`
- `charge_type VARCHAR(30) NOT NULL` (FIXED, PER_PERSON, PERCENTAGE)
- `amount_or_rate NUMERIC(14,4) NOT NULL CHECK >= 0`
- `participant_basis VARCHAR(30) NULL` (required for PER_PERSON)
- `percentage_base VARCHAR(50) NULL` (required for PERCENTAGE)
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `effective_from DATE NULL`
- `effective_to DATE NULL`
- `created_by UUID FK users`
- `created_at`, `updated_at`

**`trip_administrative_charges`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `rule_id UUID FK administrative_charge_rules NULL`
- `charge_name VARCHAR(150) NOT NULL`
- `charge_type VARCHAR(30) NOT NULL`
- `configured_value NUMERIC(14,4) NOT NULL`
- `participant_basis VARCHAR(30) NULL`
- `percentage_base VARCHAR(50) NULL`
- `calculated_amount NUMERIC(14,2) NOT NULL CHECK >= 0`
- `calculation_order INTEGER NOT NULL DEFAULT 1`

**`tax_configurations`**
- `id UUID PK`
- `tax_code VARCHAR(20) NOT NULL` (GST, TCS, TDS or future configured code)
- `name VARCHAR(100) NOT NULL`
- `rate NUMERIC(9,4) NOT NULL CHECK rate >= 0`
- `calculation_base VARCHAR(50) NOT NULL`
- `calculation_method VARCHAR(30) NOT NULL`
- `treatment VARCHAR(20) NOT NULL` (ADD, DEDUCT)
- `calculation_order INTEGER NOT NULL`
- `is_enabled BOOLEAN NOT NULL DEFAULT FALSE`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `effective_from DATE NULL`
- `effective_to DATE NULL`
- `created_by UUID FK users`
- `created_at`, `updated_at`

**`trip_tax_settings`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `tax_configuration_id UUID FK tax_configurations NULL`
- `tax_code VARCHAR(20) NOT NULL`
- `enabled BOOLEAN NOT NULL DEFAULT FALSE`
- `rate_snapshot NUMERIC(9,4) NOT NULL`
- `calculation_base_snapshot VARCHAR(50) NOT NULL`
- `calculation_method_snapshot VARCHAR(30) NOT NULL`
- `treatment_snapshot VARCHAR(20) NOT NULL`
- `calculation_order INTEGER NOT NULL`
- `calculated_base NUMERIC(14,2) NOT NULL DEFAULT 0`
- `calculated_amount NUMERIC(14,2) NOT NULL DEFAULT 0`

Snapshot fields ensure a trip's past calculation can be reproduced even if global tax settings later change.

**`profit_configurations`**
- `id UUID PK`
- `trip_id UUID FK trips UNIQUE NOT NULL`
- `enabled BOOLEAN NOT NULL DEFAULT FALSE`
- `profit_type VARCHAR(20) NULL` (FIXED, PERCENTAGE)
- `profit_value NUMERIC(14,4) NULL`
- `percentage_base VARCHAR(50) NULL`
- `calculated_profit NUMERIC(14,2) NOT NULL DEFAULT 0`
- `selling_price NUMERIC(14,2) NULL`
- `selling_price_per_student NUMERIC(14,2) NULL`
- `updated_at TIMESTAMPTZ`

### 11.10 Calculation snapshots

**`trip_cost_calculations`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `trip_version INTEGER NOT NULL`
- `currency_code CHAR(3) NOT NULL DEFAULT 'INR'`
- `rounding_policy VARCHAR(30) NOT NULL`
- `calculation_input JSONB NOT NULL`
- `calculation_result JSONB NOT NULL`
- `transportation_total NUMERIC(14,2) NOT NULL`
- `accommodation_total NUMERIC(14,2) NOT NULL`
- `meals_total NUMERIC(14,2) NOT NULL`
- `activities_total NUMERIC(14,2) NOT NULL`
- `visa_total NUMERIC(14,2) NOT NULL`
- `insurance_total NUMERIC(14,2) NOT NULL`
- `overheads_total NUMERIC(14,2) NOT NULL`
- `base_expense_total NUMERIC(14,2) NOT NULL`
- `administrative_total NUMERIC(14,2) NOT NULL`
- `cost_before_taxes NUMERIC(14,2) NOT NULL`
- `gst_amount NUMERIC(14,2) NOT NULL`
- `tcs_amount NUMERIC(14,2) NOT NULL`
- `tds_amount NUMERIC(14,2) NOT NULL`
- `grand_total NUMERIC(14,2) NOT NULL`
- `total_students INTEGER NOT NULL`
- `cost_per_student NUMERIC(14,2) NULL`
- `calculated_by UUID FK users`
- `calculated_at TIMESTAMPTZ`
- Index (`trip_id`, `trip_version`, `calculated_at DESC`)

Persist a new snapshot on each successful calculation/recalculation or versioned financial change. Do not overwrite the only historical calculation result. The snapshot must contain enough inputs/configuration to reproduce the exact result.

### 11.11 Approval workflow

**`approval_workflows`**
- `id UUID PK`
- `name VARCHAR(150) NOT NULL`
- `is_active BOOLEAN NOT NULL DEFAULT TRUE`
- `created_at`, `updated_at`

**`approval_stages`**
- `id UUID PK`
- `workflow_id UUID FK approval_workflows NOT NULL`
- `stage_order INTEGER NOT NULL`
- `stage_name VARCHAR(120) NOT NULL`
- `approver_role_id UUID FK roles NULL`
- `approver_user_id UUID FK users NULL`
- `is_required BOOLEAN NOT NULL DEFAULT TRUE`
- Unique (`workflow_id`, `stage_order`)

**`trip_approval_instances`**
- `id UUID PK`
- `trip_id UUID FK trips NOT NULL`
- `workflow_id UUID FK approval_workflows NOT NULL`
- `trip_version INTEGER NOT NULL`
- `current_stage_order INTEGER NULL`
- `status VARCHAR(30) NOT NULL`
- `started_at TIMESTAMPTZ`
- `completed_at TIMESTAMPTZ NULL`

**`approval_history`**
- `id UUID PK`
- `approval_instance_id UUID FK trip_approval_instances NOT NULL`
- `trip_id UUID FK trips NOT NULL`
- `stage_order INTEGER NOT NULL`
- `approver_user_id UUID FK users NOT NULL`
- `decision VARCHAR(30) NOT NULL` (APPROVED, REJECTED, REVISION_REQUESTED)
- `comments TEXT NULL`
- `previous_trip_status VARCHAR(40) NOT NULL`
- `new_trip_status VARCHAR(40) NOT NULL`
- `decided_at TIMESTAMPTZ NOT NULL`
- Immutable after insertion.

### 11.12 Audit and notifications

**`audit_logs`**
- `id UUID PK`
- `actor_user_id UUID FK users NULL`
- `action VARCHAR(100) NOT NULL`
- `entity_type VARCHAR(100) NOT NULL`
- `entity_id UUID NULL`
- `before_data JSONB NULL`
- `after_data JSONB NULL`
- `reason TEXT NULL`
- `request_id VARCHAR(100) NULL`
- `ip_address INET NULL`
- `user_agent TEXT NULL`
- `created_at TIMESTAMPTZ NOT NULL`
- Indexes on (`entity_type`, `entity_id`), (`actor_user_id`, `created_at DESC`), (`created_at DESC`).

**`notification_outbox`**
- `id UUID PK`
- `event_type VARCHAR(100) NOT NULL`
- `recipient_email CITEXT NOT NULL`
- `subject TEXT NOT NULL`
- `payload JSONB NOT NULL`
- `status VARCHAR(20) NOT NULL DEFAULT 'PENDING'`
- `attempt_count INTEGER NOT NULL DEFAULT 0`
- `next_attempt_at TIMESTAMPTZ NULL`
- `last_error TEXT NULL`
- `created_at`, `sent_at TIMESTAMPTZ NULL`

### 11.13 Database constraints and indexes

- All child expense tables must have indexed `trip_id` foreign keys and cascade behavior deliberately selected. Prefer preventing accidental loss of financial history; do not blindly cascade-delete approved trips or audit/approval records.
- Use check constraints for positive duration, nonnegative participant counts, nonnegative money, positive bus/train quantities and valid room counts.
- Use unique trip reference and appropriate lookup uniqueness.
- Use `CITEXT` for case-insensitive email uniqueness (enable extension in migration) or normalize email consistently.
- Use optimistic locking/version checks to prevent concurrent edits silently overwriting each other.
- Use transactions for trip updates that modify multiple tables, room recalculation, meal regeneration, calculation snapshots and approval transitions.
- Use restrictive FK behavior for audit and approval records.
- Document every enum/lookup choice and every deletion policy.
- Create Alembic migrations for all schema changes; never rely on `create_all()` as production migration management.

---

## 12. Backend API design

Use `/api/v1/`, consistent response envelopes, Pydantic request/response schemas, pagination, sorting, filtering and clear error codes. Generate OpenAPI documentation.

### Authentication
- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `GET /auth/me`

### Users and permissions
- CRUD `/users`
- CRUD `/roles` and permission assignment endpoints (Super Admin only).

### Lookup/configuration
- CRUD `/client-classifications`
- Read/manage `/trip-categories`, `/trip-types`, `/planning-modes` according to permissions.
- System settings, admin charge rules, tax configurations and approval workflows restricted to Super Admin.

### Trips
- `GET /trips` (pagination/filter/sort)
- `POST /trips`
- `GET /trips/{trip_id}`
- `PATCH /trips/{trip_id}`
- `DELETE /trips/{trip_id}` only for permitted drafts and with safe deletion rules
- `POST /trips/{trip_id}/archive`
- `POST /trips/{trip_id}/duplicate` if enabled and authorized.

### Participants and rooms
- `GET /trips/{trip_id}/participants`
- `PUT /trips/{trip_id}/participants`
- `GET /trips/{trip_id}/room-allocation`
- `PUT /trips/{trip_id}/room-allocation`
- `POST /trips/{trip_id}/room-allocation/recalculate`

### Travel
- CRUD endpoints for `/trips/{trip_id}/flights`
- CRUD endpoints for `/trips/{trip_id}/buses`
- CRUD endpoints for `/trips/{trip_id}/trains`
- `GET /trips/{trip_id}/transportation`

### Accommodation and meals
- CRUD `/trips/{trip_id}/hotels`
- GET/PUT `/trips/{trip_id}/hotel-room-assignments`
- GET/PUT `/trips/{trip_id}/meals`
- `POST /trips/{trip_id}/meals/regenerate` with explicit reconciliation/confirmation behavior.

### Activities, visa, insurance, overheads
- CRUD `/trips/{trip_id}/activities`
- CRUD `/trips/{trip_id}/visa`
- CRUD `/trips/{trip_id}/insurance`
- CRUD `/trips/{trip_id}/overheads`

### Cost configuration and summary
- GET/PUT `/trips/{trip_id}/administrative-charges`
- GET/PUT `/trips/{trip_id}/tax-settings`
- GET/PUT `/trips/{trip_id}/profit`
- `GET /trips/{trip_id}/cost-summary`
- `POST /trips/{trip_id}/cost-summary/recalculate`

### Approvals, history and exports
- `POST /trips/{trip_id}/submit`
- `GET /trips/{trip_id}/approval-history`
- `POST /trips/{trip_id}/approvals/decision`
- `GET /trips/{trip_id}/audit-history` (permission-limited)
- `GET /trips/{trip_id}/export/excel`

Return appropriate HTTP status codes (201 create, 200 success, 204 delete where appropriate, 400/422 validation, 401 unauthenticated, 403 unauthorized, 404 missing, 409 conflict/version mismatch). Do not leak stack traces, SQL or secrets.

---

## 13. Frontend architecture and behavior

Use React + Vite + TypeScript. Use a maintainable component and feature structure. A sensible stack:
- React Router for routing.
- TanStack Query for API server state, caching and invalidation.
- React Hook Form + Zod for form handling and client-side validation.
- A consistent component styling system (CSS modules, Tailwind or another well-organized approach); do not combine several styling systems without reason.
- A typed API client with centralized base URL, auth handling, request IDs and error mapping.
- Use secure token handling. Prefer HttpOnly secure cookies for refresh tokens where deployment supports them; do not store long-lived refresh tokens in localStorage. Protect against CSRF if cookie-based auth is used.
- Environment variable such as `VITE_API_BASE_URL`; no hardcoded localhost URL in production.
- No API secrets in frontend environment variables.
- Do not duplicate backend business formulas in UI. Display calculation values returned by backend.

### Wizard behavior
- Each step has its own route, e.g. `/trips/:tripId/classification`, `/basic-information`, `/participants`, etc.
- Create New starts the wizard.
- Save Draft persists current step and allows later continuation.
- Next Step validates and saves the current step before navigation.
- Previous Step does not discard changes.
- Clicking a completed step allows navigation subject to permissions and unsaved-change confirmation.
- Show completion indicators and missing-required-data status.
- When changing trip duration, reconcile meal rows safely.
- When changing participants, reconcile room allocation safely.
- When changing financial inputs, invalidate/recalculate the summary.
- Use optimistic UI only for non-critical presentation; never show a final saved/calculated state before server confirmation.
- Handle API 401/403/404/409/422 and network errors gracefully.

### Reusable components
Build reusable components for:
- App shell / sidebar stepper / top bar.
- Page heading and section card.
- Selectable option card / radio group.
- Numeric count input.
- Currency input.
- Dynamic entry table with Add/Edit/Delete.
- Confirmation dialog.
- Save status indicator.
- Summary metric cards.
- Room allocation grid/table.
- Calculation breakdown.
- Approval timeline.
- Empty/loading/error states.
- Toast/alert notifications.

---

## 14. Excel export

Generate `.xlsx` using openpyxl on the backend. Excel must match the latest backend calculation snapshot exactly.

Workbook sections/sheets:
1. Trip Information.
2. Participants.
3. Room Allocation.
4. Transportation.
5. Accommodation.
6. Meals.
7. Activities.
8. Visa.
9. Insurance.
10. Overheads.
11. Administrative Charges.
12. Taxes and Deductions.
13. Cost Summary.
14. Profit / Selling Price (only when enabled, or clearly marked disabled).
15. Final Cost Per Student.

Include Trip Reference, classification selections, client, duration, currency, calculation timestamp and version. Use readable column widths, headers, number formats, totals and print layout. Do not recalculate a different formula in Excel; export the backend snapshot. If data changed after the latest calculation, recalculate first or clearly reject export until a current calculation exists.

---

## 15. Security, reliability and operations

- JWT access tokens with short expiry and refresh token rotation/revocation.
- Argon2id password hashing preferred.
- RBAC enforced server-side.
- Rate-limit authentication attempts.
- CORS allowlist from environment.
- HTTPS behind Nginx.
- Secrets only in environment variables or secure secret storage; never commit `.env`.
- PostgreSQL should not be publicly exposed; bind to private Docker network/localhost.
- Validate all request bodies and enforce ownership/assignment access.
- Use SQLAlchemy parameterized ORM queries.
- Safe error messages; detailed logs server-side only.
- Request correlation IDs.
- Database transactions for multi-table operations.
- Audit critical actions.
- Backups and tested restore instructions.
- Health/readiness endpoints.
- Structured logs and log rotation.
- Do not make email delivery failure break trip creation/approval transaction; use outbox/retry.

### Environment variables

Provide `.env.example` with documented placeholders for:
- `APP_ENV`
- `APP_SECRET_KEY`
- `JWT_ACCESS_TOKEN_EXPIRE_MINUTES`
- `JWT_REFRESH_TOKEN_EXPIRE_DAYS`
- `DATABASE_URL`
- `CORS_ORIGINS`
- `FRONTEND_BASE_URL`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_FROM_EMAIL`
- `SMTP_USE_TLS`
- `DEFAULT_CURRENCY`
- `LOG_LEVEL`

Do not put real secrets in example files.

---

## 16. Testing requirements

Use pytest for backend tests and an appropriate frontend test setup (Vitest + React Testing Library).

### Backend unit tests
- Room allocation examples listed in Section 8.
- Zero participants and one-person cases.
- Manual overrides and invalid override behavior.
- Each transportation type and multiple entries.
- Flight amount not multiplied by passenger count.
- Bus/train quantity multiplication.
- Accommodation pricing basis behavior.
- Meal group totals not multiplied by participant count.
- Duration increase/decrease reconciliation preserves amounts.
- Per-person and lump-sum activities.
- Participant basis for activities.
- Visa, insurance and overhead explicit counts.
- Fixed, per-person and percentage admin charges.
- GST only, TCS only, TDS only and all combinations.
- Configurable tax bases and order.
- Adult/guide expenses included in grand total.
- Grand Total divided by student count only.
- Zero-student per-student calculation rejected.
- Profit disabled/enabled and profit kept separate.
- Rounding consistency.

### Backend integration/API tests
- Authentication and refresh/logout.
- Role and permission enforcement.
- CRUD and validation for all modules.
- Trip status transition enforcement.
- Sequential approvals, reject, revision and final approval.
- Self-approval policy.
- Post-approval edit restrictions and revision invalidation.
- Audit log immutability.
- Calculation snapshot reproducibility.
- Excel values equal backend summary.
- Concurrent update/version conflict behavior.

### Frontend tests
- Sidebar navigation and active/completed state.
- Required field validation.
- Draft save and resume.
- Participant totals display.
- Add/edit/delete expense rows.
- Duration/meal reconciliation confirmation.
- Room allocation warning/override flow.
- Cost summary displays API result, not client-derived total.
- Role-based action visibility.
- Approval and locked-trip states.
- Responsive navigation and accessible controls.

Do not mark a module complete until its tests pass.

---

## 17. Decisions that must remain configurable or be clarified

Do not invent or hardcode these business rules:

1. Accommodation pricing basis and exact multiplication semantics.
2. Whether hotel amounts are per hotel, per room category, package, per night or full stay.
3. Whether hotel pricing should multiply by trip duration; only do so if pricing basis says so.
4. Participant basis for per-person activities (Students Only vs All Participants is the initial configurable choice).
5. Participant basis for per-person administrative charges.
6. Tax rates, calculation bases, methods, addition/deduction treatment and calculation sequence.
7. Profit percentage base.
8. Number of approval levels, approvers and workflow assignment rules.
9. Currency changes beyond initial INR and rounding policy.
10. Whether one meal type/day can be split across multiple hotels or multiple rows.

Where a choice is unresolved, create a configurable field and block final calculation/submission if a required calculation rule is missing. Surface the unresolved setting to an authorized administrator. Do not silently assume a formula.

---

## 18. Confirmed business rules — never change

- Duration is manually entered as a positive integer.
- Do not add origin, destination, start date, end date, total nights or trip description fields.
- Trip Category, Trip Type and Planning Mode are distinct screenshot-driven selections.
- Client Classification is separate from those three selections.
- Students, adults and guides are counted separately by gender.
- Room allocation is gender-separated; prefer doubles, triples only when required for odd group sizes, and singles for a group of exactly one.
- Meal amount is the total for the entire group for that meal.
- Flight entry amount is a total for that flight entry and is not multiplied by headcount.
- Bus and train entries multiply their unit cost by their explicitly entered number.
- Visa, insurance and overhead counts are explicitly entered; do not infer them from participants.
- All expenses, including adult and guide expenses, are included in Grand Total.
- Final Cost Per Student = Grand Total ÷ Total Students, never total participants.
- Zero students means no per-student calculation.
- GST, TCS and TDS are independent and combinable.
- TDS is treated as a deduction where configured/applicable.
- Profit is optional, separate from expenses and disabled by default.
- Backend is authoritative for all calculations.
- Excel must match the backend calculation snapshot.
- Preserve data during room/meal recalculation; no silent deletion or overwrite.
- Keep approval history and audit history.
- No mock data as real data; no hardcoded tax/profit/admin rates.
- Frontend and backend are separate applications; UI must consume APIs.

---

## 19. Deployment and documentation deliverables

Provide:
1. Complete frontend source.
2. Complete FastAPI backend source.
3. PostgreSQL schema via SQLAlchemy models and Alembic migrations.
4. Pydantic schemas and documented APIs.
5. Authentication and RBAC.
6. All 11 workflow pages plus All Trips and Create New.
7. Room allocation service.
8. Transportation, accommodation, meals, activities, visa, insurance and overhead modules.
9. Central calculation engine, tax/admin/profit services.
10. Approval workflow, audit log and SMTP notification outbox.
11. Excel export.
12. Automated backend and frontend tests.
13. Dockerfiles and Docker Compose.
14. `.env.example` files.
15. Nginx reverse proxy configuration.
16. Database backup and restore scripts/instructions.
17. API and frontend setup documentation.
18. Hostinger Ubuntu VPS deployment guide suitable for a 4 GB RAM VPS, including firewall, Docker, PostgreSQL, Nginx, HTTPS, environment variables, migrations, initial Super Admin creation, backup schedule and update/rollback procedure.

### Final acceptance criteria

The application is accepted only when:
- A Super Admin can log in, manage users and configure lookups/settings.
- An Operator can create a trip, complete all 11 pages, save and resume a draft.
- Participant totals and room allocations are correct and validated.
- All expense entries persist and calculate correctly.
- Cost Summary is generated by the backend and is reproducible.
- Cost per student uses total students only.
- Approval stages enforce sequence and final approval locks the sheet.
- Audit and approval history are retained.
- Excel matches the backend summary exactly.
- Frontend works against the deployed API from a separate browser/device.
- Tests pass and deployment/backup/restore documentation is usable.

**Begin by presenting the schema/ERD, calculation architecture, route map and phased implementation plan. Then implement the complete project incrementally. Do not omit the frontend; it is part of this project now.**
