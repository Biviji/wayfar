"""Cover photos for the destinations without one yet, from Pixabay (free for commercial use).

    cd backend   (add `--with pillow` after `uv run` to save lighter files)
    uv run python ../data/scripts/fetch_covers.py --check        # what each search finds
    uv run python ../data/scripts/fetch_covers.py                # download the missing ones
    uv run python ../data/scripts/fetch_covers.py IT FR          # (re)do only these
    uv run python ../data/scripts/fetch_covers.py IT --query "dolomites"   # a search by hand
    uv run python ../data/scripts/fetch_covers.py IT --skip 2    # the 3rd match instead
    uv run python ../data/scripts/fetch_covers.py IT --query "venice" --pick 3   # chosen by eye
    uv run python ../data/scripts/fetch_covers.py TD --drop      # no good photo: the flag shows

Needs PIXABAY_API_KEY in backend/.env. Each country is searched by its best-known sights
(LANDMARKS), wide photos only, and a photo is kept only when its tags name the place, so a
search can't wander off to another country. The photo is saved as
frontend/public/images/countries/<country-name>.jpg and listed in
frontend/src/features/trips/model/covers.json with where it came from. Countries listed there
as `"by": "traveller"` (photos chosen by hand) are never replaced.
"""

import argparse
import json
import re
import sys
import time
import unicodedata
from pathlib import Path
from typing import Any

import httpx

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "frontend" / "public" / "images" / "countries"
LIST = ROOT / "frontend" / "src" / "features" / "trips" / "model" / "covers.json"
COUNTRIES = ROOT / "data" / "wayfar-visa.json"
ENV = ROOT / "backend" / ".env"
API = "https://pixabay.com/api/"

