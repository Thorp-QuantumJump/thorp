**English** | [한국어](README.ko.md)

# Thorp — Quant Strategy Analysis Platform

> Team Quantum Jump · SSAFY S15P21E205

Thorp is a strategy diagnosis platform that **compares allocation rules and settings for Korean sector ETFs on
historical data under the same period, amount and cost conditions**. Instead of recommending the strategy that
earned the most, it helps you see when and how the rule you chose moved, and what difference it made to returns,
losses and trading costs.

## At a glance

- **Live service:** <https://thorp.thisis-joe.com> (the UI is in Korean). The service is deployed from the `dev`
  branch ([`Jenkinsfile.deploy`](infra/jenkins/Jenkinsfile.deploy)), which is ahead of this `main` snapshot; the
  `dev` branch README describes the latest status.
- **The problem it solves:** Investment strategies are hard to compare by name alone, and once there are many
  setting combinations it is easy to cherry-pick results or compare results computed under different conditions.
  Thorp fixes the comparison conditions and shows return after costs, maximum drawdown and trading costs side by
  side.
- **How it works:** The Spring Boot backend validates each backtest request and publishes a job to RabbitMQ;
  Python workers (pandas, NautilusTrader) compute it and send progress and result events back, and the backend
  stores status and results in PostgreSQL.
