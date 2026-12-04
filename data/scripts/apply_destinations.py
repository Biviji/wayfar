# Applies verified destination policies (verified/<CC>.json, from policies.py and
# policies_top50.py) to the built data, data/wayfar-visa.sqlite and data/wayfar-visa.json,
# without the raw Passport Index files: each row keeps its dataset value, so a policy that
# leaves a passport unclassified ("default": None, or keep_dataset) leaves the row alone.
# The verified passport rules (verified/passport-*.json) are applied again on top afterwards.
#
#   py -m uv run --project backend python data/scripts/apply_destinations.py TR CA HK ...
import json, os, sqlite3, sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import apply_passport  # noqa: E402

LISTS = ("conditions", "exceptions", "forms")


def dataset_rule(dv):
    """The raw dataset value -> (status, days), as build_db.parse."""
    if dv and dv.isdigit():
        return "visa_free", int(dv)
    return {"visa free": "visa_free", "visa on arrival": "visa_on_arrival", "eta": "eta", "e-visa": "evisa",
            "visa required": "visa_required", "no admission": "no_admission", "-1": "own_country"}.get(dv or "", None), None


def merge_forms(*lists):
    """One entry per form name, in order."""
    out, seen = [], set()
    for f in (f for lst in lists for f in lst):
        if f["name"] not in seen:
            seen.add(f["name"])
            out.append(f)
    return out


def apply(con, pol):
    dests = pol.get("destinations") or [pol["destination"]]
    groups = pol.get("groups", [])
    seen = [p for g in groups for p in g["passports"]]
    dup = {p for p in seen if seen.count(p) > 1}
    assert not dup, (pol.get("destination"), dup)
    keep = set(pol.get("keep_dataset", []))
    # "secondary": the official pages couldn't be read, so the rules come from a secondary source (e.g. Wikipedia's
    # visa-policy article citing the official lists). The rows get the content and the source, but stay unverified
    # (shown as "Confirm with the embassy"), and the destination doesn't count as having a checked policy.
    verified = 0 if pol.get("secondary") else 1
    forms_all, exempt = pol.get("forms_all", []), set(pol.get("forms_exempt", []))
    n = 0
    for d in dests:
        rows = con.execute("SELECT * FROM visa_rules WHERE destination=? AND passport<>?", (d, d)).fetchall()
        for row in rows:
            p, dv = row["passport"], row["dataset_value"]
            everyone = [] if p in exempt else forms_all
            rule = next((g["rule"] for g in groups if p in g["passports"]), pol["default"])
            if p in pol.get("same_bloc", []):
                rule = {"status": "free_movement", "max_stay_days": None, "stay_rule": "Freedom of movement"}
            if p in keep or dv in pol.get("keep_dataset_values", []) or rule is None:
                # the official page doesn't say: the dataset value stays, unverified; forms everyone
                # files still apply
                if everyone:
                    con.execute("UPDATE visa_rules SET forms=? WHERE passport=? AND destination=?",
                                (json.dumps(merge_forms(everyone), ensure_ascii=False), p, d))
                continue
            ds_status, ds_days = dataset_rule(dv)
            same_status = rule["status"] == ds_status or (rule["status"] == "free_movement" and ds_status == "visa_free")
            same_days = ds_days is None or rule.get("max_stay_days") == ds_days
            con.execute(
                """UPDATE visa_rules SET status=?, max_stay_days=?, stay_rule=?, conditions=?, exceptions=?, forms=?,
                   authorization=?, notes=?, verified=?, source_name=?, source_url=?, last_checked=?, next_check_due=?,
                   changed_from_dataset=? WHERE passport=? AND destination=?""",
                (rule["status"], rule.get("max_stay_days"), rule.get("stay_rule"),
                 json.dumps(rule.get("conditions", pol.get("conditions", [])), ensure_ascii=False),
                 json.dumps(rule.get("exceptions", pol.get("exceptions", [])), ensure_ascii=False),
                 json.dumps(merge_forms(rule.get("forms", pol.get("forms", [])), everyone), ensure_ascii=False),
                 json.dumps(rule["authorization"], ensure_ascii=False) if rule.get("authorization") else None,
                 rule.get("notes"), verified, pol["source_name"], rule.get("source_url", pol["source_url"]),
                 pol["last_checked"], pol["next_check_due"], int(not (same_status and same_days)), p, d))
            n += 1
        if verified:
            con.execute("INSERT OR REPLACE INTO destination_policies VALUES (?,?,?,?,?,?)",
                        (d, pol["source_name"], pol["source_url"], pol["last_checked"], pol["next_check_due"], pol["summary"]))
    return n, dests


def sync_json(path, con, dests):
    """Copies the rows of these destinations from the SQLite file, so both stay identical."""
    data = json.load(open(path, encoding="utf-8"))
    for d in dests:
        for row in con.execute("SELECT * FROM visa_rules WHERE destination=?", (d,)):
            row = dict(row)
            for k in (*LISTS, "authorization"):
                row[k] = json.loads(row[k]) if row[k] else ([] if k in LISTS else None)
            entry = data["rules"][row["passport"]][d]
            data["rules"][row["passport"]][d] = {k: row[k] for k in entry} | {"forms": row["forms"]}
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    db, js = os.path.join(DATA, "wayfar-visa.sqlite"), os.path.join(DATA, "wayfar-visa.json")
    con = sqlite3.connect(db)
    con.row_factory = sqlite3.Row
    touched = []
    for code in sys.argv[1:]:
        pol = json.load(open(os.path.join(HERE, "verified", code + ".json"), encoding="utf-8"))
        n, dests = apply(con, pol)
        touched += dests
        print(f"{code}: {n} passports " + ("updated from a secondary source (unverified)" if pol.get("secondary") else "verified"))
    con.commit()
    sync_json(js, con, touched)
    con.close()
    # the passport rules (Russian passport -> everywhere) stay on top
    apply_passport.apply_sqlite(db)
    apply_passport.apply_json(js, db)
    con = sqlite3.connect(db)
    v, c = con.execute("SELECT sum(verified), count(*) FROM visa_rules").fetchone()
    print(f"{v} of {c} rules verified; {con.execute('SELECT count(*) FROM destination_policies').fetchone()[0]} destinations with a checked policy")
