# Production Order Dashboard — SuDu AI Pre-Task

A full-stack **Production Order Dashboard** built with **Vue 3 (Pinia)** and **Node.js (Express + SQLite)**. Manufacturing managers can sign in, view and filter orders, create new batches, move orders through shop-floor stages, see an explainable priority ranking, and check the status history for any order.

## Live Demo

- **Frontend (Vercel):** https://sudu-ai-assessment.vercel.app
- **Backend API (Render):** https://sudu-production-api.onrender.com/api/health
- **Demo login:** `manager@sudu.ai` / `sudu2026` *(there is also a **Fill Demo** button on the sign-in card)*

> **Note on Render free tier:** If the backend has been idle, the first login request can take 20–40 seconds while Render wakes the service up. On a fresh container start, the server checks if the SQLite database is empty and auto-seeds 8 sample orders so the dashboard is ready to test right away.

---

## Running Locally

**Requirements:** Node.js v20+ (tested on Node v24.13.0) and npm.

### 1. Start the backend (`http://localhost:3001`)

```bash
cd backend
npm install
npm run seed    # Creates backend/data/production.db with 8 sample orders
npm start       # Starts the Express API on port 3001
```

### 2. Start the frontend (`http://localhost:5173`)

Open a second terminal and run:

```bash
cd frontend
npm install
npm run dev     # Starts Vite on port 5173 (proxies /api to localhost:3001)
```

Open `http://localhost:5173`, click **Fill Demo**, and sign in.

### 3. Run the automated tests

```bash
# Backend: 13 Jest + Supertest tests (runs against in-memory SQLite)
cd backend
npm test

# Frontend: 3 Vitest + Vue Test Utils tests + production build check
cd frontend
npm test
npm run build
```

---

## How This Supports SuDu AI's Automation Goal (For Non-Technical Stakeholders)

On most factory floors, supervisors still spend part of every shift checking spreadsheets, figuring out which batch is closest to missing its deadline, and chasing updates on what has already started or finished. This dashboard removes that routine manual work by putting order entry, scheduling priority, and status tracking in one place. Whenever a new order comes in, the system checks the details automatically, ranks it by due date and batch size, and puts the most urgent order right at the top with plain-English reasons for why it should go next. Every time an order moves from Pending to In Progress or Completed, the change is recorded automatically with a timestamp. That frees plant managers from daily status-chasing so they can spend their time on real production issues like machine downtime or supplier delays.

---

## Architecture Overview

I kept the backend and frontend completely separate so each part has one clear job and is easy to test or change on its own.

```mermaid
flowchart LR
    subgraph Frontend["Frontend (Vue 3 + Vite + Pinia)"]
        UI["Components<br/>LoginCard · SummaryCards · RecommendationBanner<br/>OrderForm · OrderTable · OrderHistoryModal"]
        Stores["Pinia Stores<br/>authStore.js · orderStore.js"]
        Client["API Client<br/>orderApi.js"]
        UI <--> Stores
        Stores <--> Client
    end

    subgraph Backend["Backend (Node.js + Express)"]
        Auth["Auth Routes & JWT Guard<br/>authRoutes.js · authMiddleware.js"]
        Routes["Order Routes<br/>orderRoutes.js"]
        Ctrl["Order Controller<br/>orderController.js"]
        Services["Core Logic<br/>validation.js · workflow.js · priorityEngine.js"]
        Repo["Order Repository<br/>orderRepository.js"]
        Err["Error Handler<br/>errorHandler.js"]

        Auth --> Routes
        Routes --> Ctrl
        Ctrl --> Services
        Ctrl --> Repo
        Ctrl -. errors .-> Err
    end

    DB[("SQLite (WAL Mode)<br/>production_orders<br/>order_status_history")]

    Client <-->|"/api/auth & /api/orders (JWT)"| Auth
    Repo <-->|"Parameterized SQL"| DB
```

### What each layer does

