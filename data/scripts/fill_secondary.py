# Fills the rules that still hold only the raw Passport Index value (no official page covered that passport) from a secondary
# source: Wikipedia's "Visa requirements for <nationality> citizens" articles, one table per passport listing every destination.
# The rows stay unverified ("Confirm with the embassy") and get the article as their source. Verified rows are never touched.
#
#   py -m uv run --project backend python data/scripts/fill_secondary.py fetch   # reads Wikipedia, writes verified/fill-wikipedia.json
#   py -m uv run --project backend python data/scripts/fill_secondary.py apply   # writes the cached rules into the SQLite + JSON data
import html, json, os, re, sqlite3, sys, time, urllib.error, urllib.parse, urllib.request
from html.parser import HTMLParser

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from iso import iso  # noqa: E402

CACHE = os.path.join(HERE, "verified", "fill-wikipedia.json")
CHECKED, DUE = "2026-12-04", "2027-03-01"
API = "https://en.wikipedia.org/w/api.php"
UA = "wayfar-data-script/1.0 (visa data research)"


def api(**params):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json", "formatversion": 2})
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for attempt in range(6):
        time.sleep(1.0)  # stay well under Wikipedia's rate limit
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if attempt == 5 or e.code not in (429, 500, 502, 503, 504):
                raise
            time.sleep(int(e.headers.get("Retry-After") or 0) or 15 * (attempt + 1))
        except OSError:
            if attempt == 5:
                raise
            time.sleep(10 * (attempt + 1))


def gaps(con):
    """(passport, destination) pairs with no verified rule: the raw dataset value, or an earlier fill from these articles."""
    return con.execute("SELECT passport, destination FROM visa_rules WHERE verified=0 AND passport<>destination "
                       "AND (source_name LIKE 'Passport Index%' OR source_name LIKE 'Wikipedia — Visa requirements for %')").fetchall()


def left(con):
    return con.execute("SELECT count(*) FROM visa_rules WHERE verified=0 AND passport<>destination AND source_name LIKE 'Passport Index%'").fetchone()[0]


MANUAL = {c: "Visa requirements for " + t for c, t in {
    "AU": "Australian citizens", "BD": "Bangladeshi citizens", "BY": "Belarusian citizens", "CL": "Chilean citizens", "DK": "Danish citizens",
    "EG": "Egyptian citizens", "FM": "Micronesian citizens", "GM": "Gambian citizens", "HK": "Chinese citizens of Hong Kong",
    "HU": "Hungarian citizens", "ID": "Indonesian citizens", "IE": "Irish citizens", "IL": "Israeli citizens", "IS": "Icelandic citizens",
    "KH": "Cambodian citizens", "KN": "Saint Kitts and Nevis citizens", "KP": "North Korean citizens", "KR": "South Korean citizens",
    "LB": "Lebanese citizens", "LC": "Saint Lucian citizens", "LR": "Liberian citizens", "LT": "Lithuanian citizens", "MA": "Moroccan citizens",
    "MD": "Moldovan citizens", "MK": "citizens of North Macedonia", "MO": "Chinese citizens of Macau", "PH": "Philippine citizens",
    "PK": "Pakistani citizens", "RS": "Serbian citizens", "SG": "Singapore citizens", "SI": "Slovenian citizens", "SN": "Senegalese citizens",
    "SO": "Somali citizens", "TH": "Thai citizens", "TM": "Turkmenistani citizens", "TW": "Taiwanese citizens", "UG": "Ugandan citizens",
    "VN": "Vietnamese citizens", "ZA": "South African citizens"}.items()}


def articles():
    """ISO2 -> article title, read from each article's lead ("... placed on citizens of <country>")."""
    titles, cont = [], {}
    while True:
        r = api(action="query", list="categorymembers", cmtitle="Category:Visa requirements by nationality", cmlimit=500, cmtype="page", **cont)
        titles += [m["title"] for m in r["query"]["categorymembers"] if m["title"].startswith("Visa requirements for ")]
        if "continue" not in r:
            break
        cont = {"cmcontinue": r["continue"]["cmcontinue"]}
    out = {}
    for i in range(0, len(titles), 20):
        r = api(action="query", prop="extracts", exintro=1, explaintext=1, exlimit=20, titles="|".join(titles[i:i + 20]))
        for p in r["query"]["pages"]:
            m = re.search(r"citizens of (?:the )?([A-Z][^.,;(]+?)(?:\s+as of|\s+\(|[.,;]|\s+who\b)", p.get("extract", ""))
            if not m:
                continue
            try:
                code = iso(m.group(1).strip())
            except KeyError:
                continue
            out.setdefault(code, p["title"])  # the first (main) article wins over e.g. "... British Overseas Territories citizens"
    # leads that don't use the "citizens of <country>" wording
    return MANUAL | out


