# Company ERP

A multi-module ERP platform. The first screen is **Login / Signup**; after signing in you get access to a **Dashboard** and modules. **Tool Quotation** is the first live module (parts, tools, cost sheets, PDF export). Placeholder modules are in place for **Production**, **Quality**, **Store**, and **Dispatch**—you can build them out over time.

See **[docs/ERP-PLAN.md](docs/ERP-PLAN.md)** for the product plan and roadmap.

## Tech Stack

| Layer   | Technology |
|--------|------------|
| Frontend | React 19, Vite 7, React Router 7 |
| Backend  | Node.js, Express 5 |
| Database | SQLite (better-sqlite3) |
| PDF     | pdfmake (client), PDFKit (server), jspdf, html2canvas |
| Other   | mathjs (formula evaluation), CORS, body-parser |

## Project Structure

```
template/
├── package.json          # Root workspace config (client + server)
├── docs/
│   └── ERP-PLAN.md      # ERP roadmap and module plan
├── client/               # React + Vite SPA
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── config.js    # TOOL_QUOTATION_BASE etc.
│       ├── context/
│       │   └── AuthContext.jsx   # Login/signup (mock; plug real API later)
│       ├── components/  # AppShell (sidebar), AppFooter, ProtectedRoute
│       ├── pages/       # LoginPage, DashboardPage, PartsPage, PartToolsPage,
│       │                # ToolSheetPage, SettingsPage, PlaceholderPage (Production/Quality/Store/Dispatch)
│       └── api.js
└── server/               # Express API (Tool Quotation)
    ├── index.js
    ├── routes/           # quotation, parts, tools, materials, settings
    ├── db/, services/, pdf/, data/
    └── ...
```

**Routes:** `/login` → Login/Signup (first page). `/app` → Dashboard. `/app/tool-quotation` → Tool Quotation (parts, tools, sheets, settings). `/app/production`, `/app/quality`, `/app/store`, `/app/dispatch` → placeholders.

## Prerequisites

- **Node.js** 18+ (LTS recommended)
- **npm** 9+ (comes with Node)

## Development

1. **Install dependencies** (from project root):

   ```bash
   npm install
   ```

2. **Run client and server together**:

   ```bash
   npm run dev
   ```

   - Frontend: http://localhost:5173 (Vite dev server; `/api` proxied to backend)
   - Backend: http://localhost:5000

3. **Run only server** (e.g. for testing API):

   ```bash
   npm run start
   ```
   Or with auto-reload: `npm run dev -w server`

4. **Run only client**:

   ```bash
   npm run dev -w client
   ```

## Build for Production

1. **Build the client** (output in `client/dist/`):

   ```bash
   npm run build
   ```

2. **Run the server**
   - **Development** (API only; use Vite for the UI): `npm run start`
   - **Production** (one app: API + frontend from same server): set `NODE_ENV=production` and run `npm run start`. The server will serve the built client and use `PORT` from the environment (default 5000).

   ```bash
   # Windows (PowerShell)
   $env:NODE_ENV="production"; npm run start

   # Windows (CMD)
   set NODE_ENV=production && npm run start

   # macOS / Linux
   NODE_ENV=production npm run start
   ```

The server is set up for **single-app production**: when `NODE_ENV=production`, it serves the built client from `client/dist/` and uses `PORT` from the environment (e.g. for cloud hosts). One URL serves both the app and the API.

---

## Access Online from Any System

To use the app from other devices or share it over the internet, use one of these approaches.

### Option 1: Deploy to a cloud host (recommended for “always on”)

Deploy the whole project so it has a public URL (e.g. `https://your-app.railway.app`). Anyone can open that URL from any system.

1. **Build and run as one app**
   - Build: `npm run build`
   - Run with production mode: `NODE_ENV=production PORT=5000 node server/index.js`  
     (or set `NODE_ENV=production` and `PORT` in your host’s environment; many hosts set `PORT` for you.)
   - The server serves both the API and the static frontend from `client/dist/`.

2. **Where to deploy (examples)**
   - **Railway** – Connect your repo, set root to the project folder, build: `npm install && npm run build`, start: `npm run start -w server`, and set `NODE_ENV=production`. Railway sets `PORT`.
   - **Render** – Web Service, same idea: install, build client, start server with `NODE_ENV=production`. Use a **persistent disk** for `server/data` if you want to keep the SQLite DB.
   - **Fly.io / DigitalOcean / any VPS** – Clone repo, `npm install`, `npm run build`, then run the server with `NODE_ENV=production` and expose the app (e.g. on port 80/443 with a reverse proxy).

3. **Important for SQLite**
   - The DB file is at `server/data/app.sqlite`. On free/ephemeral hosts (e.g. Render free tier), the filesystem may reset on restart. For permanent data, use a persistent disk or switch to a hosted DB later.

Result: **One public URL** (e.g. `https://your-app.railway.app`) — open it from any device and use the app.

---

### Option 2: Expose your PC with a tunnel (quick share / testing)

