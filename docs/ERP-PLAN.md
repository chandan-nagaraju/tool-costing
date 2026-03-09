# Company ERP – Product plan

This document outlines the plan for the company ERP. **Tool Quotation** is the first live module; other modules are planned and can be added over time.

---

## Vision

A single platform for:

- **Tool Quotation** (live) – Parts, tools, cost sheets, PDF export  
- **Production** – Planning, scheduling, tracking  
- **Quality** – Inspections, checks, non-conformance  
- **Store** – Inventory, stock, materials  
- **Dispatch** – Orders, delivery, logistics  
- **Other** – HR, finance, etc. as needed  

---

## Current state

| Module            | Status        | Route                    |
|-------------------|---------------|--------------------------|
| Login / Signup    | ✅ Implemented | `/login`                 |
| Dashboard         | ✅ Implemented | `/app`                   |
| Tool Quotation    | ✅ Live       | `/app/tool-quotation`     |
| Production        | 📋 Placeholder | `/app/production`       |
| Quality           | 📋 Placeholder | `/app/quality`          |
| Store             | 📋 Placeholder | `/app/store`            |
| Dispatch          | 📋 Placeholder | `/app/dispatch`         |

---

## Auth & company-based (SaaS) architecture

- **Login / Signup** at `/login` uses the **backend API** (`POST /api/auth/login`, `POST /api/auth/signup`).
- All ERP data is **company-scoped**. The server uses `X-Company-Id` (from the client) or default company `1` for every request.
- **Default company:** "Sri Balaji Fabrication Works" (id: 1). Existing data is migrated to this company.
- **Admin user (default company):** `chandanregins1@gmail.com` — password: **`changeme`** (change after first login).
- **New signup:** Creates a new company and a user linked to it; that user gets a fresh ERP environment.
- **Multi-tenant:** Multiple users in the same company share the same parts, tools, and settings.

---

## App structure

- **Entry:** `/` and unknown routes → redirect to `/login` (or `/app` if already logged in).
- **After login:** Redirect to `/app` (Dashboard).
- **App shell:** Sidebar with Dashboard, Tool Quotation, Production, Quality, Store, Dispatch, and Log out.
- **Tool Quotation** keeps existing flows: Parts list → Part details & tools → Tool sheet → Settings. All under `/app/tool-quotation/...`.
- **Other modules** currently show a “Coming soon” placeholder; each can be developed when you’re ready.

---

## Suggested order to build next

1. **Auth (backend)** – Real login/signup, roles if needed.  
2. **Production** – Jobs, schedules, capacity, progress.  
3. **Quality** – Checkpoints, results, reject/accept.  
4. **Store** – Stock levels, movements, min/max, alerts.  
5. **Dispatch** – Orders, shipments, delivery status.  

---

## Tech notes

- **Frontend:** React, Vite, React Router. Auth via `AuthContext` (calls `/api/auth/login` and `/api/auth/signup`); all API requests send `X-Company-Id` via `client/src/api.js`.  
- **Config:** Tool Quotation base path is in `client/src/config.js` (`TOOL_QUOTATION_BASE`).  
- **Backend:** Express API; `server/middleware/company.js` sets `req.companyId` from `X-Company-Id` (default 1). All parts, tools, settings, materials, and related tables are filtered by `company_id`.  
- **DB:** SQLite with `companies`, `users`, and `company_id` on all ERP tables; migration in `server/db/sqlite.js` is safe for existing data (no delete/drop of existing rows).  

---

*Conceived & prompted by Chandan · Built with Cursor*