- **[`backend/src/config/database.js`](backend/src/config/database.js)** opens SQLite with foreign keys and WAL mode enabled, and creates the tables and indexes automatically. Passing `:memory:` lets tests run without touching local data.
- **[`backend/src/config/seed.js`](backend/src/config/seed.js)** inserts 8 sample manufacturing orders with dates relative to today so priority scores always look realistic whenever someone runs the project.
- **[`backend/src/services/validation.js`](backend/src/services/validation.js)** checks Product Name, positive whole-number Quantity, and real calendar dates (catching invalid dates like `2026-02-31`).
- **[`backend/src/services/workflow.js`](backend/src/services/workflow.js)** enforces allowed status transitions (`Pending -> In Progress -> Completed`, plus pause to `Pending` and reopen to `In Progress`) so orders cannot skip directly from `Pending` to `Completed`.
- **[`backend/src/services/priorityEngine.js`](backend/src/services/priorityEngine.js)** calculates a `0–100` priority score from Due Date urgency (`0–60`), Quantity size (`0–30`), and active status (`0–10`), returning plain-English reasons alongside the score.
- **[`backend/src/repositories/orderRepository.js`](backend/src/repositories/orderRepository.js)** holds all SQLite queries in one place using parameterized queries (`?`) and atomic transactions (`db.transaction`) so order updates and audit history records always save together.
- **[`backend/src/middleware/authMiddleware.js`](backend/src/middleware/authMiddleware.js)** and **[`backend/src/routes/authRoutes.js`](backend/src/routes/authRoutes.js)** handle `POST /api/auth/login` and verify `Authorization: Bearer <token>` headers on `/api/orders`.
- **[`backend/src/controllers/orderController.js`](backend/src/controllers/orderController.js)** handles filtering, search, sorting, pagination, summary counts, and picking the #1 recommended order.
- **[`frontend/src/stores/`](frontend/src/stores/)** uses two Pinia stores (`authStore.js` and `orderStore.js`) so when a manager creates or updates an order, the top KPI cards, recommendation box, and orders table all stay in sync without reloading the page.

### API Endpoints

| Method | Endpoint | Auth | What it does |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Basic health check for Render and local verification |
| `POST` | `/api/auth/login` | Public | Checks email and password, returns an 8-hour JWT token |
| `GET` | `/api/auth/me` | JWT | Returns the signed-in user from the current token |
| `GET` | `/api/orders` | JWT | Lists orders with `status`, `search`, `sort`, `page`, `limit`, plus summary counts and `recommendedNextOrder` |
| `POST` | `/api/orders` | JWT | Validates input, creates the order, and writes its initial history record |
| `PATCH` | `/api/orders/:id` | JWT | Checks workflow rules, updates status and timestamps, and appends a history entry |
| `GET` | `/api/orders/:id/history` | JWT | Returns the full status audit trail for one order |

---

## Database Schema

Two tables are created automatically on startup:

1. **`production_orders`**: `id`, `order_code` (unique, e.g. `PO-2026-001`), `product_name`, `quantity` (`CHECK (quantity > 0)`), `status` (`CHECK IN ('Pending', 'In Progress', 'Completed')`), `due_date`, `started_at`, `completed_at`, `created_at`, `updated_at`.
2. **`order_status_history`**: `id`, `order_id` (`FOREIGN KEY ... ON DELETE CASCADE`), `previous_status`, `new_status`, `note`, `changed_at`.

Indexes added for faster filtering and lookups:
- `idx_orders_status` on `production_orders(status)`
- `idx_orders_due_date` on `production_orders(due_date)`
- `idx_history_order_id` on `order_status_history(order_id)`

---

## Technical Decisions and Assumptions

### Why I picked these tools
- **Vue 3 + Pinia:** Required by the task, and Pinia keeps state clean across components without passing events up and down through every parent file.
- **SQLite (`better-sqlite3`):** Anyone reviewing the repo can run it locally in two commands without installing Postgres or Docker first, while still getting real SQL constraints, indexes, transactions, and `:memory:` databases for fast tests. Because all SQL lives inside `orderRepository.js`, switching to PostgreSQL later only touches that one file.
- **Readable multi-line code style:** I intentionally avoided dense one-liners and nested ternaries, using clear `if / else` blocks and small helper functions so the code is easy to read, debug, and explain.
- **Basic JWT authentication:** Secured `/api/orders` with `jsonwebtoken` (`401` on missing/invalid tokens) while keeping a demo manager login (`manager@sudu.ai` / `sudu2026`, overridable via `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`, and `JWT_SECRET` environment variables) so reviewers can test immediately without going through a registration flow.
- **Plain CSS instead of a UI framework:** Keeps the frontend small and lets me build a clean white-and-blue dashboard layout with soft gray panels, clear focus rings, and responsive breakpoints without extra dependencies.