Use a tunnel so your local server is reachable via a public URL. Good for demos or testing from phones/other PCs without deploying.

1. **Run the app in “production” mode locally**
   ```bash
   npm run build
   set NODE_ENV=production
   npm run start
   ```
   (On macOS/Linux use `export NODE_ENV=production`.)

2. **Create a tunnel to port 5000**
   - **ngrok**: Install from [ngrok.com](https://ngrok.com), then:
     ```bash
     ngrok http 5000
     ```
   - **Cloudflare Tunnel**: `cloudflared tunnel --url http://localhost:5000`
   - **localtunnel**: `npx localtunnel --port 5000`

3. **Use the tunnel URL**
   - ngrok/localtunnel will show a URL like `https://abc123.ngrok.io`. Open it in any browser on any device (same Wi‑Fi or elsewhere). That URL is your app + API.

**Note:** The tunnel URL usually changes each time you start the tunnel (unless you use a fixed domain). Your PC must stay on and the server running for others to access it.

---

### Summary

| Goal                         | Approach                    | Result                          |
|-----------------------------|----------------------------|---------------------------------|
| Use from other devices at home | Same Wi‑Fi: use your PC’s IP, e.g. `http://192.168.1.x:5000` | Only after `npm run build` and `NODE_ENV=production npm run start` (server serves the app). |
| Share with others on the internet (temporary) | Option 2: ngrok / Cloudflare / localtunnel to port 5000 | One public URL; any system can open it. |
| Always-on, any system       | Option 1: Deploy to Railway / Render / VPS | One permanent URL; access from anywhere. |

---

## API Overview

- `GET /` — API welcome
- `GET /api/health` — Health check
- **Quotation**: under `/api` (see `server/routes/quotation.js`)
- **Parts**: under `/api` (see `server/routes/parts.js`)
- **Tools**: under `/api` (see `server/routes/tools.js`)
- **Materials**: under `/api` (see `server/routes/materials.js`)
- **Settings**: under `/api/settings/*` (rates, tool-type components, material grades, standard elements, other costs, supplier)

The client uses `apiGet`, `apiPost`, `apiPut`, `apiDelete` from `client/src/api.js` and assumes the API is at the same origin or configured (e.g. proxy in dev, env in prod).

---

## How to Build This Project If All Source Code Is Lost

If you lose the full source tree but still have (or can reconstruct) the following, you can rebuild the application from scratch.

### What to Preserve (Backup These)

Keep at least:

1. **Root and workspace `package.json` files** (or a list of dependency names/versions).
2. **This README** (or a short doc with stack, scripts, and port numbers).
3. **Database schema** (see below)—either export from `server/db/sqlite.js` or from a running DB.
4. **List of API routes** (e.g. from this README or from `server/index.js` and `server/routes/*.js`).

Optionally: lockfile (`package-lock.json`), `vite.config.js`, and `server/index.js` so you can recreate structure and wiring quickly.

### Step-by-Step Rebuild

#### 1. Reproduce the Repo Layout

```text
template/
├── package.json
├── client/
│   ├── package.json
│   ├── vite.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── App.css
│       ├── index.css
│       ├── api.js
│       └── pages/
│           ├── PartsPage.jsx
│           ├── PartToolsPage.jsx
│           ├── ToolSheetPage.jsx
│           └── SettingsPage.jsx
└── server/
    ├── package.json
    ├── index.js
    ├── routes/
    │   ├── quotation.js
    │   ├── parts.js
    │   ├── tools.js
    │   ├── materials.js
    │   └── settings.js
    ├── db/
    │   ├── sqlite.js
    │   └── materials.js
    ├── services/
    │   ├── excelEngine.js
    │   └── calculationEngine.js
    └── pdf/
        └── partPdf.js
```

#### 2. Root `package.json`

- **Workspaces**: `["client", "server"]`
- **Scripts**:  
  - `dev`: run client and server concurrently (e.g. `concurrently -n client,server -c cyan,magenta "npm run dev -w client" "npm run dev -w server"`)  
  - `start`: `npm run start -w server`  
  - `build`: `npm run build -w client`
- **DevDependencies**: `concurrently` (e.g. `^9.2.1`)

#### 3. Client `package.json`

- **Type**: `"module"`
- **Scripts**: `dev: "vite"`, `build: "vite build"`, `preview: "vite preview"`, `lint: "eslint ."`
- **Dependencies**: react, react-dom, react-router-dom, html2canvas, jspdf, pdfmake (versions as needed).
- **DevDependencies**: vite, @vitejs/plugin-react, eslint and related plugins, @types/react, @types/react-dom, globals.

#### 4. Client Config and Entry

- **vite.config.js**: Use `@vitejs/plugin-react` and proxy `/api` to `http://localhost:5000`.
- **index.html**: Root `<div id="root">`, script `type="module"` pointing to `/src/main.jsx`.
- **main.jsx**: Create root with `createRoot`, wrap app in `StrictMode` and `BrowserRouter`, render `App`.
- **App.jsx**: Use React Router `Routes` and `Route`: `/` → PartsPage, `/settings` → SettingsPage, `/parts/:partId` → PartToolsPage, `/parts/:partId/tools/:toolId` → ToolSheetPage, `*` → redirect to `/`.
- **api.js**: Implement `apiGet`, `apiPost`, `apiPut`, `apiDelete` using `fetch` and JSON; throw on non-ok response with `data.error` or status message.

#### 5. Server `package.json`

- **Main**: `index.js`
- **Type**: `"commonjs"`
- **Scripts**: `start: "node index.js"`, `dev: "nodemon index.js"`
- **Dependencies**: express, cors, body-parser, better-sqlite3, mathjs, pdfkit (and any others used by routes/db/services).
- **DevDependencies**: nodemon.

#### 6. Server Entry `server/index.js`

- Use Express, CORS, `express.json()`.
- Port **5000**.
- Routes: `GET /` (welcome), `GET /api/health` (e.g. `{ ok: true }`).
- Mount under `/api`: quotation, parts, tools, materials, settings routers (from `./routes/quotation`, etc.).

#### 7. Database and Schema

- **Location**: `server/data/app.sqlite` (create `server/data` if needed).
- **Library**: better-sqlite3; open DB, set `journal_mode = WAL`, `foreign_keys = ON`.
- **Migrations**: Run once (e.g. in the same module that opens the DB). Create tables if not exists. Core tables:

  - **materials** — material, density, rate_per_kg, shear_strength  
  - **parts** — id, part_name, annual_volume, created_at, plus optional columns (part_description, tool_life, sheet_thickness, unit, status, approved_at, etc.)  
  - **tools** — id, part_id, tool_name, tool_type, header_json, formulas_json, constants_json, rates_json, totals_json, status, approved_at, updated_at  
  - **raw_material_rows**, **machining_rows**, **standard_elements**, **other_costs** — per tool_id, with row_index where needed  
  - **part_components**, **tool_components**, **tool_material_grades** — links and metadata  
  - **settings** — key/value  
  - **tool_type_components**, **global_material_grades**, **global_standard_elements**, **global_other_costs** — settings-related tables  

- Add any missing columns with `ALTER TABLE ... ADD COLUMN ...` in try/catch (ignore “column already exists”). Seed default materials if the `materials` table is empty.

The exact SQL can be copied from the current `server/db/sqlite.js` (the `migrate()` and `seedMaterials()` logic) and kept in version control or in this README as an appendix.

#### 8. Routes and Business Logic

- **Quotation**: Use materials and calculation logic (e.g. from a `calculationEngine` or equivalent) to compute quotation data; expose via `/api` as in the original routes.
- **Parts**: CRUD for parts; integrate with tools and any part-level PDF (e.g. `partPdf`).
- **Tools**: CRUD for tools; use `excelEngine` (or equivalent) for formula evaluation and tool sheet computation; optionally generate part PDFs.
- **Materials**: Read/write materials (and global material grades if applicable).
- **Settings**: Endpoints for rates, tool-type components, material grades, standard elements, other costs, supplier (get/update); use the same DB and settings tables.

Reimplement each router so that URLs and request/response shapes match what the client expects (see `client/src/pages/*` and `client/src/api.js`).

#### 9. Recreating the Frontend Pages

- **PartsPage**: List parts; link to `/parts/:partId` and to `/settings`.
- **PartToolsPage**: List tools for a part; link to `/parts/:partId/tools/:toolId` and use API for parts/tools.
- **ToolSheetPage**: Load one tool; show/edit tool sheet (headers, formulas, constants, rates, raw material rows, machining rows, standard elements, other costs); use formula engine and API.
- **SettingsPage**: Load/save rates, tool types, tool-type components, global material grades, standard elements, other costs, supplier; use `/api/settings/*` and the same `apiGet`/`apiPost`/`apiPut`/`apiDelete` helpers.

Use the existing API paths and response shapes so that once the backend is up, the frontend can be rebuilt page by page.

#### 10. Build and Run After Rebuild

```bash
cd template
npm install
npm run build
npm run start
```

Then serve the contents of `client/dist/` with your chosen static host and point the client to the server’s URL (or configure the server to serve `client/dist` and the SPA fallback if you add that).

### Minimal “Bootstrap” Checklist

If you are rebuilding with no code at all:

1. Create the three `package.json` files (root, client, server) with correct workspaces and dependencies.
2. Recreate `server/db/sqlite.js` with the full schema and seed data (from backup or this README).
3. Recreate `server/index.js` and the five route files so that all `/api` endpoints used by the client exist (even if they return stub data at first).
4. Recreate `client/vite.config.js`, `index.html`, `main.jsx`, `App.jsx`, and `api.js`.
5. Recreate the four pages so they call the same API paths and handle the same JSON shapes.
6. Run `npm install`, `npm run build`, `npm run start`, and fix any missing dependencies or routes.

Keeping a copy of `server/db/sqlite.js` (schema + migrations + seed) and the root/client/server `package.json` in a safe place (or in this README) will make a full rebuild much faster.