class Tables(HTMLParser):
    """Collects the rows of every wikitable as lists of (text, first link title) cells."""
    def __init__(self):
        super().__init__()
        self.tables, self.depth, self.row, self.cell, self.link, self.skip = [], 0, None, None, None, 0

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == "table" and "wikitable" in (a.get("class") or ""):
            self.depth += 1
            self.tables.append([])
        elif self.depth and tag == "tr":
            self.row = []
        elif self.depth and tag in ("td", "th") and self.row is not None:
            self.cell, self.link = [], None
        elif self.cell is not None and tag == "a" and self.link is None and a.get("title"):
            self.link = a["title"]
        elif tag in ("sup", "style"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("sup", "style") and self.skip:
            self.skip -= 1
        elif self.depth and tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append((re.sub(r"\s+", " ", "".join(self.cell)).strip(), self.link))
            self.cell = None
        elif self.depth and tag == "tr" and self.row is not None:
            if self.row:
                self.tables[-1].append(self.row)
            self.row = None
        elif tag == "table" and self.depth:
            self.depth -= 1

    def handle_data(self, d):
        if self.cell is not None and not self.skip:
            self.cell.append(d)


def status_of(req):
    r = req.lower()
    if re.search(r"freedom of movement", r):
        return "free_movement"
    if re.search(r"admission refused|entry ban|travel ban|not allowed|banned", r):
        return "no_admission"
    if re.search(r"electronic travel authori[sz]ation|\beta\b|\beta-|\betias\b|\bk-eta\b|esta\b|nzeta|eta-il|electronic travel", r):
        return "eta"
    if "visa on arrival" in r or "on arrival" in r:
        return "visa_on_arrival"
    if re.search(r"\be-?visa\b|electronic visa|evisa|online visa", r):
        return "evisa"
    if re.search(r"visa not required|visa-free|visa free|no visa required|not required", r):
        return "visa_free"
    if re.search(r"visa required|visa is required|prior authori", r):
        return "visa_required"
    return None


def days_of(stay):
    s = stay.lower()
    m = re.search(r"(\d+)\s*days?", s)
    if m:
        return int(m.group(1))
    m = re.search(r"(\d+)\s*months?", s)
    if m:
        return int(m.group(1)) * 30
    m = re.search(r"(\d+)\s*weeks?", s)
    if m:
        return int(m.group(1)) * 7
    return None


def parse(title):
    """destination ISO2 -> {status, days, stay, requirement, notes} from the article's tables."""
    r = api(action="parse", page=title, prop="text", redirects=1)
    p = Tables()
    p.feed(r["parse"]["text"])
    out = {}
    for t in p.tables:
        if not t:
            continue
        head = [c[0].lower() for c in t[0]]
        if not head or not any(w in head[0] for w in ("country", "destination", "countries", "territory", "visitor to")):
            continue
        ireq = next((i for i, h in enumerate(head) if "requirement" in h or h.startswith("visa")), 1)
        istay = next((i for i, h in enumerate(head) if "stay" in h), None)
        inote = next((i for i, h in enumerate(head) if "note" in h), None)
        for row in t[1:]:
            if len(row) <= ireq:
                continue
            name, link = row[0]
            code = None
            for cand in (name, link or ""):
                cand = re.sub(r"\s*\(.*?\)", "", cand).strip()
                try:
                    code = iso(cand)
                    break
                except KeyError:
                    continue
            if not code or code in out:
                continue
            req = row[ireq][0]
            st = status_of(req)
            if not st:
                continue
            stay = row[istay][0] if istay is not None and len(row) > istay else ""
            notes = row[inote][0] if inote is not None and len(row) > inote else ""
            days = (days_of(stay) or (days_of(req) if istay is None else None)) if st != "visa_required" else None
            out[code] = {"status": st, "days": days, "stay": stay[:120],
                         "requirement": req[:120], "notes": html.unescape(notes)[:400]}
    return out


def fetch():
    con = sqlite3.connect(os.path.join(DATA, "wayfar-visa.sqlite"))
    need = {}
    for p, d in gaps(con):
        need.setdefault(p, set()).add(d)
    arts = articles()
    cache = json.load(open(CACHE, encoding="utf-8")) if os.path.exists(CACHE) else {"checked": CHECKED, "articles": {}, "rules": {}}
    for p in sorted(need):
        if p in cache["rules"]:
            continue
        title = arts.get(p)
        if not title:
            print("no article for", p)
            continue
        try:
            table = parse(title)
        except Exception as e:  # noqa: BLE001
            print("failed", p, title, e)
            continue
        cache["articles"][p] = title
        got = {d: table[d] for d in sorted(need[p]) if d in table}
        cache["rules"][p] = got
        print(p, title, f"{len(got)}/{len(need[p])}", flush=True)
        time.sleep(0.5)
    json.dump(cache, open(CACHE, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)


# Cases the per-passport tables don't list as an ordinary destination (cross-strait permits, Taiwan and Macau where the passport's
# article omits them, restricted pairs). Each is read from the article named; status, days, stay, notes.
MO_VOA = ("visa_on_arrival", 30, "Up to 30 days (entry permit on arrival)",
          "Entry permit (visa on arrival): MOP 200 single / MOP 300 multiple entry; or an Authorization to Enter and Stay through a representative in Macau.")
TW_VISA = ("visa_required", None, "As granted on the visa", "Not visa-exempt or e-Visa eligible: apply for a visitor visa at a Taiwan representative office.")
TW_EVISA = ("evisa", None, "As granted on the e-Visa", "Eligible for Taiwan's e-Visa (Bureau of Consular Affairs).")
SPECIAL = {
 "Visa policy of Macau": {
  **{(p, "MO"): MO_VOA for p in ("BT", "HT", "KP", "LA", "NI", "PS", "SY", "TJ", "TM", "VA", "YE")},
  ("CN", "MO"): ("visa_required", 90, "As endorsed on the Two-way Permit",
                 "Mainland residents need a Two-way Permit (EEP) with an exit endorsement from the Ministry of Public Security; travellers to or from a third place may use a Chinese passport with an exit endorsement for up to 7 days."),
  ("HK", "MO"): ("visa_free", 365, "Up to 1 year", "Permanent residents of Hong Kong with a Hong Kong Permanent Identity Card or Re-entry Permit; HKSAR passport holders get 7 days in transit."),
  ("TW", "MO"): ("visa_free", None, "No visa needed", "Listed among the visa-exempt."),
 },
 "Visa policy of Taiwan": {
  **{(p, "TW"): TW_VISA for p in ("GY", "KP", "TJ", "TM", "YE")},
  **{(p, "TW"): TW_EVISA for p in ("BH", "LA", "TR", "UZ")},
  **{(p, "TW"): ("visa_required", None, "As granted on the visa", "Subject to Taiwan's special visa requirements for certain nationalities (stricter documents and review).") for p in ("BD", "BT")},
  ("CN", "TW"): ("visa_required", None, "As granted on the Exit & Entry Permit",
                 "Mainland residents need prior approval and an Exit & Entry Permit issued by Taiwan, plus a Taiwan Travel Permit with exit endorsement when departing mainland China. Since Oct 2024 tourism is not allowed, except for residents of Fujian or Shanghai visiting Kinmen and Matsu, or those residing outside mainland China."),
 },
 "Visa requirements for Chinese citizens": {
  ("CN", "HK"): ("visa_required", None, "As endorsed on the permit",
                 "Mainland residents need an Exit-Entry Permit for Travelling to and from Hong Kong and Macau (EEP-HKMO) with an endorsement; transit between mainland China and a third place for up to 7 days without it."),
 },
 "Visa requirements for Chinese citizens of Hong Kong": {
  ("HK", "CN"): ("free_movement", None, "Unlimited (discretionary)", "Enter with the Mainland Travel Permit (Home Return Permit) or a Chinese Travel Document; the HKSAR passport is not accepted for entering mainland China."),
  ("HK", "TW"): ("evisa", 30, "Up to 30 days", "Online Entry Permit, for applicants born in Hong Kong or Macau or meeting the other listed conditions."),
 },
 "Visa requirements for Chinese citizens of Macau": {
  ("MO", "HK"): ("visa_free", 180, "Up to 180 days", "180 days for holders of a Macau Permanent Resident Identity Card; 7 days otherwise."),
  ("MO", "TW"): ("visa_on_arrival", 30, "Up to 30 days", "Entry permit on arrival (NT$300), or free online registration before arrival."),
 },
 "Visa requirements for Taiwanese citizens": {
  ("TW", "CN"): ("visa_required", None, "As permitted by the travel permit", "Enter only with a Mainland Travel Permit for Taiwan Residents (or a Chinese Travel Document), including airside transit."),
  ("TW", "HK"): ("evisa", 30, "Up to 30 days", "Free pre-arrival registration for Taiwan residents (print the authorisation letter); airside transit excepted."),
  ("TW", "RS"): ("visa_required", None, "As granted on the visa", "The visa is issued on a separate travel certificate, as Serbia does not stamp Taiwanese passports."),
 },
 "Visa requirements for Israeli citizens": {
  ("IL", "MY"): ("no_admission", None, "Entry refused", "Israeli citizens are generally refused entry and transit; for other purposes a visa is required."),
  ("IL", "SA"): ("no_admission", None, "Entry refused", "Part of the Arab League boycott of Israel."),
  ("IL", "PK"): ("visa_required", None, "As granted on the visa", "Admission restricted: only with a visa and police registration."),
 },
 "Visa requirements for Indian citizens": {
  ("IN", "PK"): ("visa_required", None, "As granted on the visa", "Visa issuance and travel heavily restricted since the 2025 Pahalgam attack; pilgrim visits are handled separately."),
 },
 "Visa requirements for Kosovar citizens": {
  ("XK", "RS"): ("visa_free", 90, "Up to 90 days", "Enter with a valid Kosovo ID card (Serbia does not accept Kosovo passports); under 16 with a birth certificate."),
 },
 "Visa requirements for North Korean citizens": {
  ("KP", "KR"): ("visa_required", None, "Special inter-Korean visit regime", "Visits require the North/South Korea visitation verification procedure."),
 },
 "Visa requirements for Turkish citizens": {
  ("TR", "MX"): ("eta", 180, "Up to 180 days", "Electronic Authorization System (SAE): ordinary passports, arriving by air only."),
 },
 "Visa requirements for Palestinian citizens": {
  ("PS", "NA"): ("visa_on_arrival", None, "As granted", "eVOA: electronic visa on arrival."),
 },
 "Visa requirements for Palauan citizens": {
  ("PW", "US"): ("visa_free", None, "Indefinite", "Compact of Free Association: Palauan citizens may live and work in the United States without a visa."),
 },
}


def stay_rule(r):
    if r["status"] in ("visa_required", "no_admission"):
        return "Entry refused" if r["status"] == "no_admission" else "As granted on the visa"
    if r["days"]:
        return f"Up to {r['days']} days"
    return r["stay"] or "As granted on entry"


def apply():
    import apply_destinations, apply_passport
    cache = json.load(open(CACHE, encoding="utf-8"))
    db, js = os.path.join(DATA, "wayfar-visa.sqlite"), os.path.join(DATA, "wayfar-visa.json")
    con = sqlite3.connect(db)
    con.row_factory = sqlite3.Row
    todo = {(p, d) for p, d in gaps(con)}
    n, touched = 0, set()
    for p, rules in cache["rules"].items():
        title = cache["articles"][p]
        for d, r in rules.items():
            if (p, d) not in todo:
                continue  # filled already, or verified since
            row = con.execute("SELECT dataset_value FROM visa_rules WHERE passport=? AND destination=?", (p, d)).fetchone()
            ds_status, ds_days = apply_destinations.dataset_rule(row["dataset_value"])
            notes = r["notes"] or None
            if r["requirement"] and r["status"] in ("eta", "evisa", "visa_on_arrival"):
                notes = (r["requirement"] + (". " + notes if notes else "")).strip()
            con.execute("""UPDATE visa_rules SET status=?, max_stay_days=?, stay_rule=?, notes=?, verified=0, source_name=?, source_url=?,
                           last_checked=?, next_check_due=?, changed_from_dataset=? WHERE passport=? AND destination=?""",
                        (r["status"], r["days"], stay_rule(r), notes,
                         f"Wikipedia — {title} (secondary source; no official page covered this passport)",
                         "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")),
                         cache["checked"], DUE,
                         int(not (r["status"] == ds_status and (ds_days is None or r["days"] == ds_days))), p, d))
            n += 1
            touched.add(d)
    for title, rules in SPECIAL.items():
        for (p, d), (st, days, stay, notes) in rules.items():
            if (p, d) not in todo:
                continue
            row = con.execute("SELECT dataset_value FROM visa_rules WHERE passport=? AND destination=?", (p, d)).fetchone()
            ds_status, ds_days = apply_destinations.dataset_rule(row["dataset_value"])
            con.execute("""UPDATE visa_rules SET status=?, max_stay_days=?, stay_rule=?, notes=?, verified=0, source_name=?, source_url=?,
                           last_checked=?, next_check_due=?, changed_from_dataset=? WHERE passport=? AND destination=?""",
                        (st, days, stay, notes, f"Wikipedia — {title} (secondary source; no official page covered this passport)",
                         "https://en.wikipedia.org/wiki/" + urllib.parse.quote(title.replace(" ", "_")), CHECKED, DUE,
                         int(not (st == ds_status and (ds_days is None or days == ds_days))), p, d))
            n += 1
            touched.add(d)
    con.commit()
    apply_destinations.sync_json(js, con, sorted(touched))
    con.close()
    apply_passport.apply_sqlite(db)
    apply_passport.apply_json(js, db)
    con = sqlite3.connect(db)
    print(f"{n} rules filled from Wikipedia across {len(touched)} destinations; {left(con)} still hold only the dataset value")


if __name__ == "__main__":
    {"fetch": fetch, "apply": apply}[sys.argv[1]]()
