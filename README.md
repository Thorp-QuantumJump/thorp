**English** | [한국어](README.ko.md)

# Thorp

A strategy diagnosis service that compares, under identical conditions, how the allocation rules and settings
for Korean sector ETFs would have changed past returns, losses and costs.

- **Live service:** <https://thorp.thisis-joe.com> (the UI is in Korean)
- **Team:** Team Quantum Jump · SSAFY S15P21E205
- **Governing principles:** [constitution](.specify/memory/constitution.md) · feature scope and open decisions: [specs/README.md](specs/README.md)

## At a glance

- **What it is:** Pick a set of Korean sector ETFs and an allocation strategy; Thorp backtests it on historical
  KRX data and shows the return after costs, the maximum drawdown and the trading costs side by side, under the
  same conditions.
- **The problem it solves:** Investment strategies are hard to compare by name alone. The same strategy means
  different things with a different sector universe, rebalancing period, cost model or analysis window, and once
  there are many setting combinations it is easy to cherry-pick or line up results that were computed under
  different conditions. Thorp does **not** pick the highest-returning strategy for you; it helps you understand
  when and how the rule you chose moved.
- **How it works:** A Spring Boot API validates and stores each request, then publishes a job to RabbitMQ; Python
  workers (NautilusTrader, pandas, SciPy) run the multi-asset rebalancing backtests and stream progress back, so
  the results page draws the equity curve live over SSE. Seventeen macro indicators across seven areas power an
  "economic regime search" that finds past periods resembling today.