### Assumptions made
- **Single-factory scope:** Order codes follow one sequence (`PO-YYYY-NNN`). A multi-plant ERP would partition or prefix codes by `plant_id`.
- **Simple role model:** One Plant Manager account is enough to show JWT protection in a prototype; production would store hashed user accounts (`bcrypt`) in a database table with separate Operator and Manager permissions.
- **Deterministic priority baseline:** The `0–100` priority formula uses fixed, explainable weights (`60%` due date, `30%` batch quantity, `10%` active line status) so supervisors can see *why* an order ranked first. Later this can be swapped for an ML model trained on historical lead times without changing the API contract.
- **Date format:** Due dates are stored as `YYYY-MM-DD` strings so they match HTML date inputs directly and sort cleanly in SQL.

---

## Testing Strategy

I split the automated tests into three levels (**16 passing tests total**):

1. **Backend unit tests ([`backend/tests/services.test.js`](backend/tests/services.test.js) — 7 tests):** Tests `validation.js`, `workflow.js`, and `priorityEngine.js` directly with no database or HTTP server needed. Priority tests pass a fixed reference date so they never break when the calendar moves forward.
2. **Backend API integration tests ([`backend/tests/orders.api.test.js`](backend/tests/orders.api.test.js) — 6 tests):** Uses `supertest` against a brand-new `:memory:` SQLite database for every test. Verifies `401` blocking without a JWT, login success/failure, `POST /api/orders` creation and `400` validation errors, `GET /api/orders` search/summary/pagination, `PATCH /api/orders/:id` valid updates vs. blocked `Pending -> Completed` skips (`400`), `404` on unknown IDs, and automatic audit history logging.
3. **Frontend component tests ([`frontend/tests/Dashboard.test.js`](frontend/tests/Dashboard.test.js) — 3 tests):** Uses `Vitest`, `jsdom`, and `@vue/test-utils` with Pinia spies to test rendering orders in `OrderTable.vue`, clicking the status action button via its ARIA label, and checking both empty-form validation and valid submission in `OrderForm.vue`.

---

## Scalability and Extending to Microservices

### What is already built for larger datasets
- SQL indexes on `status`, `due_date`, and `order_id`.
- Server-side pagination with `limit` capped at `100` rows per request so one call cannot load tens of thousands of orders at once.
- `250ms` search debouncing on the frontend so typing in the search box does not fire a request on every single keystroke.
- Parameterized SQL queries, SQLite WAL mode, and database transactions for order + history writes.

### How I would scale this to thousands of concurrent users and microservices

```mermaid
flowchart LR
    Web["Vue 3 ERP Portal"] --> GW["API Gateway & Load Balancer<br/>(JWT / RBAC · Rate Limiting)"]
    GW --> Orders["Order Management Service<br/>(Node.js + PostgreSQL)"]
    Orders --> Cache[("Redis Cache<br/>Summary Counts & Active Queue")]
    Orders --> MQ[("Message Queue<br/>RabbitMQ / Kafka")]
    MQ --> AI["AI Priority & Scheduling Service<br/>(ML Lead-Time & Machine Load)"]
    MQ --> Audit["Audit & Notification Service<br/>(Compliance Log & Overdue Alerts)"]
```

1. **Move from SQLite to PostgreSQL + SQL-side priority sorting:** Right now `priority_score` is computed in Node after SQL filtering. At 100k+ orders, I would move to PostgreSQL (with connection pooling and read replicas) and store a precomputed `priority_score` column updated by a background job, with a composite index on `(status, priority_score DESC, due_date ASC)` so sorting and pagination run fully inside SQL.
2. **Add Redis caching and stateless horizontal scaling:** Because authentication uses stateless JWTs instead of server-side sessions, multiple instances of the Node API can run behind a load balancer right away. High-read dashboard numbers (`summary` counts and `recommendedNextOrder`) can be cached in Redis and invalidated whenever an order is created or updated.
3. **Split into independent microservices:** The current code already separates order storage (`orderRepository.js`), priority scoring (`priorityEngine.js`), and history tracking (`order_status_history`). As the ERP grows, the Order Service can publish events (`order.created`, `order.status_changed`) to RabbitMQ or Kafka so a dedicated **AI Scheduling Service** (factoring in machine capacity and inventory) and an **Audit & Notification Service** (sending alerts for overdue orders) can scale independently without slowing down order writes.

---

## AI Usage Log

