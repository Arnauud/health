# PROJECT_RECAP.md

# Local Apple Health Dashboard — Project Recap

## 1) Product snapshot

This project is a **local-first Apple Health dashboard web app**.

The goal is to let a single user:

1. export Apple Health data from their iPhone,
2. upload that exported file into a local web app,
3. parse and store selected health metrics locally,
4. visualize those metrics in a useful dashboard and trend views.

This is **not** a watch app.
This is **not** a cloud SaaS product.
This is **not** a public internet product in v0.1.

The product is intended to run locally on the user's machine, with local storage and no required cloud backend.

---

## 2) Core product goal

The app should provide a practical visual interface for Apple Health data that is easier to review than the raw Health export and more customizable than the default Apple Health UI.

The first version focuses on:

- local data import,
- reliable parsing,
- clean visualization,
- useful time-based trend analysis,
- simple readiness interpretation.

---

## 3) Official data source and product assumptions

### Primary source
The data source for v0.1 is the user's **Apple Health export XML file** from iPhone.

### Important architecture assumption
Apple Watch health data is not being read directly by the browser or web app.

The intended data flow for v0.1 is:

**Apple Watch → iPhone Health app → manual XML export → local web app**

### Future architecture assumption
A later v2 may introduce a small iPhone bridge app using HealthKit to sync data automatically to the local app, but that is explicitly out of scope for the current MVP.

---

## 4) Scope for v0.1

### Included
The MVP should support:

- manual Apple Health XML import
- local parsing
- local SQLite storage
- daily health summaries
- dashboard cards
- trend charts
- raw imported records inspection
- safe re-import without duplicate records

### Supported metrics
Only these metrics are in scope for v0.1:

- sleep duration
- heart rate
- resting heart rate
- HRV (SDNN)
- respiratory rate
- wrist temperature
- steps
- active energy burned
- workouts

### Excluded
The MVP should not include:

- direct Apple Watch connectivity
- HealthKit sync bridge app
- authentication
- multi-user support
- cloud sync
- public deployment requirements
- AI interpretation
- notifications
- advanced readiness scoring
- strong branding/polish

---

## 5) Product principles

### Local-first
The app should work fully locally for the first version.

### Maintainable
The codebase should stay readable, modular, and easy to debug.

### Practical
The UI should feel like a useful local tool, not a marketing site.

### Debuggable
Parser behavior and imported records should be easy to inspect.

### Future-extensible
The structure should make it easy to later add HealthKit-based iPhone sync.

---

## 6) User experience goals

The app should feel simple and clear.

### Primary user flows

#### Flow 1 — Import
- user opens upload page
- user selects Apple Health XML export
- app imports supported records
- app shows import summary

#### Flow 2 — Dashboard review
- user opens homepage
- user sees key daily metrics and readiness status
- user quickly understands current state

#### Flow 3 — Trend review
- user opens trends page
- user switches between multiple time windows
- user sees meaningful changes over time

#### Flow 4 — Debug / validation
- user opens records page
- user checks imported normalized records
- user validates parser output

---

## 7) Trend requirements

The trends page is one of the most important parts of the app.

### Required trend ranges
The app must support:

- 7D
- 14D
- 30D
- 3M
- 6M

### Range definitions
- 7D = last 7 calendar days
- 14D = last 14 calendar days
- 30D = last 30 calendar days
- 3M = last 90 calendar days
- 6M = last 180 calendar days

### Aggregation behavior
- 7D / 14D / 30D should use daily points
- 3M / 6M should use weekly grouped averages

### Trend metrics
The trends page should show:

- sleep duration
- resting heart rate
- HRV
- respiratory rate
- wrist temperature
- steps
- active energy
- workout minutes

### Comparison summaries
Where useful, the page should also show:
- current period average
- previous period average
- delta or direction of change

---

## 8) Readiness philosophy

The readiness feature is meant to be simple and useful, not medically authoritative.

### v0.1 readiness states
- green
- yellow
- red

### Intent
Use a small rule-based heuristic based mainly on:
- sleep
- resting heart rate
- HRV

This should remain:
- understandable
- easy to debug
- easy to adjust later

This is not intended to be a medical score.

---

## 9) Technical stack

The intended stack for v0.1 is:

- Next.js
- TypeScript
- App Router
- Prisma
- SQLite
- fast-xml-parser
- Recharts
- date-fns

### Why this stack
- simple local development
- strong TypeScript support
- easy local database setup
- enough charting for dashboard needs
- low operational complexity

---

## 10) Data architecture

### Main models
The app should use 3 primary models:

#### ImportJob
Tracks each uploaded import

#### HealthRecord
Stores normalized imported records

#### DailySummary
Stores precomputed daily aggregates for dashboard/trends

### Import philosophy
The imported XML is raw source material, not a directly usable app schema.

The system should:
- whitelist supported types
- normalize them into a stable internal format
- deduplicate repeat imports
- aggregate them into daily summaries

### Dedupe philosophy
A deterministic `sourceRecordKey` must be used so that re-importing the same XML file does not create duplicate records.

---

## 11) Pages and routes

### Pages
Required pages:

- `/upload`
- `/`
- `/trends`
- `/records`

### API route
Required route:

- `POST /api/import-health`

---

## 12) Expected file structure

The project is expected to roughly follow this structure:

```txt
health/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── page.tsx
│   │   ├── upload/page.tsx
│   │   ├── trends/page.tsx
│   │   ├── records/page.tsx
│   │   └── api/import-health/route.ts
│   ├── components/
│   │   ├── MetricCard.tsx
│   │   ├── TrendRangeTabs.tsx
│   │   ├── TrendChart.tsx
│   │   ├── UploadForm.tsx
│   │   └── RecordsTable.tsx
│   ├── lib/
│   │   ├── db.ts
│   │   └── health/
│   │       ├── metricMappings.ts
│   │       ├── parseHealthXml.ts
│   │       ├── normalizeRecord.ts
│   │       ├── importHealthRecords.ts
│   │       ├── aggregateDailySummaries.ts
│   │       └── readiness.ts
│   └── types/
│       └── health.ts
└── README.md
