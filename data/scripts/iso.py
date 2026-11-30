import csv, os, re, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
_n = {}
_csv = os.path.join(HERE, "passport-index-data/passport-index-tidy.csv")
if os.path.exists(_csv):
    with open(_csv) as a, open(os.path.join(HERE, "passport-index-data/passport-index-tidy-iso2.csv")) as b:
        for x, y in zip(csv.reader(a), csv.reader(b)):
            if y[0] != "Passport": _n[x[0]] = y[0]; _n[x[1]] = y[1]
else:  # without the raw dataset: the country names of the built database
    import sqlite3
    for code, name in sqlite3.connect(os.path.join(os.path.dirname(HERE), "wayfar-visa.sqlite")).execute("SELECT iso2, name FROM countries"):
        _n[name] = code; _n[code] = code
def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]", "", s.replace("&", "and"))
IDX = {norm(k): v for k, v in _n.items()}
ALIAS = {"czechrepublic": "CZ", "czechia": "CZ", "republicofkorea": "KR", "southkorea": "KR", "korea": "KR", "turkiye": "TR", "turkey": "TR",
 "unitedstatesofamerica": "US", "usa": "US", "unitedstates": "US", "uk": "GB", "unitedkingdom": "GB", "bruneidarussalam": "BN", "brunei": "BN",
 "uae": "AE", "unitedarabemirates": "AE", "hongkong": "HK", "hongkongsar": "HK", "macao": "MO", "macau": "MO", "macaosar": "MO", "taiwan": "TW",
 "laos": "LA", "laopdr": "LA", "russia": "RU", "russianfederation": "RU", "vietnam": "VN", "vietnam": "VN", "timorleste": "TL", "easttimor": "TL",
 "ivorycoast": "CI", "cotedivoire": "CI", "northmacedonia": "MK", "moldova": "MD", "republicofmoldova": "MD", "vaticancity": "VA", "holysee": "VA",
 "palestine": "PS", "stateofpalestine": "PS", "kosovo": "XK", "eswatini": "SZ", "swaziland": "SZ", "caboverde": "CV", "capeverde": "CV",
 "drcongo": "CD", "democraticrepublicofthecongo": "CD", "congodemrep": "CD", "republicofthecongo": "CG", "congo": "CG", "micronesia": "FM",
 "saintkittsandnevis": "KN", "stkittsandnevis": "KN", "saintlucia": "LC", "stlucia": "LC", "saintvincentandthegrenadines": "VC", "stvincentandthegrenadines": "VC",
 "bahamas": "BS", "thebahamas": "BS", "gambia": "GM", "thegambia": "GM", "iran": "IR", "syria": "SY", "northkorea": "KP", "netherlands": "NL", "thenetherlands": "NL",
 "myanmar": "MM", "burma": "MM", "kyrgyzstan": "KG", "kyrgyzrepublic": "KG", "slovakrepublic": "SK", "bosnia": "BA", "bosniaandherzegovina": "BA",
 "antiguaandbarbuda": "AG", "trinidadandtobago": "TT", "saotomeandprincipe": "ST", "papuanewguinea": "PG", "solomonislands": "SB", "marshallislands": "MH", "czech": "CZ", "macedonia": "MK", "kosovo": "XK", "republicofkosovo": "XK",
 "eswatini": "SZ", "laopeoplesdemocraticrepublic": "LA", "vatican": "VA", "guineabissau": "GW", "saotomeandprincipe": "ST",
 "unitedrepublicoftanzania": "TZ", "tanzania": "TZ", "stvincent": "VC", "saintvincent": "VC", "stkitts": "KN", "dominicanrepublic": "DO",
 "unitedkingdomofgreatbritainandnorthernireland": "GB", "britain": "GB", "korearepublic": "KR", "korearepublicof": "KR"}
IDX.update(ALIAS)
def iso(name):
    k = norm(name)
    if k in IDX: return IDX[k]
    raise KeyError(name)
def isos(names):
    return [iso(n) for n in names]
