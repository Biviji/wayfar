"""The region each destination is grouped under on a traveller's Countries tab (board
PublicProfileCountries: Asia, Europe, Middle East…). Travel regions, not a formal standard:
the Caucasus and Türkiye sit with Europe, Central Asia with Asia."""

from typing import Literal

Region = Literal[
    "Europe",
    "Asia",
    "Middle East",
    "Africa",
    "North America",
    "Central America and the Caribbean",
    "South America",
    "Oceania",
]

# the order the regions are listed in when nothing else decides
REGIONS: tuple[Region, ...] = (
    "Europe",
    "Asia",
    "Middle East",
    "Africa",
    "North America",
    "Central America and the Caribbean",
    "South America",
    "Oceania",
)

_CODES: dict[Region, str] = {
    "Europe": (
        "AD AL AM AT AZ BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GE GR HR HU IE IS IT LI LT"
        " LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA XK"
    ),
    "Asia": (
        "AF BD BN BT CN HK ID IN JP KG KH KP KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM"
        " TW UZ VN"
    ),
    "Middle East": "AE BH IL IQ IR JO KW LB OM PS QA SA SY YE",
    "Africa": (
        "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG"
        " ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW"
    ),
    "North America": "CA MX US",
    "Central America and the Caribbean": (
        "AG BB BS BZ CR CU DM DO GD GT HN HT JM KN LC NI PA SV TT VC"
    ),
    "South America": "AR BO BR CL CO EC GY PE PY SR UY VE",
    "Oceania": "AU FJ FM KI MH NR NZ PG PW SB TO TV VU WS",
}

REGION_OF: dict[str, Region] = {
    code: region for region, codes in _CODES.items() for code in codes.split()
}


def region_of(code: str) -> Region | None:
    return REGION_OF.get(code.upper())