I used **Google Antigravity (Gemini)** as a step-by-step guide and study partner while building and testing every part on my own machine. Below are the main ways I used it, the prompts I gave, what it returned, and how I used or changed the output.

### 1. Step-by-step build plan and readable code style
- **Exact prompt:**
  > *"I want a step by step a detailed step by step process to build this : - The steps must be clear and simple to understand because im dyslexic, but also I DETAILED. - I want the solution of steps to be different than the other candidates... - I want you to help me with the steps fully like, once im done with this part, and I approve to go to the next part, we go to the next part. - I might ask you some code that I dont understand as well. And if possible, help me with codes that dont look to short like if else but statement but only in one line."*
- **Relevant AI output:**
  Laid out a 9-step build plan splitting the backend into `config/`, `repositories/`, `services/`, `controllers/`, `routes/`, and `middleware/`, adding an `order_status_history` audit trail, workflow transition rules, and a `0–100` priority score using readable multi-line `if / else` statements.
- **How I incorporated / modified it:**
  I told the assistant not to write the files ahead of me after Step 1 so I could create the files, write/review the code, and run every check myself step by step. I also asked it later to drop `/** ... */` JSDoc comment blocks and use simple `//` comments instead.

### 2. Understanding backend layers and Pinia before moving forward
- **Exact prompts:**
  > *"Can you explain me this code ? What does it do ?"* (for `orderRepository.js` and `errorHandler.js`)
  > *"Can you explain to me the orderController.js in simple terms ? Maybe in steps without subpoints"*
  > *"I still dont get how pinia works, if its just about showing data to the page then why not just put data like php variable into html tags"*
- **Relevant AI output:**
  Walked through `orderRepository.js` as a single database toolbox called on demand by the controller, broke `orderController.js` into 9 flat steps without nested subpoints, explained Express's 4-parameter error middleware, and compared Pinia to a reactive in-browser shared state store versus full-page PHP reloads.
- **How I incorporated / modified it:**
  I tested each layer locally as I went (`npm run seed`, Node service checks, live `Invoke-RestMethod` POST/PATCH calls, and Jest tests) so I actually understood how data flows from SQLite through Express and Pinia to the Vue components.

### 3. Redesigning the dashboard UI from my own reference
- **Exact prompts:**
  > *"Nice it works but I need some changes with ui if you can do it for me please. No need to change to much code, but the design you gave me looks way too like much AI generated. Ill send you a design... I want the table font and design to look like this, you can make main color white and blue as secondary, no need the blue sidebars or anything"*
  > *"Can you drop the SD logo, and put SuDu AI in blue font or something"*
- **Relevant AI output:**
  Replaced the first dark-teal stylesheet with a white-and-blue layout (`index.html`, `style.css`, `App.vue`) using soft cool-gray widget trays (`#eef1f6`), elevated white card rows, clean underlined blue status tabs, and a plain blue `SuDu AI / Production Dashboard` text header without changing any backend or Pinia logic.
- **How I incorporated / modified it:**
  I checked live browser screenshots after each edit, removed the dark header and boxy `SD` badge that felt too AI-generated, and tested filtering, creating orders, updating statuses, and viewing the history modal.

### 4. Adding JWT auth, tests, and deploying to Render + Vercel
- **Exact prompts:**
  > *"6. Optional (Good to Have): Add basic authentication (e.g., JWT-based)... Implement a simple AI-driven feature... Deploy the app to a free hosting platform... Why dont we just do all of these ? Isnt it better ?"*
  > *"I guess building a simple or sufficient one is enough right ? No need to advanced for JWT"*
  > *"Yes, polish my readme, but please, follow my language and style of writing from the onecredit assessment I did before. Make the words look less AI ish"*
- **Relevant AI output:**
  Guided me through adding `jsonwebtoken`, `authMiddleware.js`, `authRoutes.js`, `authStore.js`, `LoginCard.vue`, and 2 extra Jest auth tests, plus auto-seeding empty databases in `server.js` for Render's free tier and adding a `watch()` fix in `App.vue` after spotting that initial login needed a manual refresh on Vercel. Also helped organize this README in my plain-English style.
- **How I incorporated / modified it:**
  I built and tested the JWT login locally, ran all 16 tests (`13` backend + `3` frontend) and `npm run build`, deployed the backend on Render and frontend on Vercel, verified the live deployment end to end, and reviewed the final README before pushing to GitHub.
