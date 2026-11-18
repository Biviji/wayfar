# Builds the Wayfar visa rules database from the Passport Index dataset (baseline, unverified)
# and applies verified destination policies from verified/*.json on top.
import csv, json, sqlite3, os, glob, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "passport-index-data")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
DATASET_DATE = "2026-02-17"

# ---- countries
names = {}
with open(os.path.join(SRC, "passport-index-tidy.csv")) as f2, open(os.path.join(SRC, "passport-index-tidy-iso2.csv")) as f1, open(os.path.join(SRC, "passport-index-tidy-iso3.csv")) as f3:
    for a, b, c in zip(csv.reader(f2), csv.reader(f1), csv.reader(f3)):
        if b[0] == "Passport": continue
        names[b[0]] = (c[0], a[0]); names[b[1]] = (c[1], a[1])

def parse(v):
    """dataset value -> (status, max_stay_days)"""
    if v.isdigit(): return ("visa_free", int(v))
    if v == "-1": return ("own_country", None)
    return ({"visa free": "visa_free", "visa on arrival": "visa_on_arrival", "eta": "eta", "e-visa": "evisa",
             "visa required": "visa_required", "no admission": "no_admission"}[v], None)

rules = {}
with open(os.path.join(SRC, "passport-index-tidy-iso2.csv")) as f:
    r = csv.reader(f); next(r)
    for p, d, v in r:
        st, days = parse(v)
        rules[(p, d)] = dict(passport=p, destination=d, status=st, max_stay_days=days, stay_rule=None,
                             conditions=[], exceptions=[], authorization=None, forms=[], notes=None,
                             verified=0, source_name="Passport Index dataset", source_url="https://github.com/imorte/passport-index-data",
                             last_checked=DATASET_DATE, next_check_due=None, dataset_value=v, changed_from_dataset=0)

# ---- verified destination policies
policies = []
for fn in sorted(glob.glob(os.path.join(HERE, "verified", "*.json"))):
    pol = json.load(open(fn))
    dests = (pol.get("destinations") or [pol["destination"]])
    policies.append(pol)
    default = pol["default"]                       # rule for passports not listed in any group
    groups = pol.get("groups", [])
    keep = set(pol.get("keep_dataset", []))
    seen = [p for g in groups for p in g["passports"]]
    dup = {p for p in seen if seen.count(p) > 1}
    assert not dup, (fn, dup)
    for d in dests:
        for p in [x for x in names if x != d and (x, d) in rules]:
            if p in keep or rules[(p, d)]["dataset_value"] in pol.get("keep_dataset_values", []): continue                 # not confirmed from an official source: stays unverified
            rule = dict(default)
            for g in groups:
                if p in g["passports"]: rule = dict(g["rule"]); break
            if p in pol.get("same_bloc", []): rule = {"status": "free_movement", "max_stay_days": None, "stay_rule": "Freedom of movement"}
            base = rules[(p, d)]
            new = dict(base)
            new.update(status=rule["status"], max_stay_days=rule.get("max_stay_days"), stay_rule=rule.get("stay_rule"),
                       conditions=rule.get("conditions", pol.get("conditions", [])), exceptions=rule.get("exceptions", pol.get("exceptions", [])),
                       authorization=rule.get("authorization"), forms=rule.get("forms", pol.get("forms", [])), notes=rule.get("notes"),
                       verified=1, source_name=pol["source_name"], source_url=rule.get("source_url", pol["source_url"]),
                       last_checked=pol["last_checked"], next_check_due=pol["next_check_due"])
            same_status = new["status"] == base["status"] or (new["status"] == "free_movement" and base["status"] == "visa_free")
            same_days = base["max_stay_days"] is None or new["max_stay_days"] == base["max_stay_days"]
            new["changed_from_dataset"] = int(not (same_status and same_days))
            rules[(p, d)] = new

# ---- write sqlite
db = os.path.join(OUT, "wayfar-visa.sqlite")
if os.path.exists(db): os.remove(db)
con = sqlite3.connect(db)
con.executescript(open(os.path.join(HERE, "schema.sql")).read())
con.executemany("INSERT INTO countries VALUES (?,?,?)", [(k, v[0], v[1]) for k, v in sorted(names.items())])
cols = ["passport", "destination", "status", "max_stay_days", "stay_rule", "conditions", "exceptions", "authorization", "forms", "notes",
        "verified", "source_name", "source_url", "last_checked", "next_check_due", "dataset_value", "changed_from_dataset"]
def row(x):
    return [json.dumps(x[c], ensure_ascii=False) if c in ("conditions", "exceptions", "authorization", "forms") and x[c] is not None else x[c] for c in cols]
con.executemany(f"INSERT INTO visa_rules ({','.join(cols)}) VALUES ({','.join('?'*len(cols))})", [row(x) for x in rules.values()])
con.executemany("INSERT INTO destination_policies VALUES (?,?,?,?,?,?)",
                [(d, p["source_name"], p["source_url"], p["last_checked"], p["next_check_due"], p["summary"])
                 for p in policies for d in (p.get("destinations") or [p["destination"]])])
con.commit(); con.close()

# ---- json (nested, for the frontend mock API)
nested = {}
for (p, d), x in rules.items():
    nested.setdefault(p, {})[d] = {k: x[k] for k in cols if k not in ("passport", "destination", "dataset_value")}
json.dump({"generated": datetime.date.today().isoformat(), "baseline": f"Passport Index dataset {DATASET_DATE}",
           "countries": {k: {"iso3": v[0], "name": v[1]} for k, v in sorted(names.items())}, "rules": nested},
          open(os.path.join(OUT, "wayfar-visa.json"), "w"), ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(OUT, "wayfar-visa-rules.csv"), "w", newline="") as f:
    w = csv.writer(f); w.writerow(cols); w.writerows(row(x) for x in rules.values())
v = sum(x["verified"] for x in rules.values()); c = sum(x["changed_from_dataset"] for x in rules.values())
print(f"{len(rules)} rules, {v} verified, {c} corrected vs dataset, {len(policies)} policy files")

# ---- verified passport rules (verified/passport-*.json) on top, e.g. Russian passport -> everywhere
import apply_passport  # noqa: E402
apply_passport.apply_sqlite(db)
apply_passport.apply_json(os.path.join(OUT, "wayfar-visa.json"), db)
