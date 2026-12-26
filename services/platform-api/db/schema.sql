-- Phase 2 PostgreSQL 16+ Schema for Jyotish Studio
-- Designed for EF Core (Npgsql) with JSONB chart snapshots and fuzzy geo search.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email               CITEXT UNIQUE NOT NULL,
    password_hash       TEXT NOT NULL,
    display_name        TEXT NOT NULL,
    preferred_ayanamsa  TEXT NOT NULL DEFAULT 'LAHIRI',
    preferred_chart_style TEXT NOT NULL DEFAULT 'NORTH_INDIAN',
    preferred_language  TEXT NOT NULL DEFAULT 'en',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE geo_places (
    id                  BIGINT PRIMARY KEY,
    name                TEXT NOT NULL,
    admin1              TEXT,
    country_code        CHAR(2) NOT NULL,
    latitude            DOUBLE PRECISION NOT NULL,
    longitude           DOUBLE PRECISION NOT NULL,
    iana_timezone       TEXT NOT NULL,
    population          INT DEFAULT 0
);
CREATE INDEX idx_geo_places_name_trgm ON geo_places USING gin (name gin_trgm_ops);

CREATE TABLE birth_profiles (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    full_name           TEXT NOT NULL,
    gender              TEXT,
    birth_date          DATE NOT NULL,
    birth_time          TIME NOT NULL,
    birth_time_accuracy TEXT NOT NULL DEFAULT 'EXACT',
    place_name          TEXT NOT NULL,
    latitude            DOUBLE PRECISION NOT NULL,
    longitude           DOUBLE PRECISION NOT NULL,
    iana_timezone       TEXT NOT NULL,
    utc_offset_minutes  INT NOT NULL,
    birth_utc           TIMESTAMPTZ NOT NULL,
    ayanamsa            TEXT NOT NULL DEFAULT 'LAHIRI',
    node_type           TEXT NOT NULL DEFAULT 'TRUE_NODE',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE chart_snapshots (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    engine_version      TEXT NOT NULL,
    ayanamsa            TEXT NOT NULL,
    house_system        TEXT NOT NULL DEFAULT 'WHOLE_SIGN',
    canonical_json      JSONB NOT NULL,
    paddhati_json       JSONB NOT NULL,
    computed_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (profile_id, engine_version, ayanamsa, house_system)
);

CREATE TABLE diagnosis_runs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    as_of_date          DATE NOT NULL,
    life_domain         TEXT NOT NULL,
    user_concern        TEXT,
    findings_json       JSONB NOT NULL,
    remedies_json       JSONB NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE remedy_plans (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    diagnosis_id        UUID REFERENCES diagnosis_runs(id) ON DELETE SET NULL,
    planet              TEXT NOT NULL,
    category            TEXT NOT NULL,
    title               TEXT NOT NULL,
    instructions        TEXT NOT NULL,
    safety_note         TEXT,
    start_date          DATE NOT NULL,
    target_days         INT,
    status              TEXT NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE matchmaking_records (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    profile_a_id        UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    profile_b_id        UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    result_json         JSONB NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE pdf_reports (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id          UUID NOT NULL REFERENCES birth_profiles(id) ON DELETE CASCADE,
    report_type         TEXT NOT NULL,
    storage_key         TEXT NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