# what each country is searched by, best first (its most photographed sights)
LANDMARKS: dict[str, list[str]] = {
    "AD": ["andorra mountains", "andorra"],
    "AE": ["dubai skyline burj khalifa", "abu dhabi mosque", "dubai"],
    "AG": ["antigua beach caribbean", "antigua"],
    "AL": ["albania riviera", "berat albania", "albania"],
    "AM": ["armenia monastery ararat", "yerevan", "armenia"],
    "AO": ["kalandula falls", "luanda angola", "angola landscape"],
    "AR": ["patagonia fitz roy", "buenos aires", "argentina"],
    "AT": ["hallstatt", "vienna austria", "austria alps"],
    "AU": ["sydney opera house", "uluru", "australia"],
    "AZ": ["baku flame towers", "baku old city", "azerbaijan mountains"],
    "BA": ["mostar bridge", "sarajevo", "bosnia"],
    "BB": ["barbados beach", "barbados"],
    "BD": ["sundarbans", "bangladesh river boat", "bangladesh landscape"],
    "BE": ["bruges canal", "brussels grand place", "ghent belgium"],
    "BF": ["burkina faso landscape", "sahel africa village", "ouagadougou"],
    "BG": ["rila monastery", "sofia bulgaria", "bulgaria"],
    "BH": ["bahrain skyline", "manama skyline", "bahrain fort"],
    "BI": ["lake tanganyika", "burundi landscape"],
    "BJ": ["ganvie", "benin landscape", "cotonou"],
    "BN": ["brunei mosque", "brunei"],
    "BO": ["salar de uyuni", "bolivia"],
    "BR": ["rio de janeiro", "iguazu falls", "brazil"],
    "BS": ["bahamas beach", "nassau bahamas", "exuma"],
    "BT": ["bhutan tiger nest", "bhutan"],
    "BW": ["okavango delta", "botswana"],
    "BY": ["minsk", "belarus"],
    "BZ": ["belize blue hole", "belize caye", "belize beach"],
    "CA": ["moraine lake", "banff canada", "canada"],
    "CD": ["nyiragongo", "congo rainforest", "lake kivu"],
    "CF": ["central african republic"],
    "CG": ["brazzaville", "congo river brazzaville", "congo rainforest"],
    "CH": ["matterhorn", "swiss alps", "switzerland"],
    "CI": ["abidjan", "ivory coast"],
    "CL": ["torres del paine", "atacama", "chile"],
    "CM": ["mount cameroon", "cameroon landscape", "douala"],
    "CO": ["cartagena", "medellin", "cocora valley"],
    "CR": ["costa rica volcano", "costa rica"],
    "CU": ["havana cuba", "cuba"],
    "CV": ["cape verde island", "sal cape verde", "santo antao"],
    "CY": ["paphos", "ayia napa", "cyprus coast"],
    "CZ": ["prague charles bridge", "prague", "czech republic"],
    "DE": ["neuschwanstein", "berlin brandenburg gate", "germany"],
    "DJ": ["lake assal", "djibouti landscape"],
    "DK": ["copenhagen nyhavn", "copenhagen", "denmark"],
    "DM": ["dominica island", "dominica caribbean"],
    "DO": ["punta cana beach", "santo domingo", "dominican republic beach"],
    "DZ": ["algeria", "algiers"],
    "EC": ["cotopaxi", "quito", "galapagos beach"],
    "EE": ["tallinn", "estonia"],
    "EG": ["pyramids giza", "egypt"],
    "ER": ["asmara", "eritrea landscape"],
    "ES": ["sagrada familia", "seville spain", "spain"],
    "ET": ["simien mountains", "lalibela church", "ethiopia landscape"],
    "FI": ["helsinki", "finland lake", "finland"],
    "FJ": ["fiji island", "fiji"],
    "FM": ["micronesia", "pohnpei"],
    "FR": ["eiffel tower paris", "paris", "france"],
    "GA": ["gabon rainforest", "libreville", "gabon beach"],
    "GB": ["london big ben", "london tower bridge", "england"],
    "GD": ["grenada caribbean", "grenada"],
    "GE": ["georgia caucasus kazbegi", "tbilisi", "georgia caucasus"],
    "GH": ["cape coast castle", "ghana beach", "accra"],
    "GM": ["gambia river", "gambia beach", "banjul"],
    "GN": ["guinea waterfall", "conakry", "fouta djallon"],
    "GQ": ["equatorial guinea", "malabo"],
    "GR": ["santorini", "athens acropolis", "greece"],
    "GT": ["lake atitlan", "tikal", "antigua guatemala"],
    "GW": ["bissagos", "guinea-bissau beach", "bissau"],
    "GY": ["kaieteur falls", "guyana rainforest", "georgetown guyana"],
    "HK": ["hong kong skyline", "hong kong"],
    "HN": ["roatan beach", "copan ruins", "honduras landscape"],
    "HR": ["dubrovnik", "plitvice", "croatia"],
    "HT": ["haiti beach", "citadelle laferriere", "haiti landscape"],
    "HU": ["budapest parliament", "budapest", "hungary"],
    "ID": ["bali rice terraces", "borobudur", "bali temple"],
    "IE": ["cliffs of moher", "ireland", "dublin"],
    "IL": ["jerusalem old city", "dome of the rock", "tel aviv beach"],
    "IN": ["taj mahal", "india"],
    "IQ": ["erbil citadel", "baghdad", "iraq landscape"],
    "IR": ["isfahan mosque", "isfahan", "persepolis"],
    "IS": ["skogafoss", "iceland landscape", "kirkjufell"],
    "IT": ["venice", "rome colosseum", "italy"],
    "JM": ["jamaica beach", "jamaica"],
    "JO": ["petra jordan", "wadi rum", "jordan"],
    "KE": ["kenya safari", "masai mara", "kenya"],
    "KG": ["kyrgyzstan", "issyk kul"],
    "KH": ["angkor wat sunrise", "angkor wat", "cambodia temple"],
    "KI": ["kiribati"],
    "KM": ["comoros"],
    "KN": ["saint kitts", "st kitts"],
    "KW": ["kuwait towers", "kuwait"],
    "KZ": ["almaty", "astana", "kazakhstan"],
    "LA": ["luang prabang", "laos"],
    "LB": ["byblos", "beirut skyline", "lebanon mountains"],
    "LC": ["saint lucia pitons", "saint lucia"],
    "LI": ["vaduz", "liechtenstein"],
    "LK": ["sri lanka", "sigiriya"],
    "LR": ["liberia beach", "monrovia", "liberia landscape"],
    "LS": ["lesotho"],
    "LT": ["vilnius", "lithuania"],
    "LU": ["luxembourg city", "luxembourg"],
    "LV": ["riga old town", "riga", "latvia"],
    "LY": ["libya", "tripoli libya"],
    "MA": ["chefchaouen", "marrakech", "morocco"],
    "MC": ["monaco"],
    "MD": ["moldova", "chisinau"],
    "ME": ["kotor", "montenegro"],
    "MG": ["madagascar baobab", "madagascar"],
    "MH": ["marshall islands", "majuro"],
    "MK": ["ohrid church", "lake ohrid", "skopje"],
    "ML": ["djenne mosque", "mali desert", "bamako"],
    "MM": ["bagan", "myanmar"],
    "MN": ["mongolia", "ulaanbaatar"],
    "MO": ["macau", "macao"],
    "MR": ["mauritania"],
    "MT": ["valletta malta", "malta"],
    "MU": ["mauritius beach", "mauritius"],
    "MV": ["maldives"],
    "MW": ["lake malawi", "malawi"],
    "MX": ["chichen itza", "mexico city", "mexico"],
    "MZ": ["mozambique beach", "mozambique"],
    "NA": ["sossusvlei", "namibia desert", "namibia"],
    "NE": ["niger africa", "niamey"],
    "NG": ["lagos nigeria", "nigeria"],
    "NI": ["nicaragua", "granada nicaragua"],
    "NO": ["norway fjord", "lofoten", "norway"],
    "NP": ["nepal himalaya", "kathmandu", "nepal"],
    "NR": ["nauru"],
    "NZ": ["new zealand mountains", "milford sound", "new zealand"],
    "OM": ["oman", "muscat"],
    "PA": ["panama city", "panama"],
    "PE": ["machu picchu", "peru"],
    "PG": ["papua new guinea"],
    "PH": ["philippines beach", "palawan", "philippines"],
    "PK": ["pakistan mountains", "lahore", "pakistan"],
    "PL": ["krakow", "warsaw", "poland"],
    "PS": ["bethlehem", "palestine"],
    "PT": ["lisbon", "porto portugal", "portugal"],
    "PW": ["palau islands", "palau"],
    "PY": ["paraguay", "asuncion"],
    "QA": ["doha qatar", "qatar"],
    "RO": ["bran castle", "romania"],
    "RS": ["belgrade", "serbia"],
    "RU": ["moscow red square", "saint petersburg", "russia"],
    "RW": ["rwanda", "kigali"],
    "SA": ["saudi arabia", "riyadh", "alula"],
    "SB": ["solomon islands"],
    "SC": ["seychelles beach", "seychelles"],
    "SD": ["sudan pyramids", "sudan"],
    "SE": ["stockholm gamla stan", "stockholm", "sweden lake"],
    "SG": ["singapore marina bay", "singapore"],
    "SI": ["lake bled", "slovenia"],
    "SK": ["bratislava", "high tatras", "slovakia"],
    "SL": ["sierra leone", "freetown"],
    "SM": ["san marino"],
    "SN": ["senegal", "dakar"],
    "SO": ["somalia", "mogadishu"],
    "SR": ["suriname", "paramaribo"],
    "SS": ["south sudan"],
    "ST": ["sao tome"],
    "SV": ["el salvador"],
    "SY": ["syria", "damascus", "palmyra"],
    "SZ": ["eswatini", "swaziland"],
    "TD": ["chad africa", "chad desert"],
    "TG": ["togo africa", "lome"],
    "TH": ["bangkok temple", "thailand beach", "thailand"],
    "TJ": ["tajikistan", "pamir"],
    "TL": ["timor-leste", "east timor", "dili"],
    "TM": ["turkmenistan", "ashgabat"],
    "TN": ["sidi bou said", "tunisia"],
    "TO": ["tonga"],
    "TR": ["cappadocia balloons", "istanbul", "turkey"],
    "TT": ["trinidad and tobago", "tobago"],
    "TV": ["tuvalu"],
    "TW": ["taipei 101", "taiwan"],
    "TZ": ["kilimanjaro", "zanzibar", "tanzania"],
    "UA": ["kyiv", "lviv", "ukraine"],
    "UG": ["uganda"],
    "US": ["new york skyline", "grand canyon", "usa"],
    "UY": ["montevideo", "uruguay"],
    "UZ": ["samarkand registan", "samarkand", "uzbekistan"],
    "VA": ["st peters basilica vatican", "vatican"],
    "VC": ["saint vincent grenadines", "grenadines"],
    "VE": ["angel falls", "venezuela"],
    "VN": ["ha long bay", "hoi an", "vietnam"],
    "VU": ["vanuatu"],
    "WS": ["samoa"],
    "XK": ["prizren", "kosovo"],
    "YE": ["yemen", "socotra"],
    "ZA": ["cape town table mountain", "cape town", "south africa"],
    "ZM": ["victoria falls zambia", "zambia"],
    "ZW": ["victoria falls zimbabwe", "zimbabwe"],
}

