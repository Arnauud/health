# STARTER_BUILD_CHECKLIST.md

# Local Apple Health Dashboard — Starter Build Checklist

## Goal
Build v0.1 of a local-only Apple Health dashboard web app inside the existing `health` folder.

The app should allow me to:
- export Apple Health data from iPhone as XML,
- upload that XML into the local app,
- parse and store selected health metrics locally,
- visualize them in a dashboard and trends page.

---

## Phase 0 — Project setup

### 0.1 Confirm project base
- [ ] Confirm the `health` folder is the project root
- [ ] Confirm package manager choice (`npm` unless already using another)
- [ ] Confirm Next.js App Router setup
- [ ] Confirm TypeScript is enabled

### 0.2 Install dependencies
- [ ] Install Prisma
- [ ] Install `@prisma/client`
- [ ] Install `fast-xml-parser`
- [ ] Install `recharts`
- [ ] Install `date-fns`

Example target dependencies:
- prisma
- @prisma/client
- fast-xml-parser
- recharts
- date-fns

### 0.3 Initialize Prisma
- [ ] Run Prisma init
- [ ] Configure SQLite datasource
- [ ] Ensure local DB path is valid

### 0.4 Basic app sanity check
- [ ] App runs locally
- [ ] No TypeScript errors on clean boot
- [ ] No broken default routes

---

## Phase 1 — Data model

### 1.1 Create Prisma schema
- [ ] Add `ImportJob` model
- [ ] Add `HealthRecord` model
- [ ] Add `DailySummary` model

### 1.2 Add required fields
#### ImportJob
- [ ] `id`
- [ ] `fileName`
- [ ] `importedAt`
- [ ] `parserVersion`
- [ ] `recordCount`

#### HealthRecord
- [ ] `id`
- [ ] `sourceRecordKey`
- [ ] `metricType`
- [ ] `sourceName`
- [ ] `unit`
- [ ] `valueNumber`
- [ ] `valueText`
- [ ] `startAt`
- [ ] `endAt`
- [ ] `importJobId`

#### DailySummary
- [ ] `id`
- [ ] `date`
- [ ] `sleepHours`
- [ ] `restingHeartRateAvg`
- [ ] `heartRateAvg`
- [ ] `hrvAvg`
- [ ] `respiratoryRateAvg`
- [ ] `wristTempAvg`
- [ ] `steps`
- [ ] `activeEnergyKcal`
- [ ] `workoutMinutes`
- [ ] `readinessStatus`
- [ ] `createdAt`
- [ ] `updatedAt`

### 1.3 Constraints and indexes
- [ ] Make `HealthRecord.sourceRecordKey` unique
- [ ] Make `DailySummary.date` unique
- [ ] Add index on `HealthRecord(metricType, startAt)`

### 1.4 Apply schema
- [ ] Run initial migration
- [ ] Generate Prisma client
- [ ] Verify DB file is created locally

---

## Phase 2 — Types and mappings

### 2.1 Create app health types
- [ ] Add `src/types/health.ts`
- [ ] Define `MetricType`

Target metric types:
- [ ] `sleep_duration`
- [ ] `heart_rate`
- [ ] `resting_heart_rate`
- [ ] `hrv_sdnn`
- [ ] `respiratory_rate`
- [ ] `wrist_temperature`
- [ ] `steps`
- [ ] `active_energy`
- [ ] `workout`

### 2.2 Add normalized record type
- [ ] Create `NormalizedHealthRecord` type
- [ ] Include `sourceRecordKey`
- [ ] Include metric type and time range
- [ ] Include optional numeric/text values

### 2.3 Create metric mapping file
- [ ] Add `src/lib/health/metricMappings.ts`
- [ ] Map Apple Health identifiers to internal metric types

Required mappings:
- [ ] `HKQuantityTypeIdentifierHeartRate`
- [ ] `HKQuantityTypeIdentifierRestingHeartRate`
- [ ] `HKQuantityTypeIdentifierHeartRateVariabilitySDNN`
- [ ] `HKQuantityTypeIdentifierRespiratoryRate`
- [ ] `HKQuantityTypeIdentifierStepCount`
- [ ] `HKQuantityTypeIdentifierActiveEnergyBurned`
- [ ] `HKCategoryTypeIdentifierSleepAnalysis`
- [ ] `HKQuantityTypeIdentifierAppleSleepingWristTemperature`

### 2.4 Defensive mapping behavior
- [ ] Unsupported types return `null` or equivalent
- [ ] Unsupported types are easy to inspect/debug

---

## Phase 3 — XML parsing

### 3.1 Create parser module
- [ ] Add `src/lib/health/parseHealthXml.ts`

