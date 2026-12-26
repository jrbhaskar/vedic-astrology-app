# Jyotish Studio — Multi-Paddhati Vedic Astrology Platform

A deterministic, Swiss Ephemeris–powered Vedic astrology workbench combining **Parashari (BPHS)**, **KP (Krishnamurti Paddhati)**, **Jaimini**, and **Lal Kitab** to correlate **Natal Chart × Active Dasha × Current Gochara (Transits)** for transparent life-domain diagnosis and safety-gated remedies (*Upayas*).

See [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) for the complete architecture specification, Siddhanta/Paddhati survey, database design, and 4-phase roadmap.

## Monorepo Layout

```text
vedic-astrology-app/
├── docs/
│   └── SYSTEM_DESIGN.md          # Approved architecture & roadmap
├── services/
│   ├── astro-engine/             # Python FastAPI + pyswisseph (stateless math & rules)
│   │   ├── app/
│   │   │   ├── constants.py      # Classical BPHS tables, Ashtakavarga, domains
│   │   │   ├── ephemeris.py      # Swiss Ephemeris, Vargas D1–D60, KP sub-lords, Dashas
│   │   │   ├── places.py         # Offline city geocoder + historical IANA DST conversion
│   │   │   └── analyzers/        # parashari, paddhatis (KP/Jaimini/LK), diagnosis, remedies, matchmaking
│   │   └── tests/test_engine.py  # Accuracy benchmarks (SAV=337, Lahiri, DST, safety gates)
│   └── platform-api/             # C# ASP.NET Core (.NET 10) gateway skeleton (Phase 2)
│       └── db/schema.sql         # PostgreSQL 16+ schema (JSONB + pg_trgm geo search)
├── web/                          # React + TypeScript + Vite + Vanilla CSS frontend
│   └── src/
│       ├── components/           # North/South Indian SVG charts, PlaceAutocomplete, Matchmaking
│       └── App.tsx               # 6-tab workspace + local saved profiles + print/PDF export
└── docker-compose.yml
```

## Quick Start (Local Development)

### 1. Start Python `astro-engine` (port 8000)
```bash
cd services/astro-engine
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Run accuracy tests:
```bash
cd services/astro-engine
.venv/bin/pytest -v
```

### 2. Start React `web` client (port 5173)
```bash
cd web
npm install
npm run dev
```
The Vite dev server automatically proxies `/api` and `/health` to `http://127.0.0.1:8000`.

### 3. Optional: Build C# `platform-api` gateway
```bash
cd services/platform-api
dotnet build
```

## Core Safety & Accuracy Principles
- **No hallucinated math:** All planetary longitudes, Vargas, Dashas, Ashtakavarga, and Gochara transits come deterministically from `pyswisseph`.
- **Historical timezone accuracy:** Birth times convert through IANA `zoneinfo` + `tzdata` respecting historical DST offsets.
- **Gemstone Safety Gate:** Functional Malefics, Maraka/Badhaka lords, Rahu/Ketu, and Sade Sati Saturn are flagged `NOT_RECOMMENDED` for gemstones; pacification (*Daan*, *Mantra*, routine) is prioritized instead.
- **Responsible guidance:** Astrological tendencies are framed honestly and never presented as medical, legal, or financial guarantees.