# words too common to show that a photo is of the place it was searched for
GENERIC = {
    "skyline",
    "beach",
    "mountains",
    "mountain",
    "temple",
    "city",
    "island",
    "lake",
    "desert",
    "safari",
    "waterfall",
    "africa",
    "caribbean",
    "the",
    "and",
    "of",
    "st",
}


# pictures of things rather than of the place
NOT_A_VIEW = ("flag", "map", "banner", "coin", "stamp", "currency", "passport", "money", "logo")


PEOPLE = {
    "portrait",
    "child",
    "children",
    "kid",
    "kids",
    "girl",
    "boy",
    "baby",
    "woman",
    "man",
    "face",
    "person",
    "people",
    "old man",
    "elderly",
    "smile",
    "eyes",
    "human",
}


def plain(text: str) -> str:
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", plain(name)).strip("-")


def key() -> str:
    for line in ENV.read_text(encoding="utf-8").splitlines():
        if line.startswith("PIXABAY_API_KEY="):
            return line.split("=", 1)[1].strip()
    sys.exit("Set PIXABAY_API_KEY in backend/.env first.")


def search(api_key: str, query: str) -> list[dict[str, Any]]:
    for attempt in range(6):
        res = httpx.get(
            API,
            params={
                "key": api_key,
                "q": query,
                "image_type": "photo",
                "orientation": "horizontal",
                "min_width": "1600",
                "safesearch": "true",
                "order": "popular",
                "per_page": "50",
            },
            timeout=60,
        )
        if res.status_code == 429:
            time.sleep(15 * (attempt + 1))
            continue
        res.raise_for_status()
        return list(res.json()["hits"])
    res.raise_for_status()
    return []