- **Tech stack:** React 19 + TypeScript + Vite · Java 21 + Spring Boot 3.5 · Python 3.11 workers · RabbitMQ 3.13 ·
  PostgreSQL 16 · Docker Compose, nginx, Cloudflare Tunnel, Jenkins. [Full table](#tech-stack).
- **My role:** [@thisis-joe](https://github.com/thisis-joe) is the top contributor to this repository (749
  commits on GitHub), with most of that work in the frontend and backend, plus specs, docs, infra, the worker and
  the data pipeline.

<table>
  <tr>
    <td align="center"><img src="docs/assets/readme/landing.png" width="280" alt="Thorp landing page"></td>
    <td align="center"><img src="docs/assets/readme/diagnosis-sectors.png" width="280" alt="Strategy diagnosis step 1: choosing sector ETFs"></td>
    <td align="center"><img src="docs/assets/readme/market-flow.png" width="280" alt="Market flow page with similar past periods overlaid"></td>
  </tr>
  <tr>
    <td align="center">Landing page</td>
    <td align="center">Diagnosis: choose sector ETFs</td>
    <td align="center">Market flow: similar past periods</td>
  </tr>
</table>

<sub>Screenshots captured from the live service on 2026-12-07 (desktop, 1440×900). The landing page's chart panel shows illustrative example data, as labeled on the page.</sub>

The team's Notion planning document is the source of truth for product direction and scope. The implementation
status described in this README reflects the `dev` branch as of 2026-10-13 (`26411723`).

Jump to: [Current implementation status](#current-implementation-status) · [System architecture](#system-architecture) ·
[Local development setup](#local-development-setup) · [Documentation map](#documentation-map) · [Deployment and operations](#deployment-and-operations)

## What Thorp does

### The problem

Investment strategies are hard to compare by name alone. Even the same strategy produces results that mean
different things when the target sectors, rebalancing period, costs or analysis window change. As the number of
setting combinations grows, it also becomes easy to look only at favorable cases, or to place results computed
under different conditions next to each other as if they were comparable. Thorp provides an analysis process and
screens that answer three questions:

1. How do the results change when you change the allocation rule or its settings under the same conditions?
2. Beyond the total return, how large was the maximum drawdown, and what were the trading costs?
3. Right after past periods whose economic environment was close to today's, how did a portfolio following that
   rule behave?

### Approach

- **Compare only under the same conditions.** Candidate strategies are computed with the same sector candidates,
  evaluation period, amount, costs and information-availability rules. Fees, taxes and the evaluation period are
  never tuned automatically to raise returns.
- **Diagnosis, not recommendation.** Thorp produces no recommended weights, order buttons, single winners or
  rankings between users. Default values are starting points to help with input, not optimal values or investment
  advice.
- **Use only information that was available at the time.** Rebalancing decisions use only data up to the decision
  point, and simulated fills happen on the next trading day. Periods before an ETF's listing are not filled in with
  synthetic history. The economic regime search is a historical exploration that compares past environments with
  today using the latest revised data; it does not reproduce decisions with the values that were published at the
  time.
- **Never invent results that do not exist.** Insufficient data, failed calculations and unvalidated states are not
  turned into zeros or confident summaries; the state is shown right next to the affected result.
- **Record everything needed to reproduce a run.** Every analysis stores its strategy, parameters, cost conditions,
  data version and engine version. Changing a setting creates a new analysis instead of overwriting the old one.
- **Let the system handle the heavy computation.** Users choose sectors and a strategy; asynchronous workers do
  the computation.

Strategy diagnosis is the core of the product. The market flow page's economic regime search and the news provide
context for interpreting diagnosis results, and the learning section is a supporting feature that helps beginners
get started with diagnosis (constitution principle I).

## Screens and features

The top menu has four items: Strategy Diagnosis, Market Flow, Learn and My Records. Most screens work without
signing in; screens that need sign-in are noted. Routes follow [`frontend/src/App.tsx`](frontend/src/App.tsx).

### Landing page (`/`)

The top panel of the landing page cycles through the recent trading-day movement of four indicators, KOSPI,
KOSDAQ, KRW/USD and VKOSPI 200, fetched from the backend. Indicators whose movement has not been collected yet are
drawn as an example series explicitly labeled "example movement," and if even the latest value is unavailable, a
built-in example value is used as that series' starting point. The market flow teaser below it shows 17 economic
indicators and summaries for seven areas from the market flow API, and shows "connection failed" if the request
fails. The curve in the diagnosis introduction section is a decorative example with no real values behind it.

### Strategy diagnosis

| Step | Route | What the user does |
|---|---|---|
| Choose investment targets | `/diagnosis/sectors` | Pick two or more of eight sectors. Weights are not set on this screen; the chosen sectors move on to the next step with equal weights as the initial value. The screen also shows representative ETF information, price history, the period over which the chosen sectors can be evaluated together, and "Korean market now" indicators, with a news section at the bottom. |
| Choose and configure a strategy | `/strategy` | Pick one of five strategies: fixed weight, equal weight, inverse volatility, sector momentum or minimum variance. With fixed weight, you set per-sector weights under "Target weights" in the detailed settings, and if the total is not 100%, the remaining weight (short or over) is shown right there. You can keep the defaults or change detailed settings within the registry's ranges and press "Analyze," or move on to "Automatic setting comparison." |
| Results | `/results/:token` | First shows three numbers (total return after costs, maximum drawdown, trading costs), one comparison chart and a one-sentence summary. There are five tabs (Summary, Result analysis, Settings and basis, Full trade history, When losses grew), and up to three results with the same conditions can be compared against a KOSPI reference line. While a run is in progress, the progress curve is drawn in real time. Anyone with the result URL (a public token) can open it without signing in. |
| Automatic setting comparison | `/param-search` | The server runs the setting combinations within the registry's ranges as one batch. Before running, you see the number of candidates and the reasons for any exclusions, and you can check progress, cancel, and retry failed candidates. Anyone can view the screen, but running requires sign-in. |

### Market flow

| Screen | Route | Contents |
|---|---|---|
| Market flow | `/market-flow` | Shows seven areas (production, consumption and investment, external trade, labor, prices and commodities, finance and housing, and the global economy) through each indicator's actual value, unit and recent path. "Thorp composite comparison" at the end of the area menu opens only when the user chooses it. Inside an area's detail view, past cases whose economic environment was close to today's can be overlaid on the same indicator charts. |
| Cases and strategy comparison | `/regime-link/start`, `/regime-link` | After picking a past case, you go through choosing targets and a strategy, then compare the candidate strategies under the same conditions over the 63 trading days (21 as a secondary window) right after that case. You can also get here from "See past periods with a similar economic environment" on the results screen; computing a new comparison requires sign-in. The case screen has a "news at the time" area, but since stored news only goes back to 2026-09-16, past cases usually show an empty-state notice (the historical news source is spec 016, PD-24, undecided). |
| Economic regime search | `/regime-search` | Opens the economic regime search used in the market flow area details as a standalone screen. It is not in the menu and can only be reached through "View again" in My Records. |

### Other features

- **News**: There is no separate news menu. News appears in the news section at the bottom of the target
  selection screen (top stories, news for the chosen sectors, and news by category). Article bodies are not
  stored; only the title, outlet, publication time and original link are handled.
- **Learn** (`/learn`, `/learn/:articleId`, `/learn/me`): Read step-by-step curriculum articles and solve check
  questions. Some articles have a "Diagnose a strategy with this example" button that takes you to the target
  selection screen with the article's example sectors filled in. Signed-out users can read articles and solve
  questions, but learning records such as articles read, XP, level and badges are kept in "My learning" only when
  signed in. Glossary tooltips in the strategy detail settings and in learning articles show the same explanations,
  served by the server.
- **My Records** (`/records`, sign-in required): Lists completed analyses, automatic comparison batches and
  economic regime searches, with detail view, rename, delete, JSON/CSV export and view-again actions.
- **Accounts**: Sign-up with email verification (`/signup`), sign-in (`/login`), and Kakao, Naver and Google social
  sign-up and linking to an existing account (`/signup/social`, `/auth/social/*`). In the profile page
  (`/account/profile`, sign-in required) you can change your nickname or reset your learning records. Social login
  buttons appear only for providers whose client ID and secret are both configured on the server.
- **Learning admin** (`/admin/learning`): Not in the menu; reachable only by URL. Signed-out users are sent to the
  sign-in screen, and signed-in accounts not on the server's admin allowlist get a 404. Here you can edit articles,
  import and preview manuscripts, then publish them or open a step to the public. Opening a step cannot be undone.
- **On-screen context assistant**: A floating button on the results screen lets you ask questions about the values
  shown in that result. The button appears only when enabled in the server configuration; it is off by default.

## Current implementation status

The table below is based on the code, migrations, each spec's `tasks.md` and the verification records. The
constitution treats **implementation complete**, **usability confirmed** and **effectiveness proven** as distinct
stages, and never uses one as evidence for another. "Implemented" in the table means the code is merged into `dev`
and works; it is not the same as the constitution's "implementation complete" (passing the §7.1 function and
calculation checks). Specs that still have §7.1-type checks left, such as manual cross-checks or screen checks, are
marked "Implemented (checks remaining)," with the remaining checks in the right-hand column. The status field in
all 17 specs' `spec.md` is still Draft.

| Area | Spec | Status | Confirmed scope and remaining work |
|---|---|---|---|
| Representative ETF data | [001](specs/001-etf-market-data/spec.md) | Implemented (checks remaining) | The mapping of representative ETFs for eight sectors (`SEM-2026-09-16-001`, PD-01) is finalized, and daily prices and KOSPI are loaded from the KRX OPEN API. The period in which all eight are listed starts on 2018-09-12, the listing date of the most recently listed ETF, `305720`. A manual cross-check of distributions (T016) and the trading-halt handling rules (PD-19, 20) remain. The repository does not record the date range loaded into the production DB. |
| Choosing investment targets | [002](specs/002-sector-weight-selection/spec.md) | Implemented | Sector selection, equal-weight initial values, insufficient-data notices and the news section at the bottom work. Weight input and total handling moved to the strategy settings screen on 2026-09-22, but the spec 002 text still says the sector list and weight input are on one screen. Usability observation has not been done. |
| Strategy selection and settings | [003](specs/003-strategy-settings/spec.md) | Implemented | Five strategy cards and detailed settings driven by the parameter registry. Spec 003 records parameter values and the starting amount range (PD-02) as finalized on 2026-09-15, but the decision table in [specs/README.md](specs/README.md) and the decision record (`decision_ref`) for the inverse volatility calculation rule still list them as undecided (starting proposal). Usability observation (T074a) remains. |
| Backtest execution | [004](specs/004-backtest-execution/spec.md) | Implemented | Calculation rules for all five strategies are registered (fixed weight, equal weight and inverse volatility on 2026-09-11, minimum variance on 2026-09-17, sector momentum on 2026-09-18). Asynchronous submission, cancellation, retry, joining an in-progress run, reusing completed results and run limits all work. The default cost condition `KR-ETF-2026-09` (PD-07) is finalized, but the run limit values (PD-06) are placeholders pending measurement, and version 1 of the inverse volatility rule is marked provisional. |
| Understanding and comparing results | [005](specs/005-result-comparison/spec.md) | Implemented | Public-token results screen, same-condition comparison, detail view and progress stream. The validity period of signed-out result URLs (PD-23) and result commentary (PD-22) are undecided. Usability observation (T083a) remains. |
| My Records | [006](specs/006-my-records/spec.md) | Implemented | The "Trade history" item in the row menu (T054) does not exist yet. Because the retention period (PD-13) is undecided, there is no time-based automatic deletion, only user-initiated deletion. |
| Automatic setting comparison | [007](specs/007-auto-parameter-search/spec.md) | Implemented | Because the evaluation split (PD-12) is not decided, every candidate is shown as `UNVALIDATED`. Run measurement records (T117, T126) and a worker regression check (T124) remain. |
| Economic indicator registry and collection | [008](specs/008-macro-indicator-registry/spec.md) | Implemented (data layer) | 17 indicators in seven areas are collected from ECOS, KOSIS, the Korea Customs Service and the OECD, then published with versions. There is no dedicated screen; market flow and the economic regime search read this data. There is a record of the full history being loaded into the production DB on 2026-09-21, and regular updates are done by running the batch manually. |
| Market flow | [009](specs/009-market-flow-overview/spec.md) | Implemented | Seven areas, the Thorp composite comparison and past cases inside area details. |
| Economic regime search | [010](specs/010-economic-regime-search/spec.md) | Implemented | Search results are precomputed by the data batch for each reference month. The composite comparison (model `REGIME-V3-EQ.2`) applies calibrated thresholds (PD-09, finalized 2026-09-25). The area search (model `REGIME-V1.1`) has no finalized threshold, so it only provides proximity order and does not judge similarity. Usability observation (T155) remains. |
| Linking cases to strategies | [011](specs/011-regime-strategy-link/spec.md) | Implemented | Both entry paths and the strategy comparison over the period right after a case exist, computed by a dedicated worker. The repository's production configuration ([`infra/docker-compose.prod.yml`](infra/docker-compose.prod.yml)) does not include this worker, so a server started from that configuration will not process new case comparisons (an open item in the spec 011 plan). Response-time measurement (T089) also remains. |
| News | [012](specs/012-market-news-digest/spec.md) | Implemented | News is collected every 15 minutes, with seven Korean RSS channels (Kyunghyang Shinmun, Korea Economic Daily, Maeil Business Newspaper) as the primary source and GDELT as a supplementary source. Display-permission replies from the outlets (PD-15) have not been confirmed. The permission flags in the publisher registry are the team's own record, not the outlets' replies; the assumptions behind that judgment are described in `_permission` in the [registry](backend/src/main/resources/news/news-publishers-v1.json). |
| Learn | [013](specs/013-learning-pages/spec.md) | Implemented (checks remaining) | 27 articles in six steps, check questions, XP, levels, badges and an admin screen. All six steps were opened in production on 2026-10-11. The final topic list (PD-16) is undecided, so the starting proposal is in use. Manual screen checks (T075, T097) and usability confirmation remain. |
| User authentication | [014](specs/014-user-auth/spec.md) | Implemented (checks remaining) | Checks with real Kakao, Google and Naver accounts (T096) remain, and no limit on repeated sign-in attempts has been decided. |
| On-screen context assistant | [015](specs/015-context-assistant/spec.md) | Implemented (checks remaining), off by default | The first scope is the results screen only. Numbers are filled in from result values the server reads, and the external LLM only explains. Automatic quality criteria are met, but the feature will be turned on only after independent grading by two people (T053). A manual layout check on desktop and mobile (T046) also remains. |
| News at the time on investment-target charts | [016](specs/016-historical-news/spec.md) | Spec only | Future extension with no start date. Work begins after the historical news source (PD-24) is decided. |
| Diagnosis screen term assistant | [017](specs/017-diagnosis-term-assistant/spec.md) | Partial (shared backend boundary) | Only the shared boundary (Phase 2) has been built in the backend: the two diagnosis screen types and their request validation, limit keys, validation policy and response fields. Work on term evidence, screen integration and quality gates has not started, so the feature is not visible to users. |

**Usability confirmation**: The 2026-09 round of usability observation under PD-14 has not been done yet. The
observation records for 002, 003, 005 and 010 are empty templates ([session form](docs/guides/usability-observation-2026-09.md)),
and usability confirmation for Learn has not been done either.

**Effectiveness proof**: Because the evaluation split is not decided, all automatic comparison candidates are shown
as `UNVALIDATED`. The threshold for the economic regime composite comparison was calibrated against a criterion
fixed in advance (PD-09). That check looked at whether past cases meeting the criterion more often matched the
business-cycle phase (expansion or contraction); because the sample is small, it was recorded as an "exploratory
result" without a significance test. It is therefore not evidence that strategy performance improves.

**Reproducibility**: There is a record that the result hashes of six rule snapshots matched across Windows x86_64,
the linux/amd64 image and linux/arm64 emulation (2026-09-19, spec 004 T030). No comparison has been made on the
production server, real ARM hardware or real data.

The verification scope, and what is not guaranteed, can be found in the
[backtest execution verification record](docs/guides/backtest-execution-verification-2026-09.md),
[ETF data verification record](docs/guides/etf-market-data-verification-2026-09.md),
[economic indicator verification record](specs/008-macro-indicator-registry/verification-2026-09-22.md) and
[Learn verification record](specs/013-learning-pages/validation.md). Each record reflects the state as of its date.

## System architecture

```mermaid
flowchart LR
    browser["Browser<br/>React SPA"] -->|"/api"| backend["Backend<br/>Spring Boot"]
    backend --> db[("PostgreSQL")]
    backend -->|"publish jobs"| mq["RabbitMQ"]
    mq -->|"backtest.jobs<br/>backtest.jobs.bulk"| worker["Backtest worker<br/>single, flex"]
    worker -->|"backtest.events"| mq
    mq -->|"regime-link.jobs"| rlworker["Case-link worker"]
    rlworker -->|"regime-link.events"| mq
    mq -->|"consume events"| backend
    worker -.->|"read market data"| db
    rlworker -.->|"read closing prices"| db
    sources["KRX, ECOS, KOSIS,<br/>Korea Customs Service, OECD"] --> batch["data batch<br/>run manually"]
    batch --> db
    backend -->|"market indicators"| marketapi["KRX, ECOS, KOSIS,<br/>Korea Customs Service APIs"]
    backend -->|"news collection"| news["RSS, GDELT"]
    backend -->|"assistant questions"| llm["External LLM<br/>via GMS"]
```

- **The backend does not compute backtests.** It validates each request, stores it in PostgreSQL, and publishes a
  job to RabbitMQ after the transaction commits. Even if publishing fails, the submission still completes with
  `202`, and a periodic republish scheduler (`JobRepublisher`) republishes runs that have not been published yet.
  The backend also consumes the events workers send and stores status and results.
- **Requests are separated from runs.** If a run with the same conditions is in progress, the request joins it
  (`JOINED`); if one has already completed, its result is reused (`REUSED`) ([ADR-0006](docs/adr/0006-backtest-request-run-split.md)).
- **Workers run the same image with different roles.** The backtest worker has two roles: `single`, which handles
  only the single-run queue, and `flex`, which handles batch runs first and helps with single runs when there are
  no batches. The case-link worker runs from a separate entry point. Because RabbitMQ uses competing consumers,
  you scale horizontally by starting more workers of the same role. Per-queue roles and consumption are described
  in [`worker/README.md`](worker/README.md) and the messaging contract documents below.
- **Status flow** is `QUEUED → RUNNING → COMPLETED | FAILED | CANCELLED`. `CANCELLED` is a run the user cancelled
  or one stopped by run limits. If it was stopped mid-calculation, partial results up to that point may remain; if
  it was cancelled while waiting, there are no results. The results screen receives the progress curve over SSE
  while the run is in progress.
- **Results open through a public-token URL.** The results screen (`/results/:token`) neither accepts nor shows the
  internal `backtestId`. Signed-out users can also submit single analyses, and signed-out result URLs expire after
  a set time. The validity period is a placeholder until the team finalizes it (PD-23; it is 7 days in the shared
  configuration and `.env.example`, and 1 hour in the local profile).
- **Data flow**: ETF prices, economic indicators and precomputed economic regime results are loaded by the data
  batch; the backend only reads them. For 11 market indicators, the backend calls external APIs directly and caches
  the results in memory. News is collected by a backend scheduler.
- **Authentication** uses Spring Security server sessions (Spring Session JDBC) and cookie-based CSRF. The backend
  identifies requesters only through the session.
- **Kafka and distributed processing**: Kafka starts by default in the dev compose file; in the production compose
  file it is in the `kafka` profile and excluded from the default startup. Neither uses it for job delivery. Spark,
  Hadoop and distributed workers have not been adopted; whether to adopt them will be decided after measuring runs
  and confirming a bottleneck (constitution principle IX).

Messaging contracts are in [`backtest-messaging`](docs/specs/backtest-messaging/) and
[`regime-link-messaging`](docs/specs/regime-link-messaging/), and HTTP contracts are listed under the contract
documents in the [documentation map](#documentation-map). The rationale for the broker choice is in
[ADR-0002](docs/adr/0002-rabbitmq-backtest-message-contract.md), and the dispatch-window decision for automatic
comparison is in [ADR-0005](docs/adr/0005-param-search-dispatch-window.md).

## Tech stack

| Area | Main technologies | Role |
|---|---|---|
| Frontend | React 19, TypeScript 5.8, Vite 6, React Router 7, axios, Tailwind CSS 4, shadcn (Radix), charts built on visx and d3, Motion, Vitest | SPA screens and result visualization |
| Backend | Java 21, Spring Boot 3.5.4, Gradle 8.14.3, Spring Security, Spring Session JDBC, Spring AMQP, Flyway, Spotless, ArchUnit, Testcontainers | API, authentication and sessions, run submission and coordination, status and result storage, market indicator queries, news collection |
| Worker | Python 3.11, NautilusTrader 1.219.0, pandas 2.3, SciPy 1.17.1, pika, psycopg 3, pydantic 2, uv | Multi-asset rebalancing backtests, calculations for the period right after a case |
| Data | Python 3.11, requests, pandas, pyarrow (Parquet), SQLAlchemy, psycopg, SciPy | Collecting, cleaning and loading KRX prices and economic indicators, precomputing economic regimes |
| Messaging | RabbitMQ 3.13 (job queues are quorum queues) | Job distribution, progress and result events, cancellation delivery |
| Storage | PostgreSQL 16 | Accounts and sessions, run status, results and reproduction info, market and economic indicator data |
| Infra | Docker Compose, nginx 1.27, Cloudflare Tunnel, Jenkins | Local and production runtime, CI, deployment |

External integrations are the KRX OPEN API, Bank of Korea ECOS, KOSIS, the Korea Customs Service (via the public
data portal), the OECD, Korean economic RSS feeds and GDELT, Gmail SMTP, Kakao, Naver and Google OAuth, and GMS (an
external LLM gateway). Versions follow the values in `package.json`, `build.gradle`, `gradle-wrapper.properties`,
`pyproject.toml`, `uv.lock` and the compose files.

## Local development setup

The recommended setup runs only PostgreSQL and RabbitMQ in containers and runs the backend, workers and frontend on
the host. Running every service in containers has the [current limitations](#current-limitations-of-the-all-container-setup)
described below.

### Prerequisites

- Docker and Docker Compose
- Java 21 (the Gradle wrapper downloads Gradle)
- Python 3.11 and `uv` (worker, data)
- Node.js and npm: 22.x (22.22.2 or later) or 24.x (24.15 or later). jsdom 30, used by Vitest, requires this
  range. CI uses Node.js 24.

### 1. Environment files

The root `.env` is used for variable substitution in compose. The default PostgreSQL and RabbitMQ account
(`thorp`/`thorp`) is an example for local development, and `.env` files are never committed.

```bash
cp .env.example .env              # macOS/Linux
```

```powershell
Copy-Item .env.example .env       # Windows PowerShell
```

`./gradlew bootRun` reads `backend/.env`, not the root `.env`. If that file has no mail account, the backend is
designed to fail on startup so the missing setting is visible. If you only want to look at the screens that do not
need sign-in, dummy values like the ones below are enough. With dummy values the mail server health check fails and
`/actuator/health` returns `503`, so turn that check off as in the example. To try features that require sign-in
locally (running automatic setting comparison, My Records, new case comparisons, My learning, learning admin), add a
Gmail app password or configure social login provider keys. If you have external indicator keys, add them to the
same file using the variable names in [`.env.example`](.env.example).

```dotenv
# backend/.env
MAIL_USERNAME=dev@example.com
MAIL_PASSWORD=dummy
# With dummy mail values, turn off the mail health check so /actuator/health does not return 503.
management.health.mail.enabled=false
```

### 2. PostgreSQL and RabbitMQ

```bash
docker compose -f docker-compose.dev.yml up -d postgres rabbitmq
```

If you are using a `rabbitmq-data` volume from before 2026-09-11, read
[`backtest-queue-migration.md`](docs/guides/backtest-queue-migration.md) first. This does not apply to new volumes.

### 3. Backend

The local profile's default turns Flyway off and lets Hibernate create only the entity tables. In that state, the
market data tables (`daily_price` and others), economic indicator tables and learning record tables are not
created, so those screens and backtest submission do not work. To use the same schema as production, run with
Flyway on as below. Because Flyway also creates the session tables, Spring Session's schema initialization is
turned off.

```bash
cd backend
SPRING_FLYWAY_ENABLED=true SPRING_JPA_HIBERNATE_DDL_AUTO=validate \
SPRING_SESSION_JDBC_INITIALIZE_SCHEMA=never ./gradlew bootRun
```

```powershell
cd backend
$env:SPRING_FLYWAY_ENABLED = "true"
$env:SPRING_JPA_HIBERNATE_DDL_AUTO = "validate"
$env:SPRING_SESSION_JDBC_INITIALIZE_SCHEMA = "never"
.\gradlew.bat bootRun
```

- If your volume still has a schema created by Hibernate, empty the volumes with
  `docker compose -f docker-compose.dev.yml down -v` and start again from step 2. This command deletes all local
  DB and broker data.
- To use the learning admin screen, pass the user ID of the account you want as admin in the
  `THORP_LEARNING_ADMIN_USER_IDS` environment variable.
- The backend declares the RabbitMQ topology on startup, so start the workers after the backend is up.

### 4. Worker

```bash
cd worker
uv sync --python 3.11 --group dev

# Run each of these in its own terminal.
MARKET_DATA_URL=postgresql://thorp:thorp@localhost:5432/thorp WORKER_ROLE=single uv run python -m worker.main
MARKET_DATA_URL=postgresql://thorp:thorp@localhost:5432/thorp WORKER_ROLE=flex uv run python -m worker.main
MARKET_DATA_URL=postgresql://thorp:thorp@localhost:5432/thorp uv run python -m worker.regime_link_main
```

If `RABBITMQ_URL` is not set, `amqp://thorp:thorp@localhost:5672/` is used. `MARKET_DATA_URL` has no default, so
the worker will not start without it. In PowerShell, set the variable first, as in `$env:MARKET_DATA_URL = "..."`.
The two backtest workers can also be run as containers.

```bash
docker compose -f docker-compose.dev.yml --profile app up -d --build worker worker-flex
```

The worker's behavior rules and run procedure are in [`worker/README.md`](worker/README.md).

### 5. Frontend

```bash
cd frontend
npm ci
npm run dev
```

The dev server forwards requests that start with `/api` to `http://localhost:8080`, stripping the `/api` prefix.
The only environment variable the client reads is `VITE_API_BASE_URL`, which defaults to `/api`. If you set it to
an empty string, requests are sent without a prefix and bypass the dev server proxy
([`frontend/.env.example`](frontend/.env.example)). In development builds the sign-up screen has an option to
preview the screen flow without a server, but it does not send mail or create an account.

### Local URLs

| Target | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend health check | `http://localhost:8080/actuator/health` (with dummy mail values, the mail check setting from step 1 is required to get `UP`) |
| RabbitMQ management UI | `http://localhost:15672` (local default account `thorp` / `thorp`) |
| PostgreSQL | `localhost:5432`, DB and account `thorp` |

### Loading data

The repository has no local DB dump or market data seed. Without data, the service does not make up values; it
shows that the data is not ready. For example, without a sector mapping the target selection screen shows a notice
(`409 SECTOR_MAP_NOT_READY`), without published market data backtest submission is rejected with `422`, and without
a precomputed reference month the economic regime search says that past data for comparison is not ready yet.

- **Real KRX data**: Put `KRX_API_KEY` and `DATABASE_URL` in `data/.env` (example:
  [`data/.env.example`](data/.env.example)). In `data/`, publish the finalized mapping with
  `python scripts/ingest_sector_map.py --map-file config/sector-map-2026-09.json`, then load daily prices with
  `scripts/ingest_krx.py`. `ingest_krx.py` takes the mapping version, tickers, period and listing info as required
  arguments, and does not change the DB unless you pass `--commit`. Check the arguments with `--help`. Virtual
  environment setup and rules are in [`data/CLAUDE.md`](data/CLAUDE.md).
- **Synthetic data for testing the worker on its own (no key needed)**:
  [`worker/scripts/load_three_etf_fixture.py`](worker/scripts/load_three_etf_fixture.py) inserts synthetic
  2023–2024 data for three tickers, flagged as sample data (`is_sample`). Because it inserts the trading calendar
  under a separate index rather than `KOSPI`, it cannot be used for backend submission (`POST /backtests`), which
  rejects it with `422 INSUFFICIENT_HISTORY`. It also inserts the same sector codes with different attributes, so
  it cannot share a DB with real KRX data. When moving to real data, empty the DB with
  `docker compose -f docker-compose.dev.yml down -v` and start again from step 2.

  ```bash
  cd worker
  MARKET_DATA_URL=postgresql://thorp:thorp@localhost:5432/thorp uv run python scripts/load_three_etf_fixture.py
  ```
- **Economic indicators and economic regime search**: Run `register_macro_registry.py` (once), then
  `ingest_macro.py --mode initial|regular`, then `precompute_regime.py --source macro --all`. Collection requires
  ECOS, KOSIS and public data portal keys. Locally, specify `--data-root` from `data/`, as in
  `python scripts/ingest_macro.py --mode initial --data-root .`, because the default `/data` is the mount path of the
  production `data-batch` container. [`regime-batch-operation.md`](docs/guides/regime-batch-operation.md) describes
  running these as containers on the production host, so locally use it only for the command order and how to check
  results. There is a sample-data mode (`--profile dev --sample-root <path>`, environment variable
  `MACRO_ALLOW_SAMPLE_DATA=1`), but the repository has no ready-to-use bundle of sample responses for it. You have to
  prepare a matching response file for each request yourself, and if the 17 indicators do not cover the full period,
  publishing is held back and the economic regime search does not get the data. So there is not yet a ready path to
  check the economic indicator and economic regime screens without keys.
- **Learning articles**: Migrations create only empty draft rows for steps and articles. To make articles visible,
  import the manuscripts in [`docs/learning-content/`](docs/learning-content/README.md) through the admin screen,
  save them and publish them. Opening a step cannot be undone, so try it on a local DB you can wipe.

### Features that need external keys and accounts

| Feature | Required settings | Without the settings |
|---|---|---|
| Sign-up verification email | `MAIL_USERNAME`, `MAIL_PASSWORD` (Gmail SMTP) | Without values the backend does not start. With dummy values it starts, but verification emails are not sent, so email sign-up cannot be completed. To try features that require sign-in locally (running automatic comparison, My Records, case-link calculations, My learning, learning admin), add a Gmail app password or configure social login keys. |
| 11 market indicators | `KRX_API_KEY`, `ECOS_API_KEY`, `KOSIS_API_KEY`, `DATA_GO_KR_SERVICE_KEY` | Only the indicators without keys fail with `NOT_CONFIGURED`; the backend starts normally. |
| Social login | `CLIENT_ID` and `CLIENT_SECRET` for `KAKAO_*`, `GOOGLE_*` and `NAVER_*`, plus `THORP_PUBLIC_BASE_URL` | Buttons appear only for providers with both an ID and a secret. |
| On-screen context assistant | `THORP_ASSISTANT_ENABLED_SCOPES`, `THORP_ASSISTANT_API_KEY`, `THORP_ASSISTANT_BASE_URL`, `THORP_ASSISTANT_MODEL` | The feature is off and the backend starts normally. |
| News collection | No key needed | With the default settings, news is collected from RSS and GDELT every 15 minutes. |
| Data collection | `KRX_API_KEY`, `ECOS_API_KEY`, `KOSIS_API_KEY`, `DATA_GO_KR_SERVICE_KEY` in `data/.env` | That source cannot be collected. Tests run on the fixtures in the repository. |

The meaning of each variable and how to obtain it are in the comments of [`.env.example`](.env.example).

### Current limitations of the all-container setup

`docker compose -f docker-compose.dev.yml --profile app up -d --build` starts PostgreSQL, Kafka, RabbitMQ, the
backend, two backtest workers (`worker`, `worker-flex`) and the case-link worker (`worker-regime-link`). However,
using the current compose file as is causes three problems:

- `MAIL_USERNAME` and `MAIL_PASSWORD` are not passed to the `backend` container, so the backend fails to start.
- The `backend` container starts with the local profile's defaults (Flyway off), so the market data and learning
  record tables are not created.
- `worker-regime-link` receives `WORKER_ROLE` as an empty string, but the worker configuration only accepts `single`
  or `flex`, so it fails configuration validation and does not start.

### Shutting down

```bash
docker compose -f docker-compose.dev.yml --profile app down      # keeps volumes
docker compose -f docker-compose.dev.yml --profile app down -v   # also deletes local DB and broker data
```

## Repository layout

| Path | Contents | Read first |
|---|---|---|
| `frontend/` | React SPA (screens, API integration, charts) | [`frontend/CLAUDE.md`](frontend/CLAUDE.md), [`frontend-guidelines.md`](frontend/docs/frontend-guidelines.md) |
| `backend/` | Spring Boot API. Four-layer packages per domain under `com.ssafy.thorp`, plus Flyway migrations | [`backend/CLAUDE.md`](backend/CLAUDE.md) |
| `worker/` | Backtest worker and case-link worker | [`worker/README.md`](worker/README.md), [`worker/CLAUDE.md`](worker/CLAUDE.md) |
| `data/` | KRX price and economic indicator collection and loading, economic regime precomputation, server migration SQL | [`data/CLAUDE.md`](data/CLAUDE.md), [`data/sql/README.md`](data/sql/README.md) |
| `ai/` | Reserved folder (no code). The assistant feature lives in the backend `assistant` domain. | [`ai/README.md`](ai/README.md), [ADR-0008](docs/adr/0008-external-llm-via-gms.md) |
| `infra/` | Dockerfiles, production compose, nginx, RabbitMQ settings, Jenkins configuration, deployment, backup and check scripts | [`infra/jenkins/README.md`](infra/jenkins/README.md), [`docker-compose.prod.yml`](infra/docker-compose.prod.yml) |
| `specs/` | Per-feature spec, plan, tasks and contracts (001–017) | [`specs/README.md`](specs/README.md) |
| `docs/adr/` | Architecture decision records | [Documentation map](#documentation-map) |
| `docs/specs/` | Implemented API and messaging contracts | [Documentation map](#documentation-map) |
| `docs/guides/` | Operating procedures and verification records | [Documentation map](#documentation-map) |
| `docs/learning-content/` | Learning manuscripts (V2, 27 articles in six steps) and a glossary mapping | [`docs/learning-content/README.md`](docs/learning-content/README.md) |
| `docs/content/learning/` | Publication record of the first edition of Learn (9 articles, 2026-09) | [`docs/content/learning/README.md`](docs/content/learning/README.md) |
| `.specify/` | Spec Kit configuration, constitution, document templates | [constitution](.specify/memory/constitution.md) |
| `.claude/`, `.agents/` | Spec Kit skills for Claude and Codex | [`AGENTS.md`](AGENTS.md) |
| `docker-compose.dev.yml`, `Jenkinsfile` | Local compose, MR CI pipeline | This README |

## Development workflow and verification

### Verification commands per part

These are the commands defined in each part's `CLAUDE.md`; all of them start from the repository root.

```bash
# Backend: without Docker, the Testcontainers DB tests are skipped.
cd backend && ./gradlew spotlessApply build

# Frontend: runs Vitest and then node --test.
cd frontend && npm run lint && npm run build && npm test

# Worker
cd worker && uv run ruff check src tests scripts && uv run ruff format --check src tests scripts && uv run pytest

# Data: the first time, create data/.venv with the command in the comment below, then run with that virtual environment activated.
#   cd data && uv venv --python 3.11 .venv && uv pip install -r requirements.txt -r requirements-dev.txt
cd data && ruff check src scripts tests && pytest

# Migration version order and duplicate check (same as CI; the base ref defaults to origin/dev)
bash infra/scripts/check-migration-version.sh
```

- Check the `skipped` count in test results. The backend skips DB tests without Docker, and the frontend's Vitest
  collects only files in the `test.include` allowlist in `vite.config.ts`.
- The data part uses the `data/.venv` virtual environment. On Windows, `python` on the PATH may be the Microsoft
  Store stub, so put `.venv/Scripts` at the front of the PATH.

### CI (Jenkins)

The root [`Jenkinsfile`](Jenkinsfile) runs the following for every MR. Jenkins job configuration and operation are
described in [`infra/jenkins/README.md`](infra/jenkins/README.md).

1. **Merge with dev**: Checks the result of merging the MR's last commit with `dev` as of that moment. This prevents
   the combined result from breaking after each MR passes on its own.
2. **Migration version**: Checks Flyway migration versions for duplicates and ordering problems.
3. **Part stages**: Runs lint, test and build stages only for the changed parts among `frontend/`, `backend/`,
   `worker/` and `data/`. The backend test stage requires Docker, and the per-part commands are in the
   `Jenkinsfile`. MRs that change only `infra/`, `docs/` or `specs/` run only stages 1 and 2. Putting `[ci-all]` in
   the last commit message runs the stages for every part.

Results are reported as GitLab commit statuses and Mattermost notifications.

### Workflow

Features are built through the Spec Kit process (`spec.md` → `plan.md` → `tasks.md` → implementation), and progress
is tracked with `tasks.md` checkboxes and branches and MRs. Templates and skills are in `.specify/`,
`.claude/skills/` and `.agents/skills/`. Branch, commit and MR formats and review rules follow
[`AGENTS.md`](AGENTS.md), and MR descriptions use the [MR template](.gitlab/merge_request_templates/Default.md). The
governing principles and completion criteria are in the [constitution](.specify/memory/constitution.md); the root
`CLAUDE.md` only loads `AGENTS.md`.

## Documentation map

### Feature specs

[`specs/README.md`](specs/README.md) is the reference document with the index of specs 001–017, their flow and
dependencies, priorities, and the list of decision items (PD-01 to PD-26). The detailed conditions for each decision
item are in the table of the spec that owns it, and the two documents sometimes disagree, so check the owning spec
too (for example, PD-02 in the [current implementation status](#current-implementation-status) table).

The [theme spec](specs/018-light-dark-theme/spec.md) defines light and dark mode switching. The palette and the
per-screen verification criteria are in the [frontend design system](frontend/docs/design-system.md).

### Contract documents (`docs/specs/`)

| Document | Contents |
|---|---|
| [`backtest-api/`](docs/specs/backtest-api/) | Backtest HTTP contract (004) |
| [`backtest-messaging/`](docs/specs/backtest-messaging/) | Backend–worker backtest messaging contract (schema version 2) |
| [`result-api/`](docs/specs/result-api/) | Public-token result viewing (005) |
| [`param-search-api/`](docs/specs/param-search-api/) | Automatic setting comparison (007) |
| [`strategy-registry-api/`](docs/specs/strategy-registry-api/) | Strategy and parameter registry lookup (003) |
| [`regime-link-api/`](docs/specs/regime-link-api/) | Case-to-strategy link HTTP contract (011) |
| [`regime-link-messaging/`](docs/specs/regime-link-messaging/) | Case-link messaging contract (schema version 1) |
| [`learning-api/`](docs/specs/learning-api/) | Learn API (013) |
| [`assistant-api/`](docs/specs/assistant-api/) | On-screen context assistant API and quality evaluation records (015), shared requests for the diagnosis screen term assistant (017) |
| [`market-api.md`](docs/specs/market-api.md) | Latest values of market and macro indicators, and recent series for some indicators |
| [`market-flow-api.md`](docs/specs/market-flow-api.md) | Market flow (009) |
| [`market-news-api.md`](docs/specs/market-news-api.md) | News (012) |
| [`101-nautilus-momentum.md`](docs/specs/101-nautilus-momentum.md) | Contract of the retired single-ticker engine (historical document) |

Contracts for authentication (014), My Records (006), economic regime search (010) and economic indicators (008)
are in each spec's `contracts/` folder (for example, [`auth-api.yaml`](specs/014-user-auth/contracts/auth-api.yaml),
[`my-records-api.md`](specs/006-my-records/contracts/my-records-api.md),
[`regime-search-api.md`](specs/010-economic-regime-search/contracts/regime-search-api.md)).

### Architecture decisions (`docs/adr/`)

| ADR | Decision |
|---|---|
| [0001](docs/adr/0001-be-layered-package-architecture.md) | Split the backend into four-layer packages per domain, and check dependency direction with ArchUnit. |
| [0002](docs/adr/0002-rabbitmq-backtest-message-contract.md) | Settle on RabbitMQ as the backtest broker and define the messaging contract. |
| [0003](docs/adr/0003-nautilus-momentum-engine-boundary.md) | Defined the boundary of the single-ticker momentum engine. That engine was removed in spec 004, so read this as a historical document. |
| [0004](docs/adr/0004-backtest-commission-model.md) | Define the trading cost model (including a note reflecting the PD-07 values finalized on 2026-09-17). |
| [0005](docs/adr/0005-param-search-dispatch-window.md) | Automatic comparison puts candidates on the queue only up to the dispatch window. |
| [0006](docs/adr/0006-backtest-request-run-split.md) | Separate backtest requests from runs, with a control channel, quorum queues, queue separation and run measurement. |
| [0007](docs/adr/0007-data-pipeline-not-deployed.md) | Decided not to deploy `data/` to production, and to build data locally and move it to the server DB. Since then, economic indicator loading and economic regime precomputation have moved to the `data-batch` container on the production host, so that part no longer matches the decision. |
| [0008](docs/adr/0008-external-llm-via-gms.md) | The assistant calls an external LLM through GMS from the backend, with no separate AI server. |

### Operating procedures and verification records (`docs/guides/`)

| Document | Contents |
|---|---|
| [`regime-batch-operation.md`](docs/guides/regime-batch-operation.md) | How to run the economic indicator loading and economic regime precomputation batches on the production host |
| [`data/sql/README.md`](data/sql/README.md) | How to move ETF prices loaded locally into the server DB |
| [`backtest-queue-migration.md`](docs/guides/backtest-queue-migration.md) | Converting RabbitMQ volumes from before 2026-09-11 to quorum queues (one time only) |
| [`prod-db-flyway-migration.md`](docs/guides/prod-db-flyway-migration.md) | How the old production DB was converted to Flyway (historical document) |
| [`backtest-execution-verification-2026-09.md`](docs/guides/backtest-execution-verification-2026-09.md) | Spec 004 real-process verification record (2026-09-15) |
| [`etf-market-data-verification-2026-09.md`](docs/guides/etf-market-data-verification-2026-09.md) | Spec 001 data acquisition verification record (2026-09-17) |
| [`usability-observation-2026-09.md`](docs/guides/usability-observation-2026-09.md) | Usability observation session form (observation not done yet) |
| [`nautilus-momentum-engine.md`](docs/guides/nautilus-momentum-engine.md) | Primer for the removed DEMO engine (historical document) |

### Documents partly out of date with the current code

- The example commands in [`data/README.md`](data/README.md) do not match the current script arguments. Use
  [`data/CLAUDE.md`](data/CLAUDE.md) and each script's `--help` instead.
- [ADR-0007](docs/adr/0007-data-pipeline-not-deployed.md) predates the production `data-batch`, and the difference
  is noted in the architecture decisions table above.

## Deployment and operations

The production service is <https://thorp.thisis-joe.com>.

- **Production configuration**: [`infra/docker-compose.prod.yml`](infra/docker-compose.prod.yml) starts postgres,
  rabbitmq, backend, worker, worker-flex, nginx and cloudflared by default. Kafka is in the `kafka` profile and the
  data batch (`data-batch`) is in the `batch` profile, so neither is part of the default startup.
- **Request path**: TLS terminates at Cloudflare, and Cloudflare Tunnel forwards requests to nginx. nginx serves the
  SPA's static files, forwards requests starting with `/api/` to the backend after stripping the prefix, and turns
  off proxy buffering on that path for the progress SSE ([nginx template](infra/nginx/templates/default.conf.template)).
- **Deployment path**: [`infra/jenkins/Jenkinsfile.deploy`](infra/jenkins/Jenkinsfile.deploy) is defined to receive
  pushes to the `dev` branch, sync the repository, and run [`deploy.sh`](infra/scripts/deploy.sh) followed by a
  health check (smoke test). `deploy.sh` builds the frontend and copies it to nginx's static path, builds the
  backend and worker images, restarts the containers with `docker compose up -d`, and finally reloads the nginx
  configuration. The deployment pipeline does not build the `data-batch` image, so it is rebuilt manually.
- **Production schema**: The prod profile uses Flyway and `ddl-auto=validate`. Run limits (`THORP_LIMIT_*`), result
  publishing (`THORP_RESULT_*`) and case linking (`THORP_REGIMELINK_*`) have no default values, so the backend will
  not start if any of them is empty.
- **Production variables**: Examples are in [`infra/.env.prod.example`](infra/.env.prod.example). That file is
  missing the mail and social login variables, so check the root [`.env.example`](.env.example) as well. Real values
  are never kept in the repository.
- **Data updates**: ETF prices are loaded locally and moved to the server DB with the [`data/sql`](data/sql/README.md)
  procedure. Economic indicator loading and economic regime precomputation are done by manually running a one-off
  `data-batch` container on the production host. Neither path runs automatically, so the data on screen is not
  updated unless the batches are run.
- **Other scripts**: Production DB backup ([`backup-db.sh`](infra/scripts/backup-db.sh)), queue conversion
  ([`migrate-jobs-queue.sh`](infra/scripts/migrate-jobs-queue.sh)) and the migration version check
  ([`check-migration-version.sh`](infra/scripts/check-migration-version.sh)) are in `infra/scripts/`.

## Disclaimer

Thorp's output is a diagnosis of the chosen rule against historical data. It does not guarantee future returns and
does not recommend buying or selling any particular strategy or ETF. The economic regime search is a historical
exploration using the latest revised data; finding a similar past case does not mean today's strategy performance
can be predicted. Judge the status of implementation, usability confirmation and effectiveness proof by the
[current implementation status](#current-implementation-status) above and each spec's verification records.

## License

The code in this repository is licensed under [MIT No Attribution (MIT-0)](LICENSE). The license applies only to the
code in this repository; external data used by the service is subject to each source's own terms of use. The KRX
OPEN API and the public data portal's securities product prices are development and verification sources whose
terms require non-commercial use and prohibit providing or redistributing the data to third parties. The data usage
rules are in principle X of the [constitution](.specify/memory/constitution.md) (use data only within its terms of
use).