- **Tech stack:** React 19 + TypeScript + Vite · Java 21 + Spring Boot 3.5 · Python 3.11 workers · RabbitMQ ·
  PostgreSQL 16 · Docker Compose, Nginx, Jenkins. [Full table](#tech-stack).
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

<sub>Screenshots captured from the live service on 2026-12-07 (desktop, 1440×900). They show the deployed `dev` version, which includes features that the status table below lists as not yet built in this snapshot. The landing page's chart panel shows illustrative example data, as labeled on the page.</sub>

The team's Notion planning document is the source of truth for product direction and scope, and the principles
the repository must follow are in the [`constitution`](.specify/memory/constitution.md).

## The problem we want to solve

Investment strategies are hard to compare by name alone. Even the same strategy produces results that mean
different things when the target sectors, rebalancing period, costs or analysis window change. As setting
combinations multiply, it also becomes easy to look only at favorable cases, or to compare results from different
conditions as if they shared the same baseline.

Thorp builds an analysis flow that answers three questions:

1. **How do the results change when you change the rule under the same conditions?**
2. **Beyond the total return, how large was the maximum drawdown, and what were the trading costs?**
3. **How can a strategy's behavior be interpreted alongside the economic environment and the news of the time?**

## Thorp's approach

- **Fix the comparison conditions.** Candidate strategies are computed with the same sector set, evaluation
  period, amount, costs and information rules.
- **Let the system handle the heavy computation.** Users choose sectors and a strategy; asynchronous workers do
  the computation.
- **Keep results together with their basis.** The data, strategy, costs and model versions used, along with any
  data gaps, are recorded so the same analysis can be explained again.
- **Separate diagnosis from recommendation.** Default values are only starting points to help with input, not
  optimal values or investment advice.

## Key features

### Strategy diagnosis

- Build one portfolio from several Korean sector ETFs
- Run fixed-weight, equal-weight and inverse-volatility allocation rules
- View performance after costs, maximum drawdown, trading costs, time series, and trade, holding, weight and
  exception records
- Check asynchronous run status, with cancellation, retry and partial-result handling
- Join an in-progress run with the same conditions, and reuse completed results

### Automatic setting comparison

- Check the number of candidates and the provisional run limit before running
- Exclude combinations outside the registered ranges before computing, and record why
- Run large candidate sets on a separate job queue, with progress, cancellation, partial completion and retry of
  failed candidates
- Narrow the displayed candidates by criteria fixed in advance, without presenting them as rankings or
  recommendations
- Mark results as `UNVALIDATED` while the hold-out validation criteria are not finalized

### Analysis context and user flows

- Market indicator API for KOSPI, KOSDAQ, exchange rates, volatility, interest rates, business conditions,
  prices, exports and money supply
- Sector list and representative ETF data and source lookup
- RSS- and GDELT-based news collection, clustering, and current and historical news lookup APIs
- Sign-up, email verification, sign-in, session restore, and a protected entry point to My Records

## Current implementation status

The table below is **the current state based on the code and verification records**. Feature implementation,
usability confirmation with users, and proof that it actually helps investment decisions are separate stages, and
none is used as evidence for another.

| Area | Current state | Confirmed scope and remaining boundaries |
|---|---|---|
| Backtest execution path | **Implemented, E2E behavior confirmed** | Backend submission → RabbitMQ → worker → PostgreSQL → result lookup was verified with real processes. |
| Allocation engine | **Some strategies implemented** | Fixed weight, equal weight and inverse volatility run. Sector momentum and minimum variance are rejected at submission because their calculation rules are not finalized. |
| Backtest screen | **UI prototype** | The charts and comparison screen at `/backtest` use example data and are not yet connected to the real backtest API. |
| Automatic setting comparison | **Backend and frontend implemented** | Screens and APIs for review, submission, progress, selection, cancellation and retry exist. Because no evaluation split is registered, all results are currently `UNVALIDATED`. |
| ETF and market data | **Real data loaded, corporate actions not loaded** | Representative ETFs for eight sectors were finalized and the mapping published (`SEM-2026-09-16-001`), and 484 trading days of daily prices from 2024-09-19 to 2026-09-15 were loaded. Sector list, representative product info and common evaluable period lookups are available, and backtest submission reads this data. **Distribution and split corporate actions have not been loaded yet**, and the disclosure cross-check record is empty. Trading-halt handling rules are undecided. External macro indicators depend on API keys and provider status. |
| Market flow | **API and some screens implemented** | Market indicator lookup and screen layout exist. Similar-period search by economic area and linking to strategy comparison are later scope. |
| News | **Backend API implemented** | Collection, filtering, clustering, lookup and failure isolation were verified. Integration into user screens is later scope. |
| User authentication | **Some flows implemented** | Sign-up, email verification, sign-in, session restore and screen access protection exist. A backend logout API, and replacing the development user header in backtests with sessions, remain. |
| My Records | **Entry boundary only** | Only the protected entry screen after sign-in exists; record lists, view-again and archiving are not implemented yet. |
| Learn | **Spec stage** | Learning pages for beginners and their link to diagnosis are in product scope but not yet built as screens. |

The verification scope and constraints of real backtest execution are in
[`backtest-execution-verification-2026-09.md`](docs/guides/backtest-execution-verification-2026-09.md), and the
verification scope of ETF and market data, and what it does not guarantee, are in
[`etf-market-data-verification-2026-09.md`](docs/guides/etf-market-data-verification-2026-09.md). The reference
for the scope, priorities and open items of all features is [`specs/README.md`](specs/README.md).

## Backtest service architecture

```text
User
  │
  ▼
Frontend/API client ── request · status lookup ──▶ Backend
                                  │  validate request · record run
                                  ▼
                     RabbitMQ ── distribute job queue
                                  │
                                  ▼
                       Python Worker × N
                                  │  read market data · compute backtest
                                  ▼
                     RabbitMQ ── progress · result events
                                  │
                                  ▼
                              Backend
                                  │  store status · results
                                  ▼
                            PostgreSQL
```

- The backend does not compute backtests; it validates requests and then publishes jobs.
- The backend–worker path below is implemented, but the current backtest UI is not yet connected to this API
  client path.
- `backtest.jobs` handles single analyses, and `backtest.jobs.bulk` handles automatic search and derived runs.
- Workers run the same code in different roles and share jobs through RabbitMQ's competing consumers pattern.
- Status moves through `QUEUED → RUNNING → COMPLETED | FAILED | CANCELLED`. Screens currently refresh by polling.
- Kafka is installed in the development environment but is not used to deliver backtest jobs.
- Adopting Spark or Hadoop has not been decided. It will be decided after run measurements confirm a bottleneck.

The messaging and HTTP contracts are in [`backtest-messaging`](docs/specs/backtest-messaging/) and
[`backtest-api`](docs/specs/backtest-api/), and the design decision to separate requests from runs is in
[`ADR-0006`](docs/adr/0006-backtest-request-run-split.md).

## Tech stack

| Area | Main technologies | Role |
|---|---|---|
| Frontend | React 19, TypeScript, Vite | Strategy, market and authentication screens, and result visualization |
| Backend | Java 21, Spring Boot 3.5, Gradle | API, run coordination, status and result storage |
| Worker | Python 3.11, pandas, NautilusTrader | Multi-asset rebalancing and performance calculation |
| Data | Python 3.11, HTTP client | Collecting and cleaning KRX prices, corporate actions and sector data |
| Messaging | RabbitMQ | Distributing single and bulk jobs, delivering progress and result events |
| Storage | PostgreSQL 16 | User requests, run status, results and reproduction info |
| Infra | Docker Compose, Nginx, Jenkins | Local and production runtime, CI/CD |

## Quick start

### Prerequisites

- Docker and Docker Compose
- Node.js and npm to run the frontend
- To develop individual services directly, you also need Java 21, Python 3.11 and `uv`.

### 1. Prepare environment variables

macOS/Linux:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

The default PostgreSQL and RabbitMQ accounts are for local development. Never commit `.env`. The core containers
run without external API keys, but KRX, ECOS, KOSIS and public data market lookups, and sending email, each need
their own key or account. See the comments in [`.env.example`](.env.example) for the required variables and how
to obtain them.

### 2. Run the backend and workers

```bash
docker compose -f docker-compose.dev.yml --profile app up -d --build
docker compose -f docker-compose.dev.yml ps
```

This starts PostgreSQL, RabbitMQ, Kafka for development, the backend, the single-run worker and the shared worker.

If you have been using an existing `rabbitmq-data` volume since before messaging contract v2, read the safety
conditions and conversion steps in [`backtest-queue-migration.md`](docs/guides/backtest-queue-migration.md)
before starting the services.

### 3. Run the frontend

```bash
cd frontend
npm ci
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend health: `http://localhost:8080/actuator/health`
- RabbitMQ management UI: `http://localhost:15672` — local default account `thorp` / `thorp`

Depending on each feature's implementation status, the screens use a mix of real APIs and example data. To
reproduce the real backtest pipeline with local fixtures, follow the
[`spec 004 quickstart`](specs/004-backtest-execution/quickstart.md).

### 4. Shut down

```bash
docker compose -f docker-compose.dev.yml --profile app down
```

This stops the containers and network but keeps the data volumes.

## Repository guide

| Path | Contents | Read first |
|---|---|---|
| `frontend/` | React screens and API integration | [`frontend/CLAUDE.md`](frontend/CLAUDE.md) |
| `backend/` | Spring API and run coordination | [`backend/CLAUDE.md`](backend/CLAUDE.md) |
| `worker/` | Backtest computation worker | [`worker/README.md`](worker/README.md) |
| `data/` | KRX data pipeline | [`data/README.md`](data/README.md) |
| `specs/` | Feature specs, plans, tasks and contracts | [`specs/README.md`](specs/README.md) |
| `docs/adr/` | Key design decisions | [`docs/adr/0006-backtest-request-run-split.md`](docs/adr/0006-backtest-request-run-split.md) |
| `docs/specs/` | Implemented API and messaging contracts | [`docs/specs/backtest-api/`](docs/specs/backtest-api/) |
| `infra/` | Images, deployment and operations scripts | [`infra/docker-compose.prod.yml`](infra/docker-compose.prod.yml) |

## Development and verification

Per-part rules and representative verification commands follow each folder's `CLAUDE.md`.

```bash
# Backend
cd backend && ./gradlew spotlessCheck test

# Frontend
cd frontend && npm run lint && npm run build

# Worker
cd worker && uv run ruff check src tests scripts && uv run ruff format --check src tests scripts && uv run pytest

# Data
cd data && uv run ruff check src scripts tests && uv run pytest
```

Branch, commit, MR and AI collaboration rules follow [`AGENTS.md`](AGENTS.md), and the top-level product
principles and completion criteria follow the [`constitution`](.specify/memory/constitution.md).

## Disclaimer

Thorp's output is a diagnosis of the chosen rule against historical data. It does not guarantee future returns or
recommend buying or selling any particular strategy or ETF. Judge the status of implemented features, usability
confirmation and effectiveness verification by "Current implementation status" above and each spec's
verification records.
