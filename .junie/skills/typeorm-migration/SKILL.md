---
name: typeorm-migration
description: Step-by-step migration of a backend-nest module from raw SQL to TypeORM entities, repositories, and QueryBuilder.
---

# Migrate Module from Raw SQL to TypeORM

Follow these steps strictly in order for the requested entity/module:

1. **Inspect Schema & Current Code**
  - Read the relevant table definition in `schema.sql` (columns, `NOT NULL`, `DEFAULT`, `FK`, `CHECK`, indexes).
  - Read the module's `domain/*.entity.ts`, `infrastructure/*.repository.ts`, `infrastructure/query/*.query-repository.ts`, and `api/view-dto/*.view-dto.ts`.

2. **Create ORM Entity**
  - Create `<entity>.orm-entity.ts` in `infrastructure/` matching `schema.sql` 1:1 (`snake_case` DB columns -> `camelCase` TS properties).
  - Keep `domain/*.entity.ts` free of TypeORM decorators.
  - Register the entity via `TypeOrmModule.forFeature([...])` in the feature module.

3. **Migrate Write Repository**
  - Inject `@InjectRepository(<Entity>OrmEntity)`.
  - Map `OrmEntity <-> DomainEntity` inside the repository (no `any`).
  - Use `create()` + `save()` (or `upsert()` if ID is pre-generated) for inserts and `update({ id }, payload)` for updates.
  - Handle invalid UUID (`driverError?.code === '22P02' || code === '22P02'`) -> return `null`.
  - Preserve existing hard-delete vs soft-delete semantics (`delete()` vs `softDelete()`).

4. **Migrate Query Repository & Refactor View DTO**
  - Replace `DataSource.query` with `@InjectRepository` / `createQueryBuilder` using `camelCase` entity properties with aliases.
  - Wrap `OR` conditions in `new Brackets(...)`.
  - Keep strict `SORT_COLUMNS` whitelist with `COLLATE "C"` for text fields.
  - Ensure the View DTO file is named `<entity>.view-dto.ts`; rename and fix imports if needed.
  - Replace `mapRowToView(row: any)` with `mapToView(source: <Entity>ViewSource)`, defining `<Entity>ViewSource` locally above the DTO class (no `any`, no imports from `infrastructure/`).

5. **Cleanup & Verify**
  - Remove unused `DataSource` imports/injections and outdated raw-SQL/Mongo comments.
  - Compare file names, method names, and typing style against the reference `users` and `sessions` modules.
  - Run `yarn build` and the module's e2e test (`yarn test:e2e:<module>`).
  - Report exact changed files, renames, and test results.