### 3.2 Read XML file content
- [ ] Accept XML as text/string
- [ ] Parse safely with `fast-xml-parser`
- [ ] Handle invalid XML with a readable error

### 3.3 Parse supported record nodes
- [ ] Parse `<Record>` nodes
- [ ] Detect whether `<Workout>` nodes also exist
- [ ] Handle both single object and array cases defensively

### 3.4 Normalize records
- [ ] Convert Apple records into internal normalized records
- [ ] Normalize dates into JS `Date`
- [ ] Normalize numeric values
- [ ] Preserve units where useful
- [ ] Preserve source name where available

### 3.5 Dedupe key generation
- [ ] Build deterministic `sourceRecordKey`
- [ ] Include Apple type
- [ ] Include source name
- [ ] Include start date
- [ ] Include end date
- [ ] Include value

### 3.6 Ignore unsupported records safely
- [ ] Skip unsupported record types
- [ ] Count skipped records
- [ ] Make skipped types easy to inspect in logs or debug output

---

## Phase 4 — Import pipeline

### 4.1 Create import helper
- [ ] Add `src/lib/health/importHealthRecords.ts`

### 4.2 Create import job
- [ ] Save `ImportJob` before inserting records
- [ ] Store file name
- [ ] Store parser version

### 4.3 Insert records
- [ ] Insert supported normalized records
- [ ] Prevent duplicates using `sourceRecordKey`
- [ ] Support safe re-import of the same file

### 4.4 Return useful import summary
- [ ] Imported count
- [ ] Skipped count
- [ ] Date range from imported data
- [ ] Optional unsupported type summary if easy

---

## Phase 5 — Aggregation logic

### 5.1 Create aggregator
- [ ] Add `src/lib/health/aggregateDailySummaries.ts`

### 5.2 Compute daily values
For each date:
- [ ] Sleep hours
- [ ] Average heart rate
- [ ] Average resting heart rate
- [ ] Average HRV
- [ ] Average respiratory rate
- [ ] Average wrist temperature
- [ ] Total steps
- [ ] Total active energy
- [ ] Total workout minutes

### 5.3 Upsert daily summaries
- [ ] Create missing summaries
- [ ] Update existing summaries
- [ ] Keep aggregation repeatable and deterministic

### 5.4 Recompute affected date range
- [ ] Only recompute dates impacted by the import if practical
- [ ] Otherwise recompute all summaries for simplicity in v0.1

---

## Phase 6 — Readiness scoring

### 6.1 Create readiness helper
- [ ] Add `src/lib/health/readiness.ts`

### 6.2 Implement simple rule-based logic
- [ ] Green
- [ ] Yellow
- [ ] Red

### 6.3 Heuristic expectations
- [ ] Sleep contributes to readiness
- [ ] Resting HR contributes to readiness
- [ ] HRV contributes to readiness
- [ ] Keep logic understandable
- [ ] Do not overengineer

### 6.4 Store readiness
- [ ] Write `readinessStatus` onto daily summaries

---

## Phase 7 — API route

### 7.1 Create import API route
- [ ] Add `src/app/api/import-health/route.ts`

### 7.2 Accept file upload
- [ ] Handle multipart form data
- [ ] Validate file exists
- [ ] Validate content is XML-ish enough for MVP

### 7.3 Run import pipeline
- [ ] Parse XML
- [ ] Normalize records
- [ ] Insert records
- [ ] Aggregate summaries

### 7.4 Return JSON result
Expected response shape:
- [ ] `status`
- [ ] `importedCount`
- [ ] `skippedCount`
- [ ] `dateRange`

### 7.5 Error handling
- [ ] Invalid file error
- [ ] Invalid XML error
- [ ] Import failure error
- [ ] Developer-readable messages

---

## Phase 8 — Upload page

### 8.1 Create upload page
- [ ] Add `src/app/upload/page.tsx`

### 8.2 Create upload UI
- [ ] File input
- [ ] Import button
- [ ] Loading state
- [ ] Success state
- [ ] Error state

### 8.3 Create upload component if useful
- [ ] Add `src/components/UploadForm.tsx`

### 8.4 Show result summary
- [ ] Imported records count
- [ ] Skipped records count
- [ ] Date range summary

---

## Phase 9 — Homepage dashboard

### 9.1 Create homepage
- [ ] Add `src/app/page.tsx`

### 9.2 Create reusable metric cards
- [ ] Add `src/components/MetricCard.tsx`

### 9.3 Show core dashboard metrics
- [ ] Readiness status
- [ ] Sleep hours
- [ ] Resting heart rate
- [ ] HRV
- [ ] Respiratory rate
- [ ] Wrist temperature
- [ ] Steps
- [ ] Active energy