def names_place(hit: dict[str, Any], query: str, country: str) -> bool:
    """The photo's tags name the country, or the specific sight that was searched."""
    tags = plain(hit["tags"])
    if any(w in tags for w in NOT_A_VIEW):
        return False
    # a cover shows the place, not a close-up of someone who lives there
    if {t.strip() for t in tags.split(",")} & PEOPLE:
        return False
    words = [w for w in re.findall(r"[a-z]+", plain(query)) if w not in GENERIC and len(w) > 2]
    # every telling word: "central african republic" must not match "berlin central station"
    return plain(country) in tags or (bool(words) and all(w in tags for w in words))


def wide(hit: dict[str, Any]) -> bool:
    return 1.35 <= hit["imageWidth"] / hit["imageHeight"] <= 2.6


def pick(
    api_key: str, code: str, country: str, queries: list[str], skip: int, chosen: int | None = None
) -> tuple[dict[str, Any] | None, str]:
    if chosen is not None:
        # picked by eye from the search's wide photos (in the order Pixabay gives them)
        found = [h for h in search(api_key, queries[0]) if wide(h)]
        return (found[chosen], queries[0]) if len(found) > chosen else (None, queries[0])
    for query in queries:
        found = [h for h in search(api_key, query) if wide(h) and names_place(h, query, country)]
        if len(found) > skip:
            return found[skip], query
        time.sleep(0.7)  # Pixabay allows 100 searches a minute
    return None, " / ".join(queries)


