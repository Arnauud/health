# CURRENT_TASK.md

# Local Apple Health Dashboard — Current Task

## Task
Build v0.1 of a local-only Apple Health dashboard web app inside the existing `health` folder.

## Product outcome
The app should let me:
1. export Apple Health data from my iPhone as XML,
2. upload that XML into the local app,
3. parse and store selected health metrics locally,
4. view those metrics in a dashboard and trend pages.

## Current implementation target
Deliver the first complete MVP with:
- XML upload
- local parsing
- local SQLite storage
- dashboard homepage
- trends page
- raw records debug page

## Stack
- Next.js
- TypeScript
- App Router
- Prisma
- SQLite
- fast-xml-parser
- Recharts
- date-fns

## Supported metrics in scope
- sleep duration
- heart rate
- resting heart rate
- HRV (SDNN)
- respiratory rate
- wrist temperature
- steps
- active energy burned
- workouts

## Routes to build
- `/upload`
- `/`
- `/trends`
- `/records`
- `POST /api/import-health`

## Trends requirements
Trend ranges must be:
- 7D
- 14D
- 30D
- 3M
- 6M

Aggregation behavior:
- 7D / 14D / 30D = daily points
- 3M / 6M = weekly grouped averages

Metrics shown on trends page:
- sleep duration
- resting heart rate
- HRV
- respiratory rate
- wrist temperature
- steps
- active energy
- workout minutes

## Required database models
### ImportJob
Track uploaded XML import jobs.

### HealthRecord
Store normalized imported samples.

### DailySummary
Store precomputed daily metrics for dashboard/trends.

## Important implementation rules
- local-first only
- no auth
- no cloud backend
- no multi-user support
- no iPhone sync app yet
- no AI features
- no overengineering

## Readiness logic
Use a simple rule-based status:
- green
- yellow
- red

This should be heuristic and understandable, not complex.

## Key technical requirements
- deduplicate imports safely using a deterministic `sourceRecordKey`
- support re-import without duplicates
- ignore unsupported Apple Health records safely
- keep parser/debugging easy to inspect
- keep code modular and readable

## Deliverables expected
1. Prisma schema
2. health types
3. metric mappings
4. XML parser
5. normalization/import pipeline
6. daily summary aggregation
7. readiness helper
8. upload page
9. homepage dashboard
10. trends page
11. raw records page
12. README with setup and run instructions

## Definition of done
The task is done when:
- I can run the app locally
- I can upload an Apple Health XML export
- supported records are imported into SQLite
- re-import does not duplicate records
- homepage shows useful metric cards
- trends page supports 7D / 14D / 30D / 3M / 6M
- records page helps validate imported data

## Nice-to-have only if easy
- compact import summary card
- unsupported record count in import response
- simple empty states
- clean developer-friendly UI

## Out of scope for this task
- HealthKit iPhone bridge app
- background sync
- auth
- deployment
- polished branding
- advanced scoring
- notifications
