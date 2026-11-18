-- Wayfar visa rules schema (SQLite; maps 1:1 to PostgreSQL with JSONB for the JSON columns)
CREATE TABLE countries (
  iso2 TEXT PRIMARY KEY,
  iso3 TEXT NOT NULL,
  name TEXT NOT NULL
);

-- One row per passport -> destination pair.
CREATE TABLE visa_rules (
  passport            TEXT NOT NULL REFERENCES countries(iso2),
  destination         TEXT NOT NULL REFERENCES countries(iso2),
  status              TEXT NOT NULL CHECK (status IN ('own_country','free_movement','visa_free','visa_on_arrival','eta','evisa','visa_required','no_admission')),
  max_stay_days       INTEGER,            -- NULL = unknown / not applicable
  stay_rule           TEXT,               -- e.g. '90 days in any 180-day period'
  conditions          TEXT,               -- JSON array of strings (passport validity, onward ticket, funds...)
  exceptions          TEXT,               -- JSON array of strings (residence permits, other visas held...)
  authorization       TEXT,               -- JSON {name, url, fee, processing, where, documents[], steps[]}: the visa or permit to get first
  forms               TEXT,               -- JSON array of {name, url, when, fee}: arrival cards / declarations filled in before arriving
  notes               TEXT,
  verified            INTEGER NOT NULL DEFAULT 0,   -- 1 = checked against the destination's official source
  source_name         TEXT NOT NULL,
  source_url          TEXT NOT NULL,
  last_checked        TEXT NOT NULL,      -- ISO date
  next_check_due      TEXT,
  dataset_value       TEXT,               -- raw baseline value, kept for diffing future releases
  changed_from_dataset INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (passport, destination)
);
CREATE INDEX visa_rules_destination ON visa_rules(destination);

-- One row per destination whose official policy has been reviewed.
CREATE TABLE destination_policies (
  destination    TEXT PRIMARY KEY REFERENCES countries(iso2),
  source_name    TEXT NOT NULL,
  source_url     TEXT NOT NULL,
  last_checked   TEXT NOT NULL,
  next_check_due TEXT,
  summary        TEXT
);
