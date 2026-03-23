# Local Apple Health Dashboard MVP

Implement a local-first web app inside the existing `health` folder.

## Goal
Build a web app that:
1. accepts a manually exported Apple Health XML file,
2. parses and normalizes selected health metrics,
3. stores them locally,
4. renders a dashboard and trend views.

This is a **local-only MVP**.
Do not use a cloud backend.
Do not add auth.
Do not build the iPhone HealthKit sync app yet.

## Stack
- Next.js
- TypeScript
- App Router
- Prisma
- SQLite
- fast-xml-parser
- Recharts
- date-fns

## Supported metrics
Only support:
- sleep duration
- heart rate
- resting heart rate
- HRV (SDNN)
- respiratory rate
- wrist temperature
- steps
- active energy burned
- workouts

Ignore unsupported record types for now, but make debugging easy.

## Routes / pages
Build these pages:

### `/upload`
- upload Apple Health XML
- import button
- loading state
- success/error state
- summary of imported/skipped records

### `/`
Main dashboard:
- readiness status
- sleep hours
- resting heart rate
- HRV
- respiratory rate
- wrist temperature
- steps
- active energy

### `/trends`
Add a range selector with:
- 7D
- 14D
- 30D
- 3M
- 6M

Rules:
- 7D / 14D / 30D = daily points
- 3M / 6M = weekly grouped averages

Charts:
- sleep duration
- resting heart rate
- HRV
- respiratory rate
- wrist temperature
- steps
- active energy
- workout minutes

Also show compact summary comparisons where useful:
- current average
- previous period average
- delta

### `/records`
Debug page:
- list normalized records
- filter by metric type
- filter by date

## Suggested structure
Use or adapt this structure:

health/
- prisma/schema.prisma
- src/app/page.tsx
- src/app/upload/page.tsx
- src/app/trends/page.tsx
- src/app/records/page.tsx
- src/app/api/import-health/route.ts
- src/components/MetricCard.tsx
- src/components/TrendRangeTabs.tsx
- src/components/TrendChart.tsx
- src/components/UploadForm.tsx
- src/components/RecordsTable.tsx
- src/lib/db.ts
- src/lib/health/metricMappings.ts
- src/lib/health/parseHealthXml.ts
- src/lib/health/normalizeRecord.ts
- src/lib/health/importHealthRecords.ts
- src/lib/health/aggregateDailySummaries.ts
- src/lib/health/readiness.ts
- src/types/health.ts
- README.md

## Prisma models
Create 3 models:

### ImportJob
Fields:
- id
- fileName
- importedAt
- parserVersion
- recordCount

### HealthRecord
Fields:
- id
- sourceRecordKey (unique)
- metricType
- sourceName
- unit
- valueNumber
- valueText
- startAt
- endAt
- importJobId

Add an index on:
- metricType
- startAt

### DailySummary
Fields:
- id
- date (unique)
- sleepHours
- restingHeartRateAvg
- heartRateAvg
- hrvAvg
- respiratoryRateAvg
- wristTempAvg
- steps
- activeEnergyKcal
- workoutMinutes
- readinessStatus
- createdAt
- updatedAt

## Internal metric names
Use:

export type MetricType =
  | "sleep_duration"
  | "heart_rate"
  | "resting_heart_rate"
  | "hrv_sdnn"
  | "respiratory_rate"
  | "wrist_temperature"
  | "steps"
  | "active_energy"
  | "workout";

## Apple type mapping
At minimum support:
- HKQuantityTypeIdentifierHeartRate -> heart_rate
- HKQuantityTypeIdentifierRestingHeartRate -> resting_heart_rate
- HKQuantityTypeIdentifierHeartRateVariabilitySDNN -> hrv_sdnn
- HKQuantityTypeIdentifierRespiratoryRate -> respiratory_rate
- HKQuantityTypeIdentifierStepCount -> steps
- HKQuantityTypeIdentifierActiveEnergyBurned -> active_energy
- HKCategoryTypeIdentifierSleepAnalysis -> sleep_duration
- HKQuantityTypeIdentifierAppleSleepingWristTemperature -> wrist_temperature

Also support workouts if present.

## Import API
Create `POST /api/import-health`

It should:
- accept XML upload
- parse supported records
- normalize them
- deduplicate them
- store them
- recompute daily summaries
- return import stats JSON

Use a deterministic `sourceRecordKey` built from:
- Apple type
- source name
- start date
- end date
- value

Re-importing the same file should not create duplicates.

## Aggregation
Compute daily summaries for each date:
- sleep hours
- avg heart rate
- avg resting heart rate
- avg HRV
- avg respiratory rate
- avg wrist temperature
- steps total
- active energy total
- workout minutes total

## Readiness
Implement simple rule-based readiness:
- green
- yellow
- red

Keep it heuristic and easy to understand.

## Code quality
- TypeScript everywhere
- small focused functions
- readable naming
- defensive parsing
- easy debugging
- no overengineering

## Deliverables
Produce:
1. Prisma schema
2. core types
3. XML parser + normalization
4. import API route
5. daily aggregation logic
6. readiness helper
7. upload page
8. dashboard page
9. trends page
10. records page
11. concise README

Optimize for:
- local usability
- maintainability
- future extension