def save(hit: dict[str, Any], target: Path) -> int:
    for attempt in range(6):
        res = httpx.get(hit["largeImageURL"], timeout=120, follow_redirects=True)
        if res.status_code != 429:
            break
        time.sleep(20 * (attempt + 1))  # Pixabay asks to slow down: wait, then try again
    res.raise_for_status()
    time.sleep(1)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(res.content)
    try:  # lighter files when Pillow is around (uv run --with pillow ...): quality 80, progressive
        from PIL import Image

        Image.open(target).convert("RGB").save(
            target, "JPEG", quality=80, optimize=True, progressive=True
        )
    except ImportError:
        pass
    return target.stat().st_size


def main() -> None:
    parser = argparse.ArgumentParser(description=(__doc__ or "").split("\n")[0])
    parser.add_argument("codes", nargs="*", help="only these countries (ISO codes)")
    parser.add_argument("--check", action="store_true", help="show the picks, save nothing")
    parser.add_argument("--query", help="with one country: search this instead")
    parser.add_argument("--skip", type=int, default=0, help="take a later match (0 = best)")
    parser.add_argument("--pick", type=int, help="with --query: the Nth wide photo, chosen by eye")
    parser.add_argument("--drop", action="store_true", help="remove the country's photo (flag)")
    args = parser.parse_args()
    names = {c: v["name"] for c, v in json.loads(COUNTRIES.read_text("utf-8"))["countries"].items()}
    covers: dict[str, dict[str, str]] = (
        json.loads(LIST.read_text("utf-8")) if LIST.is_file() else {}
    )
    codes = [c.upper() for c in args.codes] or sorted(names)
    if (args.query or args.pick is not None) and len(codes) != 1:
        sys.exit("--query and --pick go with exactly one country.")
    if args.pick is not None and not args.query:
        sys.exit("--pick goes with --query.")
    api_key = key()
    missing: list[str] = []
    for code in codes:
        entry = covers.get(code, {})
        if entry.get("by") == "traveller":
            continue  # chosen by hand: never replaced
        if not args.codes and entry:
            continue  # already has one (name the country to redo it)
        if args.drop:
            covers.pop(code, None)
            (OUT / f"{slug(names[code])}.jpg").unlink(missing_ok=True)
            LIST.write_text(
                json.dumps(dict(sorted(covers.items())), ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            print(f"--  {code}  dropped: the flag shows instead", flush=True)
            continue
        queries = [args.query] if args.query else LANDMARKS.get(code, [names[code]])
        hit, query = pick(api_key, code, names[code], queries, args.skip, args.pick)
        if not hit:
            missing.append(f"{code} {names[code]}: nothing for {query}")
            print(f"--  {code}  nothing for {query}", flush=True)
            continue
        file = f"countries/{slug(names[code])}.jpg"
        line = f"ok  {code}  {query!r}: {hit['tags'][:60]}  {hit['pageURL']}"
        if not args.check:
            size = save(hit, OUT.parent / file)
            covers[code] = {
                "file": file,
                "by": "pixabay",
                "author": str(hit["user"]),
                "page": str(hit["pageURL"]),
            }
            LIST.write_text(
                json.dumps(dict(sorted(covers.items())), ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            line += f"  {size // 1024} KB"
        print(line, flush=True)
    print(f"\n{len(missing)} without a photo.")
    for m in missing:
        print("  " + m)


if __name__ == "__main__":
    main()
