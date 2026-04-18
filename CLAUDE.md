# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

LTI (Talent Tracking System) is a full-stack ATS (Applicant Tracking System) with a React frontend and Express/TypeScript backend using Prisma ORM with PostgreSQL.

## Commands

### Database
```sh
# Start PostgreSQL via Docker (required before running backend)
docker-compose up -d

# Apply migrations
cd backend && npx prisma migrate dev

# Regenerate Prisma client after schema changes
cd backend && npm run prisma:generate
```

### Backend (`cd backend`)
```sh
npm install          # Install dependencies
npm run dev          # Development server with hot reload (ts-node-dev)
npm run build        # Compile TypeScript to dist/
npm start            # Run compiled output
npm test             # Run Jest tests
```

### Frontend (`cd frontend`)
```sh
npm install          # Install dependencies
npm start            # Dev server at http://localhost:3000
npm run build        # Production build
npm test             # Run Jest tests
```

### Root-level tests
```sh
npm test             # Runs Jest from the root (picks up root-level test files)
```

To run a single test file:
```sh
cd backend && npx jest path/to/test.test.ts
```

## Architecture

### Backend — Clean Architecture layers

```
backend/src/
  index.ts                          # Express app entry point; attaches PrismaClient to req
  routes/candidateRoutes.ts         # Route definitions → delegates to controllers
  presentation/
    controllers/candidateController.ts
    validator.ts                    # Input validation (name, email, phone, date, address, CV)
  application/
    services/candidateService.ts    # Orchestrates domain models + validation
    services/fileUploadService.ts   # multer-based file upload handler
  domain/
    models/Candidate.ts             # Active Record pattern: holds Prisma calls + static findOne()
    models/Education.ts
    models/WorkExperience.ts
    models/Resume.ts
```

**Key patterns:**
- Domain models use the **Active Record** pattern — each model class has its own `save()` and `findOne()` methods that call Prisma directly.
- `PrismaClient` is instantiated inside each model file (not shared via DI).
- `candidateService.ts` coordinates saving a candidate and its related records sequentially.
- The validator in `application/validator.ts` throws on invalid input; the service re-throws to the controller.

### Frontend

```
frontend/src/
  App.tsx
  components/
    AddCandidateForm.js    # Form for creating candidates
    FileUploader.js        # CV upload component
    RecruiterDashboard.js  # Main recruiter view
  services/
    candidateService.js    # HTTP calls to backend API
```

Frontend uses React 18, React Router 6, React Bootstrap, and react-datepicker.

### Database (Prisma / PostgreSQL)

Schema: `backend/prisma/schema.prisma`

Models: `Candidate` → one-to-many → `Education`, `WorkExperience`, `Resume`

### API

- Backend runs at `http://localhost:3010`
- CORS is configured to allow `http://localhost:3000` only
- Main endpoint: `POST /candidates` (see README for full payload shape)
- File upload: `POST /upload`
- API spec: `backend/api-spec.yaml`

### Environment

Root `.env` sets `DATABASE_URL` and is read by both Docker Compose and the backend via `dotenv`. The Prisma schema path is configured in root `package.json` under `"prisma": { "schema": "backend/prisma/schema.prisma" }`.

## Code Style

- Prettier: single quotes, trailing commas
- ESLint extends `plugin:prettier/recommended`
- TypeScript strict mode enabled in backend; `skipLibCheck: true`

## Candidate Business Rules (from schema + validator)

### Field constraints

| Field | Required | Unique | Type / Constraint |
|---|---|---|---|
| firstName | YES | no | 2–100 chars, letters + Spanish accents + spaces only |
| lastName | YES | no | 2–100 chars, letters + Spanish accents + spaces only |
| email | YES | YES (DB) | valid email format, max 255 chars |
| phone | no | no | Spanish format: starts with 6/7/9, 9 digits total |
| address | no | no | max 100 chars |
| educations | no | no | array; each needs institution (≤100), title (≤100), startDate (YYYY-MM-DD), optional endDate |
| workExperiences | no | no | array; each needs company (≤100), position (≤100), startDate (YYYY-MM-DD), optional endDate, optional description (≤200) |
| cv | no | no | object with filePath (string) and fileType (string), both required if cv key is present |

### Key behaviors
- `validateCandidateData` skips all validation if `data.id` is present (edit mode).
- Duplicate email throws Prisma error `P2002` → service re-throws as `'The email already exists in the database'`.
- DB connection failure throws `PrismaClientInitializationError` → model re-throws with Spanish message.
- `Resume.save()` throws if called on an existing resume (id present) — immutable by design.

## Testing

### Stack
- **Runner**: Jest 29.7.0 with ts-jest 29.2.5
- **No jest.config.js exists** — must add one (or a `jest` key in `backend/package.json`) before TypeScript tests can run.

### Required jest config for backend TypeScript tests
```js
// backend/jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/src/test/**/*.test.ts'],
};
```

### Test file location
`backend/src/test/tests-FB.test.ts`

### Conventions
- Naming: `should_[expected_result]_when_[condition]`
- Pattern: Arrange / Act / Assert
- Mock Prisma with `jest.mock('@prisma/client')` — mock at module level, reset with `beforeEach`
- Use `test.each` for parametric validation cases
