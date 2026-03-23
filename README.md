# Local Apple Health Dashboard (v0.1)

Local-first Apple Health dashboard built with Next.js, TypeScript, Prisma, and SQLite.

## Scope
- Local only (no cloud backend)
- No auth
- Manual Apple Health XML import
- Single-user local tool

## Supported metrics (v0.1)
- sleep duration (asleep-only)
- heart rate
- resting heart rate
- HRV (SDNN)
- respiratory rate
- wrist temperature
- steps
- active energy burned
- workouts

## Pages
- `/upload`: import Apple Health XML
- `/`: dashboard cards + readiness
- `/trends`: 7D / 14D / 30D / 3M / 6M trends
- `/records`: normalized record debug table

## Setup
```bash
npm install
npm run prisma:generate
```

### Database initialization
Prisma schema is defined in `prisma/schema.prisma`.

If `prisma migrate dev` works in your environment:
```bash
npx prisma migrate dev --name init
```

If Prisma migration engine fails (current environment issue), use the included SQL fallback:
```bash
sqlite3 prisma/dev.db < prisma/init.sql
```

## Run
```bash
npm run dev
```
Then open `http://localhost:3000`.

## Apple Health export
1. On iPhone: Health app -> profile icon -> Export All Health Data.
2. AirDrop/share the ZIP to your Mac.
3. Unzip and locate `export.xml`.
4. Open `/upload` and import `export.xml`.

## Import behavior
- Deterministic `sourceRecordKey` prevents duplicates on re-import.
- Unsupported Apple record types are skipped safely.
- Import response includes `unsupportedByType` counts.
- Daily summaries are recomputed for the affected date window.

## Optional pre-filter for large exports
You can reduce `export.xml` before importing:

```bash
npm run filter:health-xml -- --input /path/to/export.xml
```

This writes `export_filtered_12m.xml` next to the input file by default:
- keeps only supported `Record` types and `Workout` nodes
- applies a default cutoff of last 12 months

Full supported-history mode:

```bash
npm run filter:health-xml -- --input /path/to/export.xml --no-cutoff
```

This writes `export_filtered_full_supported.xml` by default.

Optional explicit cutoff:

```bash
npm run filter:health-xml -- --input /path/to/export.xml --cutoff 2025-03-22
```

## Trends behavior
- `7D`, `14D`, `30D`: daily points
- `3M`, `6M`: weekly grouped averages

## Limitations (v0.1)
- Manual XML import only (no iPhone HealthKit bridge yet)
- No background sync
- No cloud sync
- No auth or multi-user support
- Readiness is heuristic (`green`, `yellow`, `red`), not medical advice
