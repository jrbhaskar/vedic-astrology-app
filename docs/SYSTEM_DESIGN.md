# Vedic Astrology Platform — System Design & Architecture Specification

> [!NOTE]
> **Goal:** Build a mathematically accurate, multi-paddhati Vedic astrology platform comparable to **Jagannatha Hora**, **AstroSage**, and **Parashara's Light**, capable of correlating **Birth Chart (Natal) × Active Dasha (Timing) × Current Transits (Gochara)** to diagnose current life challenges transparently and recommend safe, graded remedies (*Upayas*).

---

## 1. Tech Stack Decision Guide (Answering Your Architecture Questions)

You asked about combining **C#**, **FastAPI** (assuming *"fantasies"* was autocorrected from FastAPI), **Python**, **`pyswisseph`**, **Oracle / PostgreSQL / MSSQL**, **React + TypeScript**, and whether **C# microservices** are advantageous.

### 1.1 Should You Use C# Microservices?

| Approach | Pros | Cons | Verdict |
| :--- | :--- | :--- | :--- |
| **Pure Python (FastAPI + `pyswisseph`)** + React | Fastest to build MVP; single backend language; native Swiss Ephemeris C bindings; great for rule engines & PDF/AI pipelines | Less ideal if you already prefer C# for enterprise auth, billing, or heavy background job orchestration | Best for solo / fast v1 prototyping |
| **Hybrid: C# (.NET 9) Core Platform + Python FastAPI Astro Engine** + React | Best of both worlds: C# handles **Identity, Profiles, Saved Charts, Matchmaking Orders, Subscriptions, Transit Alerts, PDF Orchestration** with strong typing & high throughput; Python specializes purely in **stateless astronomical math (`pyswisseph`) & paddhati rule packs** | Two backend runtimes to containerize (Docker Compose handles this easily) | **Recommended for production & your stated goals** |
| **Full Multi-Microservice Mesh (6–10 services from Day 1)** | Strict team isolation, independent scaling per domain | High operational overhead (service discovery, distributed transactions, message brokers, debugging) before you even have users | **Avoid for MVP** — start as a **Modular Monolith (C#) + 1 Astro Engine Service (Python)**, split later only when load demands it |

**Direct Recommendation:** Build a **2-Service Architecture** inside Docker Compose:
1. **`astro-engine` (Python 3.12 + FastAPI + `pyswisseph`):** Stateless, pure calculation & rule-evaluation service. Zero database coupling — takes JSON in, returns auditable astronomical & diagnosis JSON out. Easy to unit-test against Jagannatha Hora / DrikPanchang reference charts.
2. **`platform-api` (C# / ASP.NET Core .NET 9 Web API):** Owns users, authentication, birth profiles, place/geocoding cache, saved chart snapshots, transit-alert scheduling (Quartz.NET / Hangfire), matchmaking history, and PDF report orchestration (QuestPDF or Playwright/WeasyPrint).
3. **`web-client` (React + TypeScript + Vite + Tailwind CSS + TanStack Query):** Renders North/South/East Indian SVG charts, interactive Dasha/Transit timelines, problem diagnostics, and remedy checklists.

> [!TIP]
> Because `astro-engine` is stateless and communicates via strict OpenAPI/JSON contracts (or gRPC later), you can easily split C# modules (`AuthService`, `AlertService`, `ReportService`) into separate microservices in Phase 3 **without rewriting a single line of astrology math**.

---

### 1.2 Database Decision: PostgreSQL vs. Oracle vs. MSSQL

**Never run all three databases simultaneously** unless you are integrating with an existing enterprise system. Pick **one primary RDBMS** and keep EF Core abstractions clean so migration remains possible if ever required.

| Criterion | PostgreSQL (Recommended) | Oracle Database | MSSQL (SQL Server) |
| :--- | :--- | :--- | :--- |
| **Licensing & Hosting Cost** | **Free & open source**; cheap everywhere (Oracle Cloud Free Tier, Supabase, RDS, self-hosted Docker) | Expensive commercially (Oracle Free / Autonomous Free Tier has strict limits & heavy RAM footprint locally) | Developer edition free locally; expensive in production (Linux containers supported) |
| **Chart / Dasha JSON Storage** | **Best-in-class (`JSONB` + GIN indexes)** for nested vargas, paddhati outputs, and rule evidence | Good (`JSON` column type in 23ai) | Good (`JSON` / `NVARCHAR(MAX)` with SQL Server 2022/2025) |
| **Geo / Place Search** | **Excellent** (PostGIS or `pg_trgm` fuzzy city search + lat/lon indexing) | Oracle Spatial (heavyweight) | Spatial types built-in |
| **C# / EF Core Support** | Excellent (`Npgsql.EntityFrameworkCore.PostgreSQL`) | Good (`Oracle.EntityFrameworkCore`) | First-party (`Microsoft.EntityFrameworkCore.SqlServer`) |
| **Python Support** | Excellent (`psycopg3` / SQLAlchemy) | Good (`oracledb`) | Moderate (`pyodbc` / ODBC driver pain on Linux) |

**Direct Recommendation:** Use **PostgreSQL 16+** as the single primary database (with **Redis** added in Phase 2 for caching geocoding & repeated transit ephemeris lookups). Use standard EF Core migrations in C# so switching to Oracle or MSSQL later only requires changing the provider package and connection string.

---

## 2. Complete Survey of Vedic Astrology Siddhantas & Paddhatis

You asked: *"What all other available paddhati defined in veda or siddhanta popular today?"*
To build software that stands shoulder-to-shoulder with Jagannatha Hora and Parashara's Light, it helps to separate **(A) Astronomical Foundations (Siddhantas)**, **(B) Reference Frames (Ayanamsas)**, and **(C) Predictive/Remedial Paddhatis (Systems)**.

### 2.1 Astronomical Foundations (*Siddhantas* & Panchang Schools)
| System | Origin / Basis | Modern Popularity & Usage |
| :--- | :--- | :--- |
| **Drik Siddhanta (Drigganita)** | Modern observational astronomy (JPL/Swiss Ephemeris matching actual sky positions & eclipses) | **Industry standard** (Jagannatha Hora default, AstroSage, DrikPanchang, Rashtriya Panchang). **Default engine mode.** |
| **Surya Siddhanta** | Classical Sanskrit astronomical treatise using mean/true epicycle parameters (*Bija* corrections) | Used in traditional almanacs, North Indian *Panchangs*, temple rituals, and certain traditional astrologers. Optional plug-in. |
| **Vakya Siddhanta** | Ancient mnemonic table method (*Vararuchi* / *Kanda* Vakyas) | Popular in **Tamil Nadu & Kerala** temple Panchangs and traditional South Indian astrologers. Optional plug-in. |
| **Arya / Brahma / Siddhanta Shiromani** | Classical treatises (Aryabhatta, Brahmagupta, Bhaskaracharya II) | Primarily historical, research, and academic validation modules. |

*(Note: Strictly speaking, Jyotisha is one of the six **Vedangas**, and classical texts divide it into three **Skandhas** [branches]: **Siddhanta** [astronomy/math], **Samhita** [mundane/omens/vastu/muhurta/earth phenomena], and **Hora** [natal/horary/predictive].)*

---

### 2.2 Ayanamsa Options (Precession Offset)
Selectable per user/chart inside `astro-engine`:
1. **Lahiri / Chitrapaksha** *(Default — official Government of India standard)*
2. **True Chitrapaksha** (exact Spica 180° opposition)
3. **KP (Krishnamurti Old & New)** (required for KP Paddhati)
4. **B.V. Raman** (popular in South India)
5. **Yukteswar / Sri Yukteswar**
6. **Pushya Paksha** (P.V.R. Narasimha Rao / traditionalist option)
7. **Surya Siddhanta / Fagan-Bradley / Ushashashi** (advanced/comparative research)

---

### 2.3 Major Predictive & Remedial Paddhatis Popular Today

| Paddhati | Core Principles & Techniques | Best Used For | Implementation Priority |
| :--- | :--- | :--- | :--- |
| **1. Parashari (BPHS)** | Rasi + Shodashvarga (D1–D60), Bhava Chalit, Shadbala, Ashtakavarga, Vimshottari / Yogini / Ashtottari Dashas, classical Yogas & Doshas | Overall life blueprint, career, marriage, timing, doshas | **P0 — Core MVP** |
| **2. KP (Krishnamurti Paddhati)** | Placidus unequal houses, **Star Lord → Sub Lord → Sub-Sub Lord**, 4-Step Significators, Ruling Planets (RP), Cuspal Interlinks (CIL) | Pinpoint event timing (Yes/No), exact career/marriage/litigation answers | **P1 — High** |
| **3. Jaimini (Upadesha Sutras)** | Chara Karakas (AK, AmK, BK, MK, PK, GK, DK), Rasi Drishti (sign aspects), Arudha Lagna (AL), Upapada (UL), Karakamsha, Chara / Narayana / Sthira Dashas, Argala | Independent cross-verification of Parashari; strong for status, marriage, spiritual path | **P1 — High** |
| **4. Lal Kitab** | Fixed Kaal Purush house signs, *Pacca Ghar*, *Rin* (Karmic debts), *Andha/Soya* (blind/sleeping) planets, *Masnui Grah*, Lal Kitab Varshaphal, iconic practical household Upayas | Actionable everyday remedies & annual problem mitigation | **P1 — High** |
| **5. Tajika / Varshaphal (Annual)** | Solar return chart, Muntha, Varshesh (Lord of the Year), Pancha-Vargiya Bala, 16 Tajika Yogas (*Ithasala, Ishrafa, Nakta, Yamaya*), Mudda & Patyayini Dashas | Detailed 1-year forecast ("How will this year go?") | **P2 — v2** |
| **6. Nadi Astrology (Bhrigu Nandi Nadi / Sapta Rishi / Agastya)** | BNN directional trines (1-5-9, 2-12, 3-7-11), planetary combination rules, Karaka-based transits of Jupiter/Saturn/Rahu-Ketu without relying heavily on Lagna | Fast pattern reading, robust even when birth time is slightly uncertain | **P2 — v2** |
| **7. Prashna (Horary)** | KP Horary (1–249 seed number), Tajika Prashna, Kerala *Ashtamangala* / *Arudha* Prashna | Answering urgent questions when birth time is unknown or lost | **P2 — v2** |
| **8. Muhurta (Electional)** | Panchang (Tithi, Vara, Nakshatra, Yoga, Karana), Tarabala, Chandrabala, Abhijit Muhurta, Rahu Kaal, *Panchak*, *Bhadra*, *Ganda Moola*, event-specific rules | Choosing auspicious dates/times (marriage, business launch, travel, surgery) | **P2 — v2** |
| **9. Sarvatobhadra Chakra (SBC) & Nakshatra Systems** | 9×9 grid *Vedha* (piercing) from transiting planets to natal Nakshatra/Name letter/Tithi/Vara, *Navatara* Chakra, *Sudarshana Chakra* (Lagna + Moon + Sun) | Micro-level daily/monthly transit sensitivity & financial/business timing | **P3 — v3** |
| **10. Specialized Dashas & Samhita Systems** | *Kalachakra Dasha*, *Shodashottari*, *Dwadasottari*, *Ashtottari*, *Shoola Dasha*, *Sudasa*; *Medini* (Mundane) Jyotish; *Vastu* & *Swar* / *Shakun* references; **Medical Astrology (Ayurjyotish)** | Research depth, longevity/health predisposition mapping, macro forecasts | **P3 — v3** |

> [!IMPORTANT]
> **Architectural Secret:** Compute the **base sidereal longitudes, speeds, house cusps, and nakshatra positions once** in `astro-engine`, emit a **Canonical Chart Contract (JSON)**, and make every paddhati (`parashari`, `kp`, `jaimini`, `lal_kitab`, `tajika`, `bnn`) a **pluggable analyzer module** that reads that canonical object. This avoids duplicated math and lets you cross-check consensus across traditions!

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    User["Web Browser (React + TypeScript + SVG Charts)"] --> GW["platform-api (C# ASP.NET Core .NET 9)"]

    subgraph Platform["C# Core Platform (Modular Monolith -> Future Microservices)"]
        GW --> Auth["Auth & User Module"]
        GW --> Profiles["Birth Profiles & Places Module"]
        GW --> Match["Matchmaking / Muhurta Orchestrator"]
        GW --> Alerts["Transit Alert Scheduler (Hangfire/Quartz)"]
        GW --> PDF["PDF Report Generator (QuestPDF / Playwright)"]
    end

    subgraph Astro["Python Astro Engine (Stateless FastAPI)"]
        Core["Ephemeris Core (pyswisseph + Drik/Surya)"]
        P1["Parashari Analyzer (D1-D60, Shadbala, SAV, Dashas)"]
        P2["KP Analyzer (Placidus, Sub-Lords, Significators)"]
        P3["Jaimini Analyzer (Karakas, AL/UL, Chara Dasha)"]
        P4["Lal Kitab Analyzer (Rins, Varshaphal, Upayas)"]
        P5["Diagnosis Engine (Natal x Dasha x Transit)"]
        P6["Remedy Engine (Safety Matrix + Graded Upayas)"]
        Core --> P1 & P2 & P3 & P4
        P1 & P2 & P3 & P4 --> P5
        P5 --> P6
    end

    GW <-->|"REST / OpenAPI JSON (gRPC optional)"| Core
    Alerts -->|"Daily Gochara Checks"| P5
    Platform --> DB[("PostgreSQL 16+ (JSONB + Geo Indexes)")]
    Platform --> Cache[("Redis (Geo & Ephemeris Cache)")]
    Platform --> ObjStore[("Object Storage (Generated PDFs)")]
    P6 -.->|"Optional: Verified JSON Only"| LLM["Narrative Summary Layer (No Math!)"]
```

### Why This Boundary Is Rock Solid
- **Zero hallucinated astrology:** `pyswisseph` computes exact arc-second longitudes; rule engines run pure deterministic code; any optional AI layer **only** turns verified structured findings into compassionate, readable English/Hindi/regional prose.
- **Independent testability:** You can run `pytest` on `astro-engine` against 50+ verified reference horoscopes (from Jagannatha Hora / B.V. Raman / DrikPanchang) without spinning up a database or web server.
- **Easy future scaling:** If daily transit alerts or PDF rendering grow heavy, pull `Alerts` or `PDF` into separate C# worker containers pointing at the same PostgreSQL + Redis + message queue.

---

## 4. Database Schema Design (PostgreSQL)

Using relational columns for querying/indexing plus `JSONB` for rich, versioned astrological payloads:

```sql
-- 1. Users & Preferences
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           CITEXT UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    display_name    TEXT NOT NULL,
    preferred_ayanamsa TEXT NOT NULL DEFAULT 'LAHIRI',
    preferred_chart_style TEXT NOT NULL DEFAULT 'NORTH_INDIAN', -- NORTH / SOUTH / EAST
    preferred_language TEXT NOT NULL DEFAULT 'en',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Master Offline Place Directory (GeoNames + Historical IANA Timezones)
CREATE TABLE geo_places (
    id              BIGINT PRIMARY KEY, -- GeoNames ID
    name            TEXT NOT NULL,
    admin1          TEXT,               -- State / Province
    country_code    CHAR(2) NOT NULL,
    latitude        DOUBLE PRECISION NOT NULL,
    longitude       DOUBLE PRECISION NOT NULL,
    iana_timezone   TEXT NOT NULL,      -- e.g., 'Asia/Kolkata'
    population      INT DEFAULT 0
);
CREATE INDEX idx_geo_places_name_trgm ON geo_places USING gin (name gin_trgm_ops);

-- 3. Saved Birth Profiles (Self, Family, Clients)
CREATE TABLE birth_profiles (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name       TEXT NOT NULL,
    gender          TEXT,
    birth_date      DATE NOT NULL,
    birth_time      TIME NOT NULL,      -- Local civil time at birthplace
    birth_time_accuracy TEXT NOT NULL DEFAULT 'EXACT', -- EXACT / APPROX_15M / UNKNOWN
    place_name      TEXT NOT NULL,
    latitude        DOUBLE PRECISION NOT NULL,
    longitude       DOUBLE PRECISION NOT NULL,
    iana_timezone   TEXT NOT NULL,
    utc_offset_minutes INT NOT NULL,    -- Resolved historically for birth_date!
    birth_utc       TIMESTAMPTZ NOT NULL,
    ayanamsa        TEXT NOT NULL DEFAULT 'LAHIRI',
    node_type       TEXT NOT NULL DEFAULT 'TRUE_NODE', -- MEAN_NODE / TRUE_NODE
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Cached Canonical Chart Snapshots (recomputed if engine_version or ayanamsa changes)
CREATE TABLE chart_snapshots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    engine_version  TEXT NOT NULL,
    ayanamsa        TEXT NOT NULL,
    house_system    TEXT NOT NULL DEFAULT 'WHOLE_SIGN',
    canonical_json  JSONB NOT NULL,     -- D1, Vargas (D2..D60), Shadbala, SAV/BAV, Dashas
    paddhati_json   JSONB NOT NULL,     -- Parashari, KP, Jaimini, Lal Kitab outputs
    computed_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (profile_id, engine_version, ayanamsa, house_system)
);

-- 5. Problem Diagnosis Runs (Snapshot against a specific "as-of" date/current transits)
CREATE TABLE diagnosis_runs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    as_of_date      DATE NOT NULL,
    life_domain     TEXT NOT NULL,      -- ALL / CAREER / FINANCE / MARRIAGE / HEALTH / MIND / LEGAL
    user_concern    TEXT,               -- Optional user-entered problem description
    findings_json   JSONB NOT NULL,     -- Scored findings + exact evidence + relief windows
    remedies_json   JSONB NOT NULL,     -- Ranked safe Upayas linked to root planets
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Remedy Tracking (Users can log daily mantras, charity, fasting adherence)
CREATE TABLE remedy_plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    diagnosis_id    UUID REFERENCES diagnosis_runs(id) ON DELETE SET NULL,
    planet          TEXT NOT NULL,
    category        TEXT NOT NULL,      -- MANTRA / DAAN / FASTING / LIFESTYLE / WORSHIP / GEMSTONE
    title           TEXT NOT NULL,
    instructions    TEXT NOT NULL,
    safety_note     TEXT,
    start_date      DATE NOT NULL,
    target_days     INT,
    status          TEXT NOT NULL DEFAULT 'ACTIVE'
);

-- 7. Exported PDF Reports & Matchmaking Records
CREATE TABLE pdf_reports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id      UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    report_type     TEXT NOT NULL,      -- FULL_KUNDLI / PROBLEM_ANALYSIS / MATCHMAKING / VARSHAPHAL
    storage_key     TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE matchmaking_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    profile_a_id    UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    profile_b_id    UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    result_json     JSONB NOT NULL,     -- Ashta Koota (36 Guna), Kuja Dosha comparison, D9 check
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 5. Problem Diagnosis & Remedy ("Cure") Engine Design

This is the heart of your requirement: *"analyze based on time of birth, place and date of birth and present correct analysis of problems faced based on current data, and how it can be cured."*

### 5.1 Three-Factor Scoring Model: `Promise × Timing × Trigger`

No single transit or yoga creates a real-world problem alone. The engine evaluates **every life domain** (Career, Finance, Marriage/Relationships, Health/Vitality, Education/Mental Peace, Family/Property, Litigation/Obstacles) using three multiplicative layers:

| Layer | What It Checks | Example Signals |
| :--- | :--- | :--- |
| **1. Natal Promise (D1 + Varga + Bala)** | Baseline vulnerability or strength of the house, lord, and natural *Karaka* | Career (10th house/lord, Sun/Saturn, **D10 Dasamsa**); Marriage (7th house/lord, Venus/Jupiter, **D9 Navamsa**); Health (1st/6th/8th/12th, Moon/Sun); Shadbala ratio; *Bhinnashtakavarga* (BAV) points; *Kemadruma / Mangal / Pitru / Kaal Sarp* with **cancellations (*Bhanga*)**. |
| **2. Dasha Activation (Timing)** | Whether the currently running planetary period activates the vulnerable/promising houses | Active **Vimshottari Mahadasha → Antardasha → Pratyantardasha** lords; Dusthana lordship (6/8/12) or *Maraka* (2/7) or *Badhaka* activation; **Cross-check** with Jaimini *Chara Dasha* & KP Sub-Lord of the relevant cusp. |
| **3. Current Gochara (Today's Trigger)** | Live sidereal planetary transits as of `as_of_date` vs. natal Moon & Lagna | **Sade Sati** (Rising/Peak/Setting phase) & **Dhaiya** (4th/8th Saturn); Jupiter/Saturn **Double Transit**; Rahu–Ketu axis over natal luminaries/house lords; **Ashtakavarga transit bindus** (< 4 bindus = friction, ≥ 5 = supportive); **Vedha** (obstruction check); retrograde/combust stations. |

**Deterministic Pressure Score (0–100) per Domain:**
- Weighted combination normalized across Natal Vulnerability (35%), Active Dasha Activation (40%), Current Transit Pressure (25%).
- Classified cleanly as: `Supportive`, `Mixed / Watchful`, `Moderate Friction`, or `High Pressure`.
- **Cross-Paddhati Consensus Badge:** Shows agreement across systems (e.g., *"Parashari: High · Gochara: Sade Sati Peak · KP 10th Cusp: Delayed → Strong confirmation"*).
- **Relief Window Computation:** The engine automatically scans forward day-by-day/week-by-week for the next **24 months** to identify:
  - When the active Antardasha / Pratyantardasha changes
  - When Saturn, Jupiter, or Rahu–Ketu change signs relative to Moon/Lagna
  - Concrete **"Easing Begins"** and **"Supportive Window"** dates.

### 5.2 Sample Auditable Diagnosis JSON Contract

Every statement presented in the UI **must** trace back to an exact evidence object:

```json
{
  "domain": "CAREER",
  "as_of_date": "2026-12-26",
  "pressure_score": 72,
  "status": "HIGH_FRICTION",
  "summary": "Delayed recognition, increased workload, or role restructuring pressure.",
  "evidence": [
    {
      "layer": "NATAL",
      "system": "PARASHARI",
      "factor": "10th Lord Saturn is retrograde in 6th house (conflict/service axis)",
      "weight": 0.65,
      "cancellation_note": "Shadbala is above average (1.18), indicating eventual durability after effort."
    },
    {
      "layer": "DASHA",
      "system": "PARASHARI",
      "factor": "Rahu MD / Saturn AD active (2025-11-14 to 2028-09-20)",
      "weight": 0.85
    },
    {
      "layer": "TRANSIT",
      "system": "GOCHARA",
      "factor": "Transit Saturn over natal Moon (Sade Sati Peak phase), BAV = 2 bindus",
      "weight": 0.80
    }
  ],
  "relief_windows": [
    {
      "date": "2027-06-03",
      "event": "Jupiter transits to supportive house from natal Moon (Double Transit softens friction)"
    },
    {
      "date": "2028-09-20",
      "event": "Rahu MD / Mercury AD begins (Mercury is functional benefic for this Lagna)"
    }
  ],
  "recommended_remedies": [
    {
      "root_planet": "SATURN",
      "functional_role": "MIXED_FUNCTIONAL",
      "category": "DAAN",
      "priority": "PRIMARY",
      "title": "Saturday charity & discipline (Shani Pacification)",
      "instructions": "Donate black sesame, mustard oil, or food to manual laborers on Saturdays.",
      "safety_note": "Low-risk traditional remedy; safe for all Lagnas."
    },
    {
      "root_planet": "SATURN",
      "functional_role": "MIXED_FUNCTIONAL",
      "category": "GEMSTONE",
      "priority": "NOT_RECOMMENDED",
      "title": "Blue Sapphire (Neelam) — Do NOT wear blindly",
      "instructions": "Skipped: Planet currently occupies Dusthana/operates under malefic transit trigger. Pacification preferred over amplification.",
      "safety_note": "Always consult a qualified astrologer before wearing any intense gemstone."
    }
  ]
}
```

### 5.3 Remedy (*Upaya*) Safety & Classification Matrix

A classic failure in amateur astrology apps is blindly prescribing expensive gemstones for whichever planet is troubling the user. Our Remedy Engine enforces the **Parashari Functional Role Matrix**:

| Root Planet Status | Recommended Primary Remedies | Gemstone Rule |
| :--- | :--- | :--- |
| **Weak Functional Benefic** (Lagna, 5th, 9th lord; low Shadbala/combust/debilitated without cancellation) | Beej/Vedic Mantra, Ishta Devata worship, lifestyle alignment | **Eligible** (conditional — must verify non-Maraka & non-Badhaka status) |
| **Afflicted / Over-active Functional Malefic** (6th, 8th, 12th, Maraka, Badhaka lord) | **Pacification only:** Daan (charity), Seva (service), Fasting (*Vrat*), Hanuman/Shiva/Navagraha Stotras, behavioral discipline | **STRICTLY BLOCKED** (never amplify a Dusthana/Maraka lord) |
| **Sade Sati / Rahu–Ketu Axis** | Grounding routines, donation to needy, Vishnu Sahasranama / Hanuman Chalisa / Durga Saptashati excerpts, avoiding impulsive major commitments | **Blocked by default** unless Lagna Lord supports |
| **Lal Kitab Specific (*Rin* / Debt)** | Simple household symbolic actions (e.g., flowing items, feeding crows/dogs/cows, silver/copper tokens) clearly labeled as *Lal Kitab Tradition* | Separate toggle so users can distinguish Parashari vs. Lal Kitab guidance |

> [!CAUTION]
> **Ethical & Medical Safety Guardrail:** Health findings must always be labeled as *traditional astrological tendencies* — **never** a medical diagnosis or replacement for a doctor. Remedies must never promise guaranteed "cures", induce fear, or push costly rituals.

---

## 6. UI/UX Screen Map (React + TypeScript)

1. **Today's Sky & Personal Dashboard:** Active Mahadasha/Antardasha bar, current Sade Sati/Gochara status, top 2 active focus areas, Panchang for user's current city, and remedy checklist streak.
2. **Birth Profile Manager & Accurate Geocoder:** Fast city autocomplete (offline GeoNames + historical UTC/DST preview badge so user immediately sees exact `+05:30` / DST offset), birth-time accuracy flag (*Exact / Approx / Unknown*).
3. **Interactive Chart Lab:**
   - **SVG Chart Renderer** supporting **North Indian (Diamond)**, **South Indian (Square)**, and **East Indian** layouts.
   - Side-by-side comparison: **D1 (Rasi) vs. D9 (Navamsa) / D10 (Dasamsa) / Gochara Overlay**.
   - Planetary table (Sign, Degree, Nakshatra/Pada, Star Lord, Sub Lord, Retro/Combust, Dignity, Shadbala, AV bindus).
   - Toggle tabs for **Parashari | KP | Jaimini | Lal Kitab | Varshaphal**.
4. **Problem Analyzer ("Why Am I Facing This?"):**
   - Select domain (Career, Finance, Marriage, Health, Mind, Legal) or enter a short concern.
   - Shows **Pressure Score gauge**, expandable **"Why?" Evidence Cards** (exact degrees, dasha dates, transit bindus, cancellation checks), and a **24-Month Relief Timeline** chart.
5. **Upaya / Remedy Center:** Categorized tabs (*Mantra, Daan/Charity, Fasting, Lifestyle, Worship, Lal Kitab, Gemstone Eligibility Audit*) with a built-in safety explanation for every excluded gemstone and printable weekly schedule.
6. **Utilities Suite:** Matchmaking (*Ashta Koota* 36 Guna + Mangal Dosha cancellation comparison + D9 check), Muhurta finder (date-range scanner for Marriage/Business/Property/Travel), and Annual Varshaphal.
7. **Report Export:** One-click branded PDF generation (Full Kundli, Current Problem Analysis & Upayas, Matchmaking Report, Varshaphal).

---

## 7. Verification & Astronomical Accuracy Plan

Before trusting any interpretation rule, `astro-engine` must pass **automated accuracy benchmarks**:
1. **Ephemeris Unit Tests:** Compare computed planetary longitudes (within `±0°01'`), Ascendant (`±0°02'`), Nakshatra/Pada, Vimshottari Dasha start/end dates (within `±1 day` for 120-year span), and Sade Sati dates against **10–15 known celebrity/historical reference charts** verified in **Jagannatha Hora** and **DrikPanchang**.
2. **Edge Case Matrix:**
   - Pre-1950 Indian wartime/regional time offsets (e.g., Calcutta/Bombay time vs IST).
   - Western historical DST changes (US/UK/EU birthdates).
   - Birth right at **Sunrise** (Vedic *Vara* / day change vs civil midnight `00:00`!).
   - Birth on **0°/29° sign cusp (*Gandanta* / *Sandhi*)** and **Ayanamsa sensitivity**.
   - High-latitude births (> 66.5°) where Placidus fails → graceful fallback to Whole Sign / Equal / Porphyry.
   - Toggle between **Mean Node** vs **True Node** for Rahu/Ketu.
   - **Unknown birth time** mode → automatically builds **Chandra Lagna (Moon Chart)** & **BNN** analysis while hiding unreliable house-cusp/D9/KP sub-lord claims!

---

## 8. Phased Build Roadmap

| Phase | Scope | Deliverables |
| :--- | :--- | :--- |
| **Phase 1 — MVP Core (Start Here)** | `astro-engine` (Python/FastAPI + `pyswisseph` + Lahiri) + `web-client` (React/TS) + Docker setup | Birth input & timezone/place lookup, D1/D9/D10 SVG charts (North & South Indian), Planets/Nakshatra table, Vimshottari Dasha tree, Current Gochara + Sade Sati, **Problem Diagnosis Engine (Natal × Dasha × Transit)** across 6 domains, **Safe Upaya Engine**, automated accuracy tests |
| **Phase 2 — C# Platform & Persistence** | `platform-api` (ASP.NET Core .NET 9 + EF Core + PostgreSQL) | User auth, saved birth profiles, historical chart snapshots, remedy adherence tracker, PDF report export (Full Kundli + Diagnosis), Ashta Koota Matchmaking + Kuja Dosha comparison |
| **Phase 3 — Multi-Paddhati Expansion** | Add pluggable analyzers to `astro-engine` | **Shadbala & Full Ashtakavarga (SAV/BAV)**, **KP System** (Placidus, Sub-Lords, Significators, Ruling Planets), **Jaimini** (Karakas, AL/UL, Chara Dasha), **Lal Kitab** (Rins, Varshaphal, remedies), **Tajika Varshaphal**, **Muhurta Scanner** |
| **Phase 4 — Advanced & Scale** | Optional microservices + Nadi/SBC + Alerts | Bhrigu Nandi Nadi, KP Horary (Prashna 1–249), Sarvatobhadra Chakra, **Surya/Vakya Siddhanta** options, automated transit-alert emails/notifications (C# worker), optional LLM narrative summary layer (grounded strictly in verified JSON) |

---

## 9. Open Decisions Before Writing Code

Please confirm these points (or hit **Proceed** to accept the recommended defaults):
1. **Stack confirmation:** Approve **Python/FastAPI (`pyswisseph`)** for `astro-engine` + **C# (.NET 9)** for `platform-api` + **PostgreSQL** + **React/TypeScript (Vite)**?
2. **Starting point:** Begin **Phase 1** inside [vedic-astrology-app](file:///home/antigravity/jrbhaskar/vedic-astrology-app) (monorepo layout: `services/astro-engine`, `services/platform-api`, `web`, `docs/SYSTEM_DESIGN.md`, `docker-compose.yml`) so you get a working end-to-end calculation + chart + diagnosis + remedy MVP right away?
3. **Node & House defaults:** Start with **Lahiri Ayanamsa**, **True Node** (selectable Mean Node), and **Whole Sign** houses for Parashari (+ **Placidus** when KP mode is enabled)?
4. **Language:** English first with Sanskrit terminology (with optional Hindi/Devanagari labels structured via i18n keys for easy translation)?
