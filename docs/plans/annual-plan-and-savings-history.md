# Plan: fixed annual plan, dated savings, savings history

## Where things stand today

- **The annual plan isn't stored.** `Calculator.tsx` recomputes it with
  `calculateAnnualPlan(input)` on every keystroke. The only thing persisted is
  the form input: `usePersistInput` sends it to `calculator_snapshots`, keeping
  the last 100 (used for restoring the form and for coach habits).
- **Dam entries** (`dam_entries`) are `{ userId, amount, createdAt }`. Positive
  amounts are deposits and negative amounts are withdrawals. Nothing links an
  entry to the month it is for. The plan table's "Apply" buttons add
  `row.savings` but lose the month.
- **The dam card** shows the overall total and also a flat history list of every
  entry.

## Target behaviour

1. A plan is a **simulation for one year**, stored when the user runs it. After
   that, editing the form only changes the "typical month" preview. The stored
   plan changes only when the user clicks **Re-simulate**.
2. Every dam entry records the `year` and `month` it is for.
3. A new **Savings history** table shows one year's saving month by month, with
   a year selector, and each month expands to show its entries.
4. The dam shows the all-time total of every entry, with no grouping by year or
   month. Its history list moves into the new table.

## 1. Data model

### New collection `annual_plans` (`server/plans/`)

```ts
interface AnnualPlanDoc {
  userId: ObjectId;
  year: number; // e.g. 2027
  input: SavingsInput; // form values at simulation time
  months: AnnualMonth[]; // calculated result, stored as-is
  totalSavings: number;
  simulatedAt: Date;
}
// unique index { userId: 1, year: 1 }
```

The calculated months are stored as well as the input. Without them, a later
change to `calculate.ts` would quietly alter past plans, and the whole point is
that a plan stays fixed.

Files to follow the feature pattern: `plans.schema.ts`, `plans.repository.ts`
(`findByUserAndYear`, `listYears`, `upsert`, `deleteAllByUserId`) and
`plans.service.ts`. `simulate(userId, year, input)` runs `calculateAnnualPlan`
on the server, upserts the result and returns the DTO.

### `dam_entries`: add `year` and `month`

- The schema gets `year: Number` and `month: Number` (1–12) and a new index
  `{ userId: 1, year: 1, month: 1 }`.
- `createDamEntrySchema` gains `year` and `month` (use `month()` from
  `server/lib/validation.ts`). The bounds for `year` are settled under open
  questions below.
- **Existing entries:** `toResponse` falls back to the year and month of
  `createdAt` in `Europe/Lisbon`, the time zone the UI already uses, whenever
  the fields are missing. No migration is needed, and the fallback is the same
  value a backfill would write. An optional one-off `updateMany` can make it
  permanent later.
- Response DTO: `{ id, amount, year, month, createdAt }`.

`calculator_snapshots` stays as it is: it saves the form draft and feeds the
coach habits, and has nothing to do with the stored plan.

## 2. API

| Method | Path                | Purpose                                                     |
| ------ | ------------------- | ----------------------------------------------------------- |
| `GET`  | `/api/plans`        | Years that have a stored plan                               |
| `GET`  | `/api/plans/[year]` | Stored plan for that year (404 if none)                     |
| `PUT`  | `/api/plans/[year]` | Simulate or re-simulate: body is `SavingsInput`             |
| `POST` | `/api/dam`          | Now requires `{ amount, year, month }`                      |
| `GET`  | `/api/dam`          | Unchanged shape plus `year`/`month`; `total` stays all-time |

All routes are thin `route()` handlers. The `[year]` param is validated with Zod
in the service. The client goes through a new `lib/api/plans.ts`, and
`lib/api/dam.ts` changes `addDamEntry(amount, year, month)`.

`page-data.ts` also loads the current year's plan and the list of plan years.

## 3. Shared logic (`shared/savings/`)

- `history.ts` (new, pure, with tests):
  `summarizeYear(entries, year, plan | null)` returns 12 rows of
  `{ month, planned, saved, difference, cumulativeSaved, entries }`.
  `availableYears(entries, planYears)` returns a sorted, de-duplicated list that
  always includes the current year.
- `currentPeriod(date, timeZone)` returns `{ year, month }` (Lisbon) for
  defaults and for the `createdAt` fallback. It belongs in `shared/` so the
  server fallback and the client defaults agree.

The history is grouped on the client from the entries already loaded for the
dam. The dam already fetches every entry, so no aggregation endpoint is needed
yet.

## 4. UI (`components/calculator/`)

### Calculator / Results

- The `plan` memo in `Calculator.tsx` goes away. The annual table renders the
  **stored** plan for the selected year.
- If the selected year has no plan, show an empty state with a **Simulate
  {year}** button, which sends the current form input to
  `PUT /api/plans/{year}`.
- If it has one, show "Simulated on {date}" and a **Re-simulate** button with a
  confirm step that says the stored figures will be replaced.
- When the form input differs from `plan.input`, show a hint that the plan is
  out of date and Re-simulate would apply the changes. Nothing changes
  automatically.