### 9.4 Empty states
- [ ] Friendly empty state when no imports exist
- [ ] Clear CTA to go to `/upload`

---

## Phase 10 — Trends page

### 10.1 Create trends page
- [ ] Add `src/app/trends/page.tsx`

### 10.2 Add range selector
- [ ] 7D
- [ ] 14D
- [ ] 30D
- [ ] 3M
- [ ] 6M

### 10.3 Create trend tabs component
- [ ] Add `src/components/TrendRangeTabs.tsx`

### 10.4 Range behavior
- [ ] 7D = last 7 days
- [ ] 14D = last 14 days
- [ ] 30D = last 30 days
- [ ] 3M = last 90 days
- [ ] 6M = last 180 days

### 10.5 Aggregation behavior by range
- [ ] 7D / 14D / 30D use daily points
- [ ] 3M / 6M use weekly grouped averages

### 10.6 Create chart component
- [ ] Add `src/components/TrendChart.tsx`

### 10.7 Add charts
- [ ] Sleep duration
- [ ] Resting heart rate
- [ ] HRV
- [ ] Respiratory rate
- [ ] Wrist temperature
- [ ] Steps
- [ ] Active energy
- [ ] Workout minutes

### 10.8 Add compact summary comparisons
Where useful:
- [ ] Current average
- [ ] Previous period average
- [ ] Delta up/down/stable

---

## Phase 11 — Records debug page

### 11.1 Create records page
- [ ] Add `src/app/records/page.tsx`

### 11.2 Create records table
- [ ] Add `src/components/RecordsTable.tsx`

### 11.3 Records filters
- [ ] Filter by metric type
- [ ] Filter by date
- [ ] Show useful columns for debugging

### 11.4 Table content
Recommended columns:
- [ ] metricType
- [ ] sourceName
- [ ] unit
- [ ] valueNumber / valueText
- [ ] startAt
- [ ] endAt
- [ ] sourceRecordKey

---

## Phase 12 — Shared utilities

### 12.1 DB helper
- [ ] Add `src/lib/db.ts`

### 12.2 Date helpers
- [ ] Add range helpers
- [ ] Add daily vs weekly grouping helpers
- [ ] Add previous-period comparison helpers if needed

### 12.3 Keep utility code small
- [ ] No giant util files
- [ ] Clear names
- [ ] No duplicate logic across routes/pages

---

## Phase 13 — README and developer usability

### 13.1 Create README
- [ ] Explain what the app does
- [ ] Explain local-only scope
- [ ] Explain setup
- [ ] Explain how to run
- [ ] Explain how to export Apple Health XML from iPhone
- [ ] Explain how to import data into the app

### 13.2 Setup instructions
- [ ] Install dependencies
- [ ] Prisma migration
- [ ] Start dev server

### 13.3 Known limitations
- [ ] Manual XML import only in v0.1
- [ ] No iPhone sync app yet
- [ ] No multi-user support
- [ ] No cloud sync

---

## Phase 14 — Validation checklist

### Import validation
- [ ] XML file uploads successfully
- [ ] Invalid XML fails gracefully
- [ ] Supported records are parsed
- [ ] Unsupported records are skipped safely
- [ ] Re-import does not create duplicates

### Data validation
- [ ] Records exist in SQLite
- [ ] Daily summaries are generated
- [ ] Readiness status is populated

### UI validation
- [ ] Homepage renders without imported data
- [ ] Homepage renders after import
- [ ] Trends page switches ranges correctly
- [ ] 3M / 6M use weekly grouped averages
- [ ] Records page helps verify parsed data

### Dev quality validation
- [ ] `npm run lint` passes if configured
- [ ] TypeScript passes
- [ ] No obvious giant unmaintainable files
- [ ] README is usable

---

## Definition of done

The task is done when:
- [ ] the app runs locally,
- [ ] I can upload an Apple Health XML export,
- [ ] selected metrics are imported into SQLite,
- [ ] re-import does not duplicate records,
- [ ] the homepage shows a useful dashboard,
- [ ] the trends page supports 7D / 14D / 30D / 3M / 6M,
- [ ] the records page makes parser validation easy.

---

## Nice-to-have only if easy

- [ ] Drag-and-drop upload
- [ ] Import history card
- [ ] Unsupported record type summary
- [ ] Simple charts empty states
- [ ] Better formatting for units

---

## Explicitly out of scope

- [ ] iPhone HealthKit bridge app
- [ ] direct Apple Watch connectivity
- [ ] public deployment
- [ ] authentication
- [ ] multi-user support
- [ ] cloud sync
- [ ] AI analysis
- [ ] notifications
- [ ] polished branding
