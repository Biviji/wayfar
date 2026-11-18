# Applies verified/passport-*.json (one passport -> every destination) to the built data:
# data/wayfar-visa.sqlite and data/wayfar-visa.json. build_db.py does the same on a full rebuild.
#
#   py -m uv run --project backend python data/scripts/apply_passport.py
import glob, json, os, sqlite3

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
LISTS = ("conditions", "exceptions", "forms")


def merge(base: dict, rule: dict, pol: dict) -> dict:
    """The dataset row with the passport rule on top. A rule without a status keeps the
    dataset's status, stay and authorisation (only the note and source change)."""
    new = dict(base)
    keep = rule.get("status") is None
    new.update(
        status=base["status"] if keep else rule["status"],
        max_stay_days=base["max_stay_days"] if keep else rule.get("max_stay_days"),
        stay_rule=base["stay_rule"] if keep else rule.get("stay_rule"),
        conditions=rule.get("conditions", []),
        exceptions=rule.get("exceptions", []),
        forms=rule.get("forms", []),
        authorization=rule["authorization"] if "authorization" in rule else (base["authorization"] if keep else None),
        notes=rule.get("notes"),
        verified=rule.get("verified", 1),
        source_name=rule["source_name"],
        source_url=rule["source_url"],
        last_checked=pol["last_checked"],
        next_check_due=pol["next_check_due"],
    )
    if keep and rule.get("max_stay_days") is not None:
        new["max_stay_days"] = rule["max_stay_days"]
    return new


def policies():
    for fn in sorted(glob.glob(os.path.join(HERE, "verified", "passport-*.json"))):
        yield json.load(open(fn, encoding="utf-8"))


def apply_sqlite(path: str) -> int:
    con = sqlite3.connect(path)
    con.row_factory = sqlite3.Row
    # files built before the forms column existed get it here
    if "forms" not in [c[1] for c in con.execute("PRAGMA table_info(visa_rules)")]:
        con.execute("ALTER TABLE visa_rules ADD COLUMN forms TEXT")
    n = 0
    for pol in policies():
        p = pol["passport"]
        for d, rule in pol["rules"].items():
            row = con.execute("SELECT * FROM visa_rules WHERE passport=? AND destination=?", (p, d)).fetchone()
            assert row, (p, d)
            base = dict(row)
            for k in LISTS:
                base[k] = json.loads(base[k]) if base[k] else []
            base["authorization"] = json.loads(base["authorization"]) if base["authorization"] else None
            new = merge(base, rule, pol)
            dv = base["dataset_value"] or ""
            ds_days = int(dv) if dv.isdigit() else None
            same_status = (new["status"] == "visa_free") == dv.isdigit() if dv else True
            new["changed_from_dataset"] = int(not same_status or (ds_days is not None and new["max_stay_days"] != ds_days))
            con.execute(
                """UPDATE visa_rules SET status=?, max_stay_days=?, stay_rule=?, conditions=?, exceptions=?, forms=?,
                   authorization=?, notes=?, verified=?, source_name=?, source_url=?, last_checked=?,
                   next_check_due=?, changed_from_dataset=? WHERE passport=? AND destination=?""",
                (new["status"], new["max_stay_days"], new["stay_rule"],
                 json.dumps(new["conditions"], ensure_ascii=False), json.dumps(new["exceptions"], ensure_ascii=False),
                 json.dumps(new["forms"], ensure_ascii=False),
                 json.dumps(new["authorization"], ensure_ascii=False) if new["authorization"] else None,
                 new["notes"], new["verified"], new["source_name"], new["source_url"], new["last_checked"],
                 new["next_check_due"], new["changed_from_dataset"], p, d))
            n += 1
    con.commit()
    con.close()
    return n


def apply_json(path: str, db: str) -> None:
    """Copies the updated rows from the SQLite file, so both stay identical."""
    data = json.load(open(path, encoding="utf-8"))
    con = sqlite3.connect(db)
    con.row_factory = sqlite3.Row
    for pol in policies():
        rules = data["rules"][pol["passport"]]
        for d in pol["rules"]:
            row = dict(con.execute("SELECT * FROM visa_rules WHERE passport=? AND destination=?", (pol["passport"], d)).fetchone())
            for k in (*LISTS, "authorization"):
                row[k] = json.loads(row[k]) if row[k] else ([] if k in LISTS else None)
            rules[d] = {k: row[k] for k in rules[d]} | {"forms": row["forms"]}
    con.close()
    # every rule carries the forms list, like the SQLite file
    for by_dest in data["rules"].values():
        for rule in by_dest.values():
            rule.setdefault("forms", [])
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    db = os.path.join(DATA, "wayfar-visa.sqlite")
    n = apply_sqlite(db)
    apply_json(os.path.join(DATA, "wayfar-visa.json"), db)
    print(f"applied {n} passport rules")