- Each plan row's "Apply" button adds `row.savings` with that row's `month` and
  the plan's `year`.
- The "this month" apply control gets month and year selectors, defaulting to
  the current period.
- Split the annual plan table out of `Results.tsx` (406 lines) into
  `AnnualPlanTable.tsx`.

### New `SavingsHistory.tsx`

- A year selector (‹ 2026 ›, or a select) built from `availableYears`.
- A 12-row table with columns Month, Planned (blank when that year has no plan),
  Saved, Difference and Cumulative, plus a year total in the footer.
- Each month row expands with `<details>` to show its entries: amount, a
  withdrawal badge, `createdAt`, and Remove, which reuses `useDam().remove`.
- Placement: under the dam, replacing the dam's history list.

### `SavingsDam.tsx`

- Remove the `<details>` history list and the `entries`/`onRemove`/`dateFmt`
  props. Keep the all-time total, the drawing and the withdraw form.
- A withdrawal is recorded against the current month.

### `useDam`

- `add(amount, period)` and `withdraw(amount, period?)`. The total stays
  all-time, and withdrawals stay capped at that all-time total.
- New `usePlan(year)` hook, or extend page data with the current year's plan and
  fetch other years on demand.

### Exports and coach

- `ExportBar` (PDF) exports the **stored** plan for the selected year, not the
  live input. Disable it when there is no plan.
- `coach.service.ts`: `describePlan` uses the current year's stored plan if
  there is one (falling back to the latest input). Add year-to-date saved
  against planned to the context.
- `server/savings/savings-email.service.ts` builds from request input today.
  Switch it to the stored plan in the same way as the PDF, or leave it as is.
  See open questions.

## 5. i18n

New keys in **both** `languages/pt.json` and `languages/en.json`: simulate and
re-simulate buttons, the confirm text, "simulated on", the out-of-date hint, the
history title and column headers, the year selector label, and the
empty-month/year states. Remove `damHistory` once it is unused.

## 6. Compliance and data lifecycle (AGENTS.md / CLAUDE.md)

New personal data is stored, namely per-year plans and the period each entry is
for. So:

- **Export:** `server/account/account.service.ts` adds `annualPlans` and adds
  `year`/`month` to the `damDeposits` projection.
- **Deletion:** `user.deleteUser.afterDelete` in `server/auth/auth.ts` adds
  `db.collection('annual_plans').deleteMany(query)`.
- **Retention:** add `'annual_plans'` to the collection list in
  `server/retention/retention.service.ts`.
- **Privacy Policy**, all four files (`PRIVACY_POLICY.md`,
  `app/[locale]/privacy-policy/page.tsx`, `en.json`, `pt.json`):
  - The data list mentions stored annual plans (one per year, kept until
    re-simulated or the account is deleted) and the month/year of each deposit.
  - The coach section mentions the stored plan and year-to-date progress if the
    coach uses them.
- **Terms and Conditions:** review the feature description. If it describes the
  calculator or dam behaviour, update all four T&C files.
- `docs/DEVELOPMENT.md`: endpoints table and folder list.

## 7. Tests

- `shared/savings/history.test.ts`: grouping, withdrawals, years with no
  entries, planned versus saved, cumulative totals, `availableYears`.
- `shared` period helper: a Lisbon time-zone edge case (31 Dec 23:30 UTC in
  summer and winter) and the `createdAt` fallback.
- `server/schemas.test.ts`: the new dam body (missing, out-of-range or future
  period) and the plan year param.
- Before calling it done: `yarn lint`, `yarn typecheck`, `yarn test` and
  `yarn build`.

## 8. Suggested order of work

1. Shared helpers and tests (`history.ts`, the period helper).
2. Dam `year`/`month` across schema, repo, service, client and hook, with the
   `createdAt` fallback.
3. The `server/plans` feature, its routes, `lib/api/plans.ts` and page data.
4. UI: stored-plan table with Simulate/Re-simulate, then `SavingsHistory`, then
   the slimmed dam.
5. Exports, coach and email.
6. Export, deletion and retention, the legal files, i18n and docs.

Steps 1–3 can be merged on their own without changing the UI much.

## Open questions (recommended default in bold)

1. **Re-simulating mid-year replaces the whole year**, or keeps months already
   past and recalculates only the rest? Re-simulating mid-year replaces the
   whole year.
2. **Keep only the latest simulation per year**, or keep earlier simulations as
   history? Keep only the latest simulation per year.
3. Can savings be logged for **past months only, up to the current month**
   (recommended), or for future months too? This sets the `year`/`month` bounds
   in `createDamEntrySchema`. Past months only, up to the current month.
4. **No automatic simulation in January.** Instead, show a "Simulate {year}"
   prompt, prefilled from the latest input, the first time the user opens the
   app in a year with no plan. The alternative is a cron job. No automatic
   simulation in January.
5. **The annual plan and history stay signed-in only**, as the annual table is
   today, and anonymous users keep only the typical-month preview. The annual
   plan and history stay signed-in only.
6. Should the savings email send the **stored plan**, the same as the PDF? The
   savings email should send the stored plan.
