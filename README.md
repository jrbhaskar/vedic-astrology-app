# Jyotish Studio — Multi-Paddhati Vedic Astrology Platform (v2.0)

A deterministic, Swiss Ephemeris–powered Vedic astrology workbench combining **Parashari (BPHS)**, **KP (Krishnamurti Paddhati)**, **Jaimini**, **Lal Kitab**, **Tajika / Varshaphal**, **Bhrigu Nandi Nadi (BNN)**, **KP Prashna (1–249)**, **Muhurta**, and **Sarvatobhadra Chakra (SBC)** to correlate **Natal Chart × Active Dasha × Current Gochara (Transits)** for transparent life-domain diagnosis and safety-gated remedies (*Upayas*).

See [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) for the complete architecture specification and database schema.

## Monorepo Layout

```text
vedic-astrology-app/
├── docs/SYSTEM_DESIGN.md         # Approved architecture & specification
├── services/
│   ├── astro-engine/             # Python FastAPI + pyswisseph (stateless math & rules v2.0)
│   │   ├── app/
│   │   │   ├── constants.py      # BPHS tables, Ashtakavarga, ordinals, system registry
│   │   │   ├── ephemeris.py      # Swiss Ephemeris (Lahiri/KP/Raman/Surya Siddhanta/Pushya)
│   │   │   ├── places.py         # Offline geocoder + historical IANA DST conversion
│   │   │   └── analyzers/        # parashari, shadbala, dashas_extra, paddhatis, tajika,
│   │   │                         # muhurta, nadi, prashna (1-249), sbc, narrative,
│   │   │                         # diagnosis, remedies, matchmaking
│   │   └── tests/test_engine.py  # 8 automated accuracy & invariant benchmarks
│   └── platform-api/             # C# ASP.NET Core (.NET 10) platform service (v2.0)
│       ├── Data/                 # EF Core entities & DbContext (PostgreSQL or SQLite)
│       ├── Services/             # AuthService (PBKDF2+JWT), PdfReportService (QuestPDF),
│       │                         # TransitAlertWorker (BackgroundService)
│       └── db/schema.sql         # PostgreSQL 16+ DDL (JSONB + pg_trgm)
├── web/                          # React + TypeScript + Vite + Vanilla CSS frontend
│   └── src/
│       ├── components/           # North/South/East Indian SVGs, PlaceAutocomplete,
│       │                         # ToolsTab (Varshaphal/Muhurta/Prashna), MatchmakingTab
│       └── App.tsx               # 7-tab workspace + grounded narrative + print export
└── docker-compose.yml            # postgres + astro-engine + platform-api
```

## Implemented Capabilities (Phases 1–4)
- **Phase 1 (Core MVP):** Birth intake + historical DST geocoder, D1–D60 Vargas, North & South Indian SVG charts, Vimshottari (`MD → AD → PD`), Gochara (`Sade Sati`, `Dhaiya`, `Double Transit`, `Vedha`), Problem Diagnosis (`Natal × Dasha × Transit`), Remedies + strict Gemstone Safety Audit, Ashta Koota Matchmaking.
- **Phase 2 (C# Platform API):** ASP.NET Core `.NET 10` service with EF Core (PostgreSQL in Docker / SQLite locally), salted PBKDF2 + JWT Bearer Auth, Birth Profile CRUD, Remedy Adherence Tracker with daily check-in, **QuestPDF** server-side PDF report generation, Matchmaking history, and `TransitAlertWorker` background scan.
- **Phase 3 (Multi-Paddhati Expansion):** Classical **6-Fold Shadbala** (Shashtiamsas & Rupas, Ishta/Kashta Phala), **Tajika / Varshaphal** (exact Solar Return, Muntha, Varshesh, Ithasala/Ishrafa yogas, Mudda Dasha), and **Muhurta Scanner** (Tarabala, Chandrabala, Abhijit Muhurta, Rahu Kaal, Bhadra/Panchak).
- **Phase 4 (Advanced Systems):** **Bhrigu Nandi Nadi (BNN)**, **KP Horary / Prashna (exact 1–249 table)**, **Sarvatobhadra Chakra (28-Nakshatra incl. Abhijit)**, **Yogini Dasha (36y)**, **Ashtottari Dasha (108y)**, **Sudarshana Chakra**, **Surya Siddhanta & Pushya Paksha** Ayanamsas, **Vakya Siddhanta (Kaliyuga Ahargana comparison vs. Drik)**, **East Indian SVG chart**, and **Deterministic Grounded Narrative Summary**.
- **Cloud Sync UI (`AccountModal`):** Connects the React frontend directly to `platform-api` for JWT sign-in/register, cloud birth profile sync, daily remedy adherence check-ins (`Track Remedy`), Sade Sati transit alerts, and one-click server-side **QuestPDF** download (with graceful `window.print()` fallback when standalone).

## Quick Start

### 1. Python `astro-engine` (port 8000)
```bash
cd services/astro-engine
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```
Tests: `.venv/bin/pytest -v`

### 2. C# `platform-api` (port 5080)
```bash
cd services/platform-api
dotnet run --urls http://127.0.0.1:5080
```
Switch to PostgreSQL via `Database__Provider=Postgres` and `ConnectionStrings__Postgres=...` (configured automatically in `docker-compose.yml`). Set `Jwt__SigningKey` in production.

### 3. React `web` client (port 5173)
```bash
cd web
npm install
npm run dev
```

### 4. Full Docker Stack
```bash
docker compose up --build
```
