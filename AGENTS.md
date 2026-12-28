# Project Context & Rules for AI Agents

## 1. Tech Stack & Architecture
- **Framework:** NestJS 11 (TypeScript, CommonJS), Yarn (`packageManager: yarn@1.22.22`).
- **Database:** PostgreSQL + TypeORM `0.3.x` (`@nestjs/typeorm` `11.x`), `synchronize: false`.
- **Schema Source of Truth:** `schema.sql` in the repo root. Always inspect it before creating or editing any `*.orm-entity.ts` (columns, types, `nullable`, `CHECK`, partial unique indexes, `ON DELETE`).
- **Architecture Pattern:** CQRS (`@nestjs/cqrs`) + Clean Architecture per module (`src/modules/user-accounts`, `src/modules/blogers-platform`):
  - `api/` — Controllers, Input DTOs (`class-validator`), View DTOs.
  - `application/` — Command/Query handlers, services, factories.
  - `domain/` — Pure domain entities (NEVER add TypeORM decorators here).
  - `infrastructure/` — `*.orm-entity.ts`, Write `Repository`, Read `QueryRepository`.

## 2. Hard Constraints (DO NOT VIOLATE)
- **NEVER** change `synchronize: false` to `true`.
- **NEVER** switch TypeScript or Jest (`test/jest-e2e.json`) to ESM (`useESM`, `--experimental-vm-modules`, `"type": "module"`). Keep CommonJS.
- **NEVER** modify `package.json`, `yarn.lock`, or Jest configs without explicit user approval.
- **Ask permission** before making multi-file edits or running destructive commands.

## 3. Database, TypeORM & Refactoring Rules
- **ORM Entities:** Place `*.orm-entity.ts` in `infrastructure/`. Map `snake_case` DB columns to `camelCase` TS properties. Use `@DeleteDateColumn` where `deleted_at` exists.
- **SQL Injection Prevention:** Always use TypeORM named parameters (`:param`) or positional parameters (`$1`). Never concatenate user input into SQL.
- **UUID Error Handling:** All IDs are UUID v4. Catch Postgres invalid UUID errors (`22P02`) checking both `e?.driverError?.code` and `e?.code`, returning `null`.
- **Sorting & Pagination:** Sanitize `sortBy` against a strict whitelist. Use `COLLATE "C"` on text sort columns to preserve byte-order sorting required by e2e tests. Wrap `OR` search filters in `new Brackets(...)` so they don't break `deleted_at IS NULL`.
- **Clean Architecture & Strict Typing in View DTOs:**
  - NEVER use `any` in repositories or DTO mappers.
  - NEVER import `*.orm-entity.ts` from `infrastructure/` into `api/view-dto/`. Declare a local structural `type <Entity>ViewSource = { ... }` above the DTO class in the same `*.view-dto.ts` file.
  - Rename any legacy `mapRowToView(row: any)` to strictly typed `mapToView(...)`.
- **Naming & Consistency:**
  - Follow the reference naming convention: `<entity>.orm-entity.ts`, `<entity>.view-dto.ts` (dot before `view-dto`). Rename inconsistent files and update all imports.
  - In `QueryBuilder`, reference entity properties in `camelCase` with an alias (e.g., `blog.createdAt`), not raw `snake_case` column names, unless inside raw SQL like `COLLATE "C"`.
  - Remove obsolete raw-SQL/Mongo comments and unused `DataSource` injections after migration.
- **Reference Modules:** `src/modules/user-accounts` (`users` and `sessions`).

## 4. Available Skills
- **TypeORM module migration:** `.junie/skills/typeorm-migration/SKILL.md` — follow this checklist whenever migrating a module from raw SQL to TypeORM.

## 5. Token-Saving & Verification
- **Do NOT scan the entire repository.** Read only `schema.sql` and files inside the requested module.
- Skip `dist/`, `node_modules/`, `repomix-output.xml`, and unrelated tests.
- After changes, verify with `yarn build` and the targeted e2e suite (e.g. `yarn test:e2e:users`, `yarn test:e2e:sessions`, `yarn test:e2e:blogs`).
