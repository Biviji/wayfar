# Russian passport (RU) -> every destination, checked 2026-11-19.
#
# Base: the Consular Department of the Russian MFA list of visa regimes for Russian citizens
# ("as of 13 November 2026"), which cites each agreement. Destination sources were added where
# the list is unclear or out of date, for how and where to apply for a visa, and for the forms a
# traveller fills in before arriving (MDAC, TDAC, Visit Japan Web...). Rows where the sources
# disagree, or where only the dataset says how to get the visa, stay unverified ("Confirm with
# the embassy"); their how-to-apply notes are still shown, as unconfirmed.
#
# Fees are given only where an official or consular page stated them when checked; otherwise
# the portal shows the fee when you apply.
#
# Writes verified/passport-RU.json; apply_passport.py puts it into wayfar-visa.sqlite/.json and
# build_db.py applies it on a full rebuild.
import json, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "verified", "passport-RU.json")
CHECKED, DUE = "2026-11-19", "2027-02-19"

KD_NAME = "MFA of Russia, Consular Department — visa regimes for Russian citizens (as of 13 Nov 2026)"
KD_URL = "https://www.kdmid.ru/info-for-traveling-abroad/reference-information-for-traveling-abroad/list-of-countries-with-simplified-entry/"


def free(days=None, stay=None, **kw):
    return {"status": "visa_free", "max_stay_days": days, "stay_rule": stay, **kw}


def visa(**kw):
    return {"status": "visa_required", **kw}


def unconfirmed(status, days=None, notes=None, **kw):
    """Kept as the dataset has it, with what we found: shown as unconfirmed."""
    return {"status": status, "max_stay_days": days, "notes": notes, "verified": 0, **kw}


def permit(name, url=None, *, where=None, fee=None, processing=None, documents=(), steps=()):
    """The visa or travel permit to get before the trip, and how to get it."""
    out = {"name": name, "url": url, "where": where, "fee": fee, "processing": processing,
           "documents": list(documents), "steps": list(steps)}
    return {k: v for k, v in out.items() if v not in (None, [])}


def form(name, url, when, fee=None):
    """A form filled in before arriving (arrival card, declaration). fee None = free."""
    return {k: v for k, v in {"name": name, "url": url, "when": when, "fee": fee}.items() if v is not None}


# ---------------------------------------------------------------- common pieces
PASSPORT = "Russian international passport (zagranpasport) valid for the whole stay"
PASSPORT_6 = "Russian international passport valid at least 6 months from arrival"
ONWARD = "Return or onward ticket and where you'll stay: airlines and border officers may ask"
INTERNAL_OK = "You can also enter with the Russian internal passport"
SCHENGEN_ONLY = "Reached only through the Schengen area: you need a Schengen visa to get there"
EMBASSY_STEPS = [
    "Check the current list on the website of the embassy or consulate in Russia",
    "Fill in the application form and gather the documents",
    "Submit them at the embassy (or its visa centre) and pay the fee",
    "Collect your passport with the visa",
]
EVISA_STEPS = [
    "Apply on the official portal only (look-alike sites charge extra)",
    "Upload a scan of your passport photo page and a photo, and pay online",
    "Print the approval or keep it on your phone, and show it at check-in and at the border",
]
EVISA_DOCS = [PASSPORT_6, "Passport photo page scan and a recent photo", "Return ticket and hotel booking"]
VOA_DOCS = [PASSPORT_6, "Return or onward ticket", "Hotel booking", "The visa fee in cash (US dollars)"]

# ---------------------------------------------------------------- forms filled in before arriving
MDAC = form("Malaysia Digital Arrival Card (MDAC)", "https://imigresen-online.imi.gov.my/mdac/main", "Within 3 days before arrival")
TDAC = form("Thailand Digital Arrival Card (TDAC)", "https://tdac.immigration.go.th/", "Within 3 days before arrival")
SGAC = form("SG Arrival Card", "https://eservices.ica.gov.sg/sgarrivalcard/", "Within 3 days before arrival (website or MyICA app)")
ETRAVEL = form("Philippines eTravel", "https://etravel.gov.ph/", "Within 72 hours before arrival")
ALLID = form("All Indonesia arrival card (immigration, customs, health)", "https://allindonesia.imigrasi.go.id/", "Within 3 days before arrival, or on arrival")
BALI = form("Bali tourist levy (Bali only)", "https://lovebali.baliprov.go.id/", "Before or on arrival", "IDR 150,000 per person")
IMUGA = form("IMUGA traveller declaration", "https://imuga.immigration.gov.mv/", "Within 96 hours before arrival")
INDIA_ARR = form("India e-Arrival card", "https://indianvisaonline.gov.in/", "Up to 72 hours before arrival")
CN_ARR = form("China arrival card", "https://s.nia.gov.cn/ArrivalCardFillingPC/", "Online before the trip, or on paper on arrival")
KH_ARR = form("Cambodia e-Arrival card", "https://arrival.gov.kh/", "Within 7 days before arrival")
LA_ARR = form("Lao digital arrival form", "https://immigration.gov.la/", "Within 3 days before arrival (main airports and the Friendship Bridge)")
MU_FORM = form("Mauritius All-in-One Travel Digital Form", "https://safemauritius.govmu.org/", "Before departure")
SC_TA = form("Seychelles Travel Authorisation", "https://seychelles.govtas.com/", "Before departure", "EUR 10 plus charges (about EUR 12)")
CV_EASE = form("Cape Verde EASE pre-registration and airport security fee (TSA)", "https://www.ease.gov.cv/", "At least 5 days before arrival", "Airport security fee, paid online")
DO_ETICKET = form("Dominican Republic e-Ticket (immigration and customs)", "https://eticket.migracion.gob.do/", "Before the flight")
CU_FORM = form("D'Viajeros (immigration, customs and health)", "https://dviajeros.mitrans.gob.cu/", "Before the flight")
CO_MIG = form("Check-MIG (Migración Colombia)", "https://apps.migracioncolombia.gov.co/pre-registro/", "72 hours to 1 hour before the flight")
TW_ARR = form("Taiwan online arrival card", "https://niaspeedy.immigration.gov.tw/webacard/", "Before arrival")
VJW = form("Visit Japan Web (immigration and customs QR code)", "https://services.digital.go.jp/en/visit-japan-web/", "Before the flight; one code per traveller (optional — paper forms on board otherwise)")
NP_ARR = form("Nepal online arrival form", "https://nepaliport.immigration.gov.np/", "Within 15 days before arrival (or at the airport kiosks)")
ID_EVOA = "Indonesia e-VOA"

# ---------------------------------------------------------------- Schengen
SCH_FEE = "EUR 90 (children 6–11: EUR 45), plus the visa centre's service fee"
SCH_DOCS = [
    "Russian international passport issued within the last 10 years, valid 3+ months after you leave, with 2 blank pages",
    "Application form, filled in and signed, and a 35×45 mm photo",
    "Copy of the Russian internal passport (photo and registration pages)",
    "Travel medical insurance for the whole Schengen area, covering at least EUR 30,000",
    "Flight and hotel bookings, and a day-by-day route",
    "Bank statement with the bank's stamp (enough money for each day of the trip)",
    "Employer's letter with your position and salary (or student, pension or business papers)",
]
SCH_STEPS = [
    "Apply to the country where you'll spend the most nights (or enter first, if equal)",
    "Book an appointment at that country's visa centre or consulate, 15 days to 6 months before the trip",
    "Hand in the documents, give fingerprints and pay the fee",
    "Wait for the decision: 15 days by the rules, often 30–45 days for Russian applicants now",
    "Collect the passport; at the first border you'll be registered in the EU Entry/Exit System (photo and fingerprints)",
]
SCH_NOTES = ("Since November 2025 Russian citizens applying in Russia usually get single-entry visas for the trip "
             "dates only (multiple-entry visas only for close relatives of EU residents, transport workers and a few others). "
             "Estonia, Latvia, Lithuania, Poland, Finland, Norway and Czechia refuse entry to Russian tourists even with a "
             "Schengen visa from another country — plan a route that avoids their borders.")
NO_TOURIST = ("Doesn't issue tourist visas to Russian citizens: only for visits to close relatives, and some humanitarian "
              "or business trips")
SCH_WHERE = {
    "IT": "Italy's visa centres in Russia (VFS Global since July 2026); long-stay visas at the consulate",
    "FR": "France's visa centres in Russia (VFS Global); from 15 July 2026 you hand in the papers yourself, not through an agency",
    "ES": "Spain's consulates in Moscow and St Petersburg and their visa centre — check the consulate's site for the current one",
    "GR": "Greece's visa centres in Russia (GVC World)",
    "HU": "Hungary's visa centres in Russia (VFS Global)",
    "AT": "Austria's visa centres in Russia (VFS Global)",
    "DE": "Germany's visa centres in Russia (VisaMetric); they ask for insurance from an approved EU insurer and an EU bank statement, which is hard from Russia",
    "PT": "Portugal's consulate in Moscow — processing can take up to 3 months",
    "HR": "Croatia's visa centres in Russia (VFS Global)",
    "SI": "Slovenia's embassy in Moscow — expect calls or an interview",
    "SK": "Slovakia's visa centres in Russia (VFS Global; tourist visas again since 2025)",
    "BG": "Bulgaria's embassy and consulates in Russia",
    "RO": "Romania's embassy in Moscow",
    "MT": "Malta's visa centre in Moscow",
    "SE": "Sweden's embassy in Moscow",
    "LU": "Luxembourg is represented by another Schengen country's consulate in Moscow — check its embassy page",
    "CH": "Switzerland's embassy in Moscow and its visa centre",
    "LI": "Liechtenstein: apply at the Swiss embassy in Moscow",
}
SCH_CLOSED = "EE LV LT PL CZ FI NO BE DK IS NL".split()
SCH_ENTRY_BAN = {"EE", "LV", "LT", "PL", "FI", "NO", "CZ"}


def schengen(code):
    if code in SCH_CLOSED:
        notes = NO_TOURIST + (". It also refuses entry to Russian tourists holding other countries' Schengen visas"
                              if code in SCH_ENTRY_BAN else "")
        auth = permit("Schengen short-stay visa (type C)",
                      "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en",
                      where="Only for family, humanitarian or business visits — at the country's consulate in Russia",
                      fee=SCH_FEE, documents=SCH_DOCS)
        return visa(authorization=auth, notes=notes, **SCH_SOURCE)
    auth = permit("Schengen short-stay visa (type C)",
                  "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en",
                  where=SCH_WHERE[code], fee=SCH_FEE, processing="15 days by the rules; often 30–45 days",
                  documents=SCH_DOCS, steps=SCH_STEPS)
    return visa(max_stay_days=90, stay_rule="Up to 90 days in any 180-day period, within the dates on the visa",
                authorization=auth, notes=SCH_NOTES, **SCH_SOURCE)


SCH_SOURCE = {"source_name": "Regulation (EU) 2018/1806 and the EU Visa Code; EU decision on visas for Russian nationals (Nov 2025); EES live since 10 Apr 2026",
              "source_url": "https://home-affairs.ec.europa.eu/policies/schengen-borders-and-visa/visa-policy_en"}

RULES = {
    # ---------------- CIS, Caucasus and neighbours
    "AM": free(180, "Up to 180 days a year", conditions=[INTERNAL_OK]),
    "AZ": free(90, "Up to 90 days", conditions=[PASSPORT, "Register with the State Migration Service (migration.gov.az) if you stay over 15 days"],
               notes="Land borders stay closed to travellers until at least 2 Jan 2027 (extended every 3 months): arrive by air in Baku, Ganja or Nakhchivan. The Georgia–Azerbaijan passenger train runs again since May 2026."),
    "BY": free(None, "No fixed limit for Russian citizens", conditions=[INTERNAL_OK]),
    "KZ": free(90, "Up to 90 days in any 180-day period", conditions=[INTERNAL_OK]),
    "KG": free(conditions=[INTERNAL_OK]),
    "TJ": free(conditions=[PASSPORT]),
    "UZ": free(conditions=[PASSPORT, "Register within 3 days (hotels do it for you; otherwise at emehmon.uz)"]),
    "MD": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT]),
    "GE": free(365, "Up to 1 year (unilateral for Russian citizens)",
               conditions=[PASSPORT + " (the internal passport isn't accepted)",
                           "Health and accident insurance for the whole stay (since 1 Jan 2026; in English or Georgian, paper or electronic) — you can be refused entry without it"],
               source_name=KD_NAME + "; Government of Georgia Resolution No. 602 (mandatory insurance)",
               source_url="https://geoconsul.gov.ge/"),
    "UA": visa(notes="Visa required unilaterally for Russian citizens; in practice entry is closed to Russian citizens"),
    "TM": visa(authorization=permit("Turkmenistan visa (with a letter of invitation)",
                                    where="A Turkmen travel agency gets the letter of invitation from the State Migration Service; then the visa is issued at the embassy in Moscow or on arrival in Ashgabat",
                                    documents=[PASSPORT_6, "Letter of invitation (LOI) arranged by a Turkmen travel agency", "Application form and photo"],
                                    steps=["Book a tour or guide with a licensed Turkmen agency, which applies for the LOI (allow 2–3 weeks)",
                                           "Get the visa at the embassy, or on arrival at Ashgabat airport with the LOI", "Pay the visa fee"])),
    "MN": free(30, "30 days per visit, no more than 90 days in any 180-day period", conditions=[PASSPORT_6]),
    # ---------------- Asia
    "CN": free(30, "Up to 30 days per visit; visa-free policy for Russians valid until 31 Dec 2027",
               conditions=[PASSPORT_6, "Purpose: business, tourism, visiting relatives/friends, exchange or transit", ONWARD],
               forms=[CN_ARR],
               notes="Longer stays, work or study still need a Chinese visa from the embassy or the Chinese Visa Application Service Centre",
               source_name="Chinese MFA spokesperson, 20 May 2026 (gov.cn); arrival card — National Immigration Administration",
               source_url="https://english.www.gov.cn/news/202605/20/content_WS6a0d70aac6d00ca5f9a0b1fe.html"),
    "HK": free(14, "Up to 14 days", conditions=[PASSPORT_6, ONWARD]),
    "MO": free(30, "Up to 30 days", conditions=[PASSPORT]),
    "TW": visa(forms=[TW_ARR],
               authorization=permit("Taiwan visitor visa",
                                    "https://visawebapp.boca.gov.tw/",
                                    where="Taipei–Moscow Economic and Cultural Coordination Commission (Taiwan's representative office in Moscow)",
                                    documents=[PASSPORT_6, "Online application form (printed) and photo", "Bank statement and employer's letter", "Flight and hotel bookings"],
                                    steps=["Fill in the online application", "Hand it in with the documents at the Taipei office in Moscow", "Pay the fee and collect the visa"])),
    "KR": {"status": "eta", "max_stay_days": 60, "stay_rule": "Visa-free up to 60 days (no more than 90 days in any 180); a K-ETA is needed before the trip",
           "conditions": [PASSPORT, ONWARD, "With a K-ETA you don't fill in the e-Arrival card"],
           "authorization": permit("K-ETA (Korea Electronic Travel Authorization)", "https://www.k-eta.go.kr/", fee="KRW 10,000",
                                   processing="Usually within 72 hours — apply at least 72 hours before boarding",
                                   documents=[PASSPORT, "A photo and an email address", "Where you'll stay in Korea"],
                                   steps=["Apply on k-eta.go.kr or the official K-ETA app", "Pay by card", "Check the result before you fly: valid 3 years or until the passport expires"])},
    "KP": visa(notes="Only on organised tours arranged with a North Korean state tour operator"),
    "JP": visa(conditions=[PASSPORT],
               forms=[VJW],
               authorization=permit(
                   "Japan short-term visa (tourism, single or multiple entry)",
                   "https://www.vfsglobal.com/one-pager/japan/russia/english/",
                   where="Japan Visa Application Centres in Russia (VFS Global; the Irkutsk and Khabarovsk centres take only Russian citizens), or through an accredited travel agency",
                   fee="No visa fee for Russian citizens — only the visa centre's service fee (in roubles)",
                   processing="Apply 2 weeks to 3 months before the trip",
                   documents=[
                       PASSPORT,
                       "Visa application form, 2 copies, in English or Japanese, signed and dated",
                       "2 photos, 35×45 mm",
                       "Copy of the Russian internal passport (photo page and every page with a registration stamp)",
                       "Original certificate from your employer, signed and stamped, no older than 1 month",
                       "Original bank certificate of your account balance from a Russian bank branch (since Aug 2026)",
                       "Flight booking and a day-by-day schedule of stay (dates, flight numbers, hotels, plans)",
                       "For a multiple-entry visa: a letter in English or Japanese explaining why you need several visits, the request form, and a previous Japan visit in your passport",
                   ],
                   steps=[
                       "Book flights and hotels (reservations are enough) and write the schedule of stay",
                       "Fill in and sign the application form",
                       "Hand everything in at a Japan Visa Application Centre (or through an accredited agency) and pay the service fee",
                       "Collect your passport with the visa",
                       "Before the flight, register on Visit Japan Web to get the immigration and customs QR code",
                   ]),
               notes="Japan has no visa on arrival. Multiple-entry visas are for people who have visited Japan before; Japan made its document checks for Russian applicants stricter in August 2026.",
               source_name="Embassy of Japan in Russia / Japan Visa Application Centre (VFS Global); MOFA of Japan",
               source_url="https://www.vfsglobal.com/one-pager/japan/russia/english/"),
    "VN": free(45, "Up to 45 days from date of entry", conditions=[PASSPORT_6],
               authorization=permit("Vietnam e-Visa (for stays over 45 days)", "https://evisa.xuatnhapcanh.gov.vn/",
                                    fee="USD 25 single / USD 50 multiple entry", processing="About 3 working days",
                                    documents=EVISA_DOCS, steps=EVISA_STEPS),
               notes="Visa-free for up to 45 days. For a longer trip (up to 90 days) apply for the e-Visa before you go.",
               source_name="Government of Viet Nam news portal (baochinhphu.vn) — Resolutions 44/NQ-CP and 229/NQ-CP",
               source_url="https://en.baochinhphu.vn/viet-nam-waives-visas-for-citizens-of-24-countries-from-mid-august-111250815144715035.htm"),
    "TH": free(30, "Up to 30 days (bilateral agreement)", conditions=[PASSPORT_6, ONWARD], forms=[TDAC],
               notes="For longer stays apply for a Thai e-Visa at thaievisa.go.th before the trip",
               source_name="Tourism Authority of Thailand / Royal Thai Government Gazette (31 Aug 2026)",
               source_url="https://image.mfa.go.th/mfa/0/zE6021nSnu/%E0%B8%9A%E0%B8%A3%E0%B8%B4%E0%B8%81%E0%B8%B2%E0%B8%A3%E0%B8%9B%E0%B8%A3%E0%B8%B0%E0%B8%8A%E0%B8%B2%E0%B8%8A%E0%B8%99/Bilat_Ordinary.pdf"),
    "MY": free(30, "Up to 30 days (unilateral for Russian citizens)", conditions=[PASSPORT_6, ONWARD], forms=[MDAC]),
    "SG": visa(forms=[SGAC],
               authorization=permit("Singapore entry visa",
                                    "https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements",
                                    where="Through an authorised visa agent, or a Singapore company or resident who applies for you on ICA's e-Visa system",
                                    processing="Usually about 3 working days",
                                    documents=[PASSPORT_6, "Form 14A, filled in and signed", "A recent passport photo", "Flight and hotel bookings"],
                                    steps=["Contact an authorised visa agent (list on ICA's site) or your local contact", "They submit the application online", "Print the e-Visa and show it with your passport"]),
               source_name="ICA Singapore — visa requirements; SG Arrival Card",
               source_url="https://www.ica.gov.sg/enter-transit-depart/entering-singapore/visa_requirements"),
    "BN": free(14, "Up to 14 days", conditions=[PASSPORT_6, ONWARD]),
    "PH": free(30, "Up to 30 days (unilateral for Russian citizens)", conditions=[PASSPORT_6, ONWARD], forms=[ETRAVEL]),
    "ID": unconfirmed("visa_on_arrival", 30,
                      "The Russian MFA lists 30 days visa-free (unilateral), but Indonesian sources still list Russians for the visa on arrival / e-VOA (30 days, extendable once for 30 more). Check with the embassy before you travel.",
                      conditions=[PASSPORT_6, ONWARD], forms=[ALLID, BALI],
                      authorization=permit(ID_EVOA, "https://evisa.imigrasi.go.id/", fee="IDR 500,000",
                                           documents=EVISA_DOCS, steps=EVISA_STEPS + ["Or buy the visa on arrival at the airport counter"])),
    "TL": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Timor-Leste issues visas on arrival at Dili airport",
                      conditions=VOA_DOCS),
    "LA": free(30, "Up to 30 days", conditions=[PASSPORT_6], forms=[LA_ARR]),
    "KH": unconfirmed("visa_on_arrival", 30, "The Russian MFA lists a visa as required; Cambodia issues e-visas and visas on arrival",
                      conditions=[PASSPORT_6, ONWARD], forms=[KH_ARR],
                      authorization=permit("Cambodia e-Visa (tourist, 30 days)", "https://www.evisa.gov.kh/",
                                           processing="About 3 working days", documents=EVISA_DOCS,
                                           steps=EVISA_STEPS + ["Or get the visa on arrival at the main airports (cash, a photo)"])),
    "MM": free(30, "30 days per visit, no more than 90 days per calendar year (agreement in force since 27 Jan 2026)", conditions=[PASSPORT_6]),
    "IN": {"status": "evisa", "conditions": [PASSPORT_6, ONWARD], "forms": [INDIA_ARR],
           "authorization": permit("Indian e-Visa (e-Tourist)", "https://indianvisaonline.gov.in/evisa/",
                                   where="Online on the official Indian visa portal (or a regular visa at the visa centre in Russia)",
                                   fee="Depends on the visa's length; shown when you apply",
                                   processing="Apply at least 4 days before arrival",
                                   documents=[PASSPORT_6 + ", with 2 blank pages", "Scan of the passport photo page", "A recent photo with a white background"],
                                   steps=EVISA_STEPS + ["Enter at one of the e-Visa airports or seaports listed on the portal"]),
           "source_name": "Government of India — e-Visa eligible countries; e-Arrival card",
           "source_url": "https://indianvisaonline.gov.in/evisa/tvoa.html"},
    "LK": {"status": "eta", "max_stay_days": 30, "stay_rule": "30 days, double entry; the tourist ETA is free for Russian citizens since 25 May 2026",
           "conditions": [PASSPORT_6, ONWARD],
           "authorization": permit("Sri Lanka ETA", "https://eta.gov.lk/", fee="Free (tourist ETA)",
                                   documents=[PASSPORT_6, "Return ticket", "Address in Sri Lanka"],
                                   steps=["Apply on eta.gov.lk only", "Print or save the approval and show it at check-in"]),
           "source_name": "Department of Immigration and Emigration, Sri Lanka — free tourist visas for 40 countries (25 May 2026)",
           "source_url": "https://www.immigration.gov.lk/content/files/visa/Free%20Tourist%20Visas%20for%20Nationals%20of%2040%20Selected%20Countries.pdf"},
    "MV": free(90, "Up to 90 days", conditions=[PASSPORT_6, ONWARD, "A confirmed booking at a registered hotel or guesthouse"], forms=[IMUGA]),
    "NP": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Nepal issues tourist visas on arrival (15, 30 or 90 days)",
                      conditions=VOA_DOCS, forms=[NP_ARR]),
    "BD": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; get a visa at the embassy in Moscow to be safe",
                      conditions=VOA_DOCS),
    "BT": visa(authorization=permit("Bhutan visa (with the Sustainable Development Fee)", "https://visit.doi.gov.bt/",
                                    where="Online on Bhutan's official visa portal, or through a licensed Bhutanese tour operator",
                                    fee="USD 40 visa fee plus the Sustainable Development Fee of USD 100 per night",
                                    documents=[PASSPORT_6, "A photo", "Travel insurance", "Flights and hotel bookings"],
                                    steps=["Apply online and pay the SDF for every night", "Print the visa approval and show it at Paro airport or the land border"])),
    "PK": unconfirmed("evisa", notes="The Russian MFA lists a visa as required; Pakistan issues e-visas",
                      authorization=permit("Pakistan e-Visa", "https://visa.nadra.gov.pk/", documents=EVISA_DOCS, steps=EVISA_STEPS)),
    "AF": visa(notes="Most countries, including Russia, advise against travel"),
    # ---------------- Middle East
    "AE": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "QA": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "OM": free(30, "30 days per visit, no more than 90 days per calendar year", conditions=[PASSPORT_6, ONWARD]),
    "SA": free(90, "Up to 90 days per calendar year (agreement in force since 11 May 2026)", conditions=[PASSPORT_6, ONWARD],
               notes="Does not cover Hajj, or Umrah during the Hajj season"),
    "BH": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Bahrain issues e-visas",
                      authorization=permit("Bahrain eVisa", "https://www.evisa.gov.bh/", documents=EVISA_DOCS, steps=EVISA_STEPS)),
    "KW": visa(authorization=permit("Kuwait visa", "https://kuwaitvisa.moi.gov.kw/",
                                    where="Kuwait's e-visa portal if your nationality is offered there; otherwise the embassy in Moscow",
                                    documents=[PASSPORT_6, "A photo", "Return ticket and hotel booking"], steps=EMBASSY_STEPS)),
    "JO": free(30, "30 days per visit, no more than 90 days per calendar year", conditions=[PASSPORT_6, ONWARD],
               notes="The optional Jordan Pass (jordanpass.jo) bundles entry to Petra and other sites"),
    "IL": {"status": "eta", "max_stay_days": 90, "stay_rule": "Visa-free up to 90 days in any 180-day period; ETA-IL needed before the flight",
           "conditions": [PASSPORT_6, ONWARD],
           "authorization": permit("ETA-IL", "https://israel-entry.piba.gov.il/", fee="ILS 25",
                                   processing="Usually within 72 hours", documents=[PASSPORT_6, "A photo", "Email address and trip details"],
                                   steps=["Apply on the official ETA-IL site at least 72 hours before the flight", "Pay by card", "Keep the approval: valid 2 years for several trips"]),
           "source_name": "Embassy of Israel in Russia — ETA-IL; Russian MFA list (13 Nov 2026)",
           "source_url": "https://new.embassies.gov.il/russia/en/node/7409"},
    "PS": unconfirmed("visa_free", 90, "Entry only through Israel or Jordan via Israeli checkpoints, so Israel's rules (and ETA-IL) apply"),
    "LB": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required", conditions=VOA_DOCS),
    "IR": unconfirmed("visa_on_arrival",
                      notes="The Russian MFA lists a visa as required, except organised tour groups (visa-free up to 15 days, no more than 90 days in 180)",
                      conditions=[PASSPORT_6, "Travel medical insurance valid in Iran (sold at the airport)", ONWARD],
                      authorization=permit("Iran e-Visa", "https://evisatraveller.mfa.ir/",
                                           documents=EVISA_DOCS, steps=EVISA_STEPS + ["Collect the visa at the airport or the embassy you chose"])),
    "IQ": unconfirmed("evisa", notes="The Russian MFA lists a visa as required",
                      authorization=permit("Iraq e-Visa", "https://evisa.iq/", documents=EVISA_DOCS, steps=EVISA_STEPS)),
    "SY": unconfirmed("evisa", notes="The Russian MFA lists a visa as required"),
    "YE": visa(notes="Most countries, including Russia, advise against travel"),
    "TR": free(60, "Up to 60 days per visit, no more than 90 days in any 180-day period", conditions=[PASSPORT, ONWARD]),
    # ---------------- Europe outside Schengen
    "GB": visa(authorization=permit(
                   "UK Standard Visitor visa", "https://www.gov.uk/standard-visitor",
                   where="Apply online on GOV.UK, then give fingerprints and a photo at a TLScontact UK visa centre in Russia (the only official partner)",
                   fee="Shown on GOV.UK when you apply", processing="About 3 weeks after the appointment",
                   documents=[PASSPORT, "Online application form and the fee", "Bank statements for the last 6 months",
                              "Employer's letter with your position, salary and approved leave", "Where you'll stay and your travel plans",
                              "Documents in Russian translated into English"],
                   steps=["Apply and pay online on GOV.UK (up to 3 months before the trip)", "Book a free appointment with TLScontact — only on its own site",
                          "Give biometrics and hand in the documents", "Collect the passport with the visa"]),
               notes="Appointments in Russia are scarce: book early",
               source_name="GOV.UK — Standard Visitor visa; TLScontact (UKVI partner in Russia)",
               source_url="https://www.gov.uk/standard-visitor"),
    "IE": visa(authorization=permit("Irish short-stay visa (C)", "https://www.irishimmigration.ie/coming-to-visit-ireland/",
                                    where="Apply online (AVATS), then send the documents to the Irish visa office named in the application",
                                    documents=[PASSPORT, "Signed summary of the online application", "Bank statements for 6 months", "Employer's letter", "Flight and hotel bookings", "2 photos"],
                                    steps=["Fill in the online application", "Print, sign and send it with the documents", "Wait for the decision (about 8 weeks)"]),
               notes="A UK visa doesn't let you into Ireland, and an Irish visa doesn't let you into the UK"),
    "RS": free(30, "Up to 30 days", conditions=[PASSPORT, "Register with the police within 24 hours (hotels do it for you)"]),
    "BA": free(30, "Up to 30 days in any 60-day period", conditions=[PASSPORT]),
    "ME": visa(notes="Visa required from 1 Nov 2026 (Montenegro aligned its visa policy with the EU)",
               exceptions=["Holders of a valid EU/Schengen, US, UK, Canadian, Japanese, Australian or New Zealand visa or residence permit may be exempt — confirm with the embassy"],
               authorization=permit("Montenegro visa", where="Embassy of Montenegro in Moscow", documents=[PASSPORT, "Application form and photo", "Hotel booking or invitation", "Return ticket", "Travel medical insurance", "Bank statement"], steps=EMBASSY_STEPS)),
    "AL": {"status": "evisa", "notes": "Albania requires a visa from Russian citizens (unilateral)",
           "exceptions": ["Holders of a valid multiple-entry Schengen, US or UK visa used at least once can enter without an Albanian visa — confirm with the embassy"],
           "authorization": permit("Albania e-Visa", "https://e-albania.al/",
                                   documents=[PASSPORT, "A photo", "Bank statement", "Hotel booking or invitation", "Return ticket", "Travel medical insurance"],
                                   steps=["Create an account on e-albania.al and fill in the visa application", "Upload the documents and pay", "Print the e-visa"])},
    "MK": visa(exceptions=["Holders of a valid multiple-entry Schengen, US or UK visa may enter without a Macedonian visa — confirm with the embassy"],
               authorization=permit("North Macedonia visa", where="Embassy of North Macedonia in Moscow", documents=[PASSPORT, "Application form and photo", "Hotel booking", "Return ticket", "Travel medical insurance"], steps=EMBASSY_STEPS)),
    "XK": None,
    "AD": free(90, "Up to 90 days in any 365-day period", conditions=[SCHENGEN_ONLY]),
    "MC": visa(notes="Entry with a Schengen visa (apply to France)"),
    "SM": visa(notes="Entry with a Schengen visa (apply to Italy)"),
    "VA": visa(notes="Entry with a Schengen visa (apply to Italy)"),
    "CY": visa(exceptions=["Holders of a valid double- or multiple-entry Schengen visa (or a Bulgarian or Romanian one) can enter without a Cypriot visa"],
               authorization=permit("Cyprus visa", where="Consulate of Cyprus in Russia",
                                    documents=[PASSPORT, "Application form and photo", "Hotel booking", "Return ticket", "Travel medical insurance", "Bank statement and employer's letter"],
                                    steps=EMBASSY_STEPS),
               notes="Cyprus has not issued its quick online pro-visa to Russian citizens since 2022"),
    # ---------------- Africa
    "EG": unconfirmed("visa_on_arrival", 30, "The Russian MFA lists a visa as required; Egypt issues visas on arrival and e-visas",
                      conditions=[PASSPORT_6, ONWARD],
                      exceptions=["Sinai stamp: arriving at Sharm el-Sheikh, St Catherine or Taba and staying only in the South Sinai resorts — free, up to 15 days (the Russian MFA says 14)"],
                      authorization=permit("Egypt e-Visa or visa on arrival", "https://www.visa2egypt.gov.eg/",
                                           fee="USD 30 (single entry); e-Visa multiple entry USD 65",
                                           processing="e-Visa: apply at least 7 days before the trip",
                                           documents=[PASSPORT_6, "For the e-Visa: passport scan and photo"],
                                           steps=["Either apply for the e-Visa on visa2egypt.gov.eg", "Or buy the visa at the bank counter in the airport before passport control (US dollars)"])),
    "MA": free(90, "Up to 90 days (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "TN": free(90, "Up to 90 days (unilateral)", conditions=[PASSPORT, ONWARD]),
    "DZ": visa(authorization=permit("Algeria visa", where="Embassy of Algeria in Moscow (or through a travel agency with a tour)",
                                    documents=[PASSPORT_6, "2 application forms and 2 photos", "Hotel booking or invitation", "Return ticket", "Travel medical insurance", "Employer's letter and bank statement"],
                                    steps=EMBASSY_STEPS)),
    "LY": unconfirmed("evisa", notes="The Russian MFA lists a visa as required; most countries advise against travel"),
    "ZA": free(90, "Up to 90 days", conditions=[PASSPORT + ", with 2 blank pages", ONWARD]),
    "NA": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6 + ", with 2 blank pages", ONWARD]),
    "BW": free(30, "Up to 30 days per visit, no more than 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "MU": free(60, "Up to 60 days per visit, no more than 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD], forms=[MU_FORM]),
    "SC": free(30, "Up to 30 days", conditions=[PASSPORT, ONWARD, "Hotel booking and enough money for the stay"], forms=[SC_TA]),
    "CV": free(60, "Up to 60 days", conditions=[PASSPORT_6, ONWARD], forms=[CV_EASE]),
    "ST": free(15, "Up to 15 days (unilateral)", conditions=[PASSPORT_6]),
    "AO": free(30, "Tourism only: up to 30 days per visit, no more than 90 days a year", conditions=[PASSPORT_6, ONWARD, "Yellow fever vaccination certificate"]),
    "KE": unconfirmed("eta", notes="The Russian MFA lists a visa as required; Kenya uses an online eTA for visitors",
                      conditions=[PASSPORT_6, ONWARD],
                      authorization=permit("Kenya eTA", "https://www.etakenya.go.ke/", processing="Apply at least 3 working days before the trip",
                                           documents=EVISA_DOCS, steps=EVISA_STEPS)),
    "TZ": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required; Tanzania issues e-visas and visas on arrival",
                      conditions=[PASSPORT_6, ONWARD, "Zanzibar only: mandatory inbound travel insurance (visitzanzibar.go.tz)"],
                      authorization=permit("Tanzania e-Visa", "https://visa.immigration.go.tz/",
                                           documents=EVISA_DOCS, steps=EVISA_STEPS + ["Or buy the visa on arrival (US dollars)"])),
    "MZ": unconfirmed("visa_free", 30, "Sources disagree: the Russian MFA lists a visa as required"),
    "SZ": unconfirmed("visa_free", 30, "Sources disagree: the Russian MFA lists a visa as required"),
    "MW": unconfirmed("visa_free", 90, "Sources disagree: the Russian MFA lists a visa as required"),
    "TD": unconfirmed("evisa", notes="The Russian MFA lists a visa as required for ordinary passports"),
    "GH": visa(conditions=["Yellow fever vaccination certificate"],
               authorization=permit("Ghana visa", where="Embassy of Ghana in Moscow",
                                    documents=[PASSPORT_6, "Application form and photos", "Hotel booking or invitation", "Return ticket", "Yellow fever certificate"],
                                    steps=EMBASSY_STEPS)),
    "GM": visa(), "ER": visa(), "LS": visa(), "ML": visa(), "NE": visa(), "CF": visa(),
    "CG": visa(), "SD": visa(), "KI": visa(),
    # ---------------- Americas
    "MX": {"status": "eta", "max_stay_days": 180, "stay_rule": "Up to 180 days with the SAE electronic authorisation",
           "conditions": [PASSPORT_6, "Air travel only, on an airline that takes part in the SAE programme", ONWARD],
           "authorization": permit("Mexico SAE (electronic authorisation)", "https://embamex.sre.gob.mx/irlanda/index.php/destacados/2-uncategorised/261-sae", fee="Free",
                                   processing="Issued online straight away; valid 30 days for one entry",
                                   documents=[PASSPORT_6, "Flight details"],
                                   steps=["Apply on the official SAE page of Mexico's National Migration Institute (linked from the embassy page)", "Print the SAE and show it at check-in and at the border"]),
           "source_name": "Embassy of Mexico (SRE) — Electronic Travel Authorisation (SAE); Russian MFA list (13 Nov 2026)",
           "source_url": "https://embamex.sre.gob.mx/irlanda/index.php/destacados/2-uncategorised/261-sae"},
    "CU": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT, "Travel medical insurance valid in Cuba", ONWARD], forms=[CU_FORM]),
    "DO": free(60, "Up to 60 days in any 180-day period", conditions=[PASSPORT_6, ONWARD], forms=[DO_ETICKET]),
    "CO": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD], forms=[CO_MIG]),
    "CR": free(30, "In practice up to 30 days (extendable to 90 by immigration)", conditions=[PASSPORT, ONWARD]),
    "AR": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT, ONWARD]),
    "BR": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "CL": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT, ONWARD]),
    "PE": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "EC": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "BO": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "UY": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT, ONWARD]),
    "PY": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "VE": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "GY": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "SR": free(90, "Up to 90 days", conditions=[PASSPORT_6, ONWARD]),
    "GT": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "HN": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "SV": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "NI": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "PA": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD, "Proof of at least USD 500"]),
    "BZ": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "JM": free(90, "Up to 90 days a year", conditions=[PASSPORT_6, ONWARD]),
    "BS": free(90, "Up to 90 days (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "BB": free(None, "Stay set by immigration on arrival (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "TT": free(90, "Up to 90 days (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "AG": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "DM": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "GD": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "VC": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "KN": free(90, "Up to 90 days in any 180-day period", conditions=[PASSPORT_6, ONWARD]),
    "LC": free(None, "Stay set by immigration on arrival (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "HT": None,
    "CA": visa(authorization=permit(
                   "Canada visitor visa (TRV)", "https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada.html",
                   where="Apply online in an IRCC account. Fingerprints can still be given at the visa centres in Russia, but since 28 Jan 2026 passports are handed in and collected only abroad (for example in Armenia, Georgia or Kazakhstan)",
                   fee="CAD 100 plus CAD 85 for biometrics",
                   documents=[PASSPORT, "Online application forms", "Bank statements and proof of income", "Employer's letter", "Travel plans and bookings", "A digital photo"],
                   steps=["Create an IRCC account and apply online", "Pay the visa and biometrics fees", "Give fingerprints at a visa application centre within 30 days of the letter",
                          "When asked, hand in the passport at a visa centre outside Russia and collect it there"]),
               notes="Canada closed its visa and immigration services in Moscow on 28 Jan 2026; the visa centres in Russia no longer take passports",
               source_name="Government of Canada — Visit Canada; VFS Global Canada visa centres in Russia (Jan 2026)",
               source_url="https://visa.vfsglobal.com/rus/en/can"),
    "US": visa(authorization=permit(
                   "US visitor visa (B-1/B-2)", "https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html",
                   where="Interview at the US Embassy in Warsaw or Astana (the posts designated for residents of Russia), or where you legally live",
                   fee="USD 185 application fee (MRV), paid before the interview",
                   documents=[PASSPORT_6, "DS-160 confirmation page", "Fee receipt and interview appointment letter", "A 5×5 cm photo (if the upload failed)",
                              "Proof of ties to home: employer's letter, bank statements, property, family"],
                   steps=["Fill in the DS-160 form online", "Pay the fee and book the interview at Warsaw or Astana on the official visa appointment site",
                          "Go to the interview with your documents and give fingerprints", "Wait for the passport with the visa (some cases need extra checks)"]),
               notes="The US Embassy in Moscow doesn't issue visitor visas. Poland lets Russian citizens in only on a few grounds, so Astana is usually the practical choice.",
               source_name="US Department of State — Visitor visa; nonimmigrant visa processing for residents of Russia",
               source_url="https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html"),
    # ---------------- Oceania
    "AU": {"status": "evisa",
           "authorization": permit("Australian Visitor visa (subclass 600)", "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600",
                                   where="Online in ImmiAccount; you may be asked to give biometrics at an Australian visa application centre",
                                   fee="Shown in ImmiAccount when you apply",
                                   documents=[PASSPORT, "Bank statements and proof of income", "Employer's letter or other ties to home", "Travel plans", "Health insurance (recommended)"],
                                   steps=["Create an ImmiAccount and fill in the application", "Upload the documents and pay", "Give biometrics or have a health check if asked", "The visa is linked to your passport — no label"])},
    "NZ": visa(authorization=permit("New Zealand Visitor Visa", "https://www.immigration.govt.nz/",
                                    where="Online with Immigration New Zealand",
                                    documents=[PASSPORT, "A photo", "Bank statements", "Return ticket", "Travel plans"],
                                    steps=["Apply online and pay", "Answer any questions from Immigration NZ", "The eVisa is linked to your passport"]),
               notes="The NZeTA is not available to Russian citizens: you need a visitor visa"),
    "FJ": free(90, "Up to 90 days", conditions=[PASSPORT_6, ONWARD]),
    "VU": free(90, "Up to 90 days", conditions=[PASSPORT_6, ONWARD]),
    "WS": free(60, "Up to 60 days", conditions=[PASSPORT_6, ONWARD]),
    "PW": free(30, "Up to 30 days", conditions=[PASSPORT_6, ONWARD]),
    "NR": free(14, "Up to 14 days", conditions=[PASSPORT_6, ONWARD]),
    "TO": free(30, "Up to 30 days (unilateral)", conditions=[PASSPORT_6, ONWARD]),
    "FM": free(30, "Up to 30 days (unilateral)", conditions=[PASSPORT, ONWARD]),
    "MH": free(30, "Up to 30 days (unilateral)", conditions=[PASSPORT, ONWARD]),
    "SB": visa(), "PG": unconfirmed("evisa", notes="The Russian MFA lists a visa as required",
                                     authorization=permit("Papua New Guinea e-Visa", "https://evisa.ica.gov.pg/", documents=EVISA_DOCS, steps=EVISA_STEPS)),
    "TV": unconfirmed("visa_on_arrival", notes="The Russian MFA lists a visa as required", conditions=VOA_DOCS),
}

for code in list(SCH_WHERE) + SCH_CLOSED:
    RULES[code] = schengen(code)

# The Russian MFA lists a visa as required for these; the dataset says how it is issued
# (e-visa / on arrival / eTA) but no official source for that was checked. Where the
# destination has a well-known official portal, it is given (still unconfirmed).
PORTALS = {
    "ET": ("Ethiopia e-Visa", "https://www.evisa.gov.et/"),
    "RW": ("Rwanda visa (Irembo)", "https://irembo.gov.rw/"),
    "UG": ("Uganda e-Visa", "https://visas.immigration.go.ug/"),
    "ZM": ("Zambia e-Visa", "https://evisa.zambiaimmigration.gov.zm/"),
    "ZW": ("Zimbabwe e-Visa", "https://www.evisa.gov.zw/"),
    "MG": ("Madagascar e-Visa", "https://evisamada.gov.mg/"),
    "DJ": ("Djibouti e-Visa", "https://www.evisa.gouv.dj/"),
    "BJ": ("Benin e-Visa", "https://evisa.bj/"),
    "BF": ("Burkina Faso e-Visa", "https://www.visaburkina.bf/"),
    "CM": ("Cameroon e-Visa", "https://www.evisacam.cm/"),
    "GA": ("Gabon e-Visa", "https://evisa.dgdi.ga/"),
    "TG": ("Togo e-Visa", "https://voyage.gouv.tg/"),
    "CI": ("Côte d'Ivoire e-Visa", "https://www.snedai.com/e-visa/"),
    "NG": ("Nigeria e-Visa", "https://evisa.immigration.gov.ng/"),
}
YELLOW_FEVER = {"BJ", "BF", "CM", "CD", "GQ", "GA", "GN", "LR", "SS", "TG", "UG", "BI", "GW", "SL", "CI", "NG", "RW"}
for code in "BJ BF CM CD GQ GA GN LR MR NG SO SS TG UG BI KM DJ ET GW MG RW SN SL ZM ZW CI".split():
    extra = {}
    if code in PORTALS:
        name, url = PORTALS[code]
        extra["authorization"] = permit(name, url, documents=EVISA_DOCS, steps=EVISA_STEPS)
    conditions = [PASSPORT_6, ONWARD] + (["Yellow fever vaccination certificate"] if code in YELLOW_FEVER else [])
    RULES.setdefault(code, unconfirmed(None, notes="The Russian MFA lists a visa as required", conditions=conditions, **extra))

out = {}
for dest, rule in RULES.items():
    if rule is None:
        continue
    out[dest] = {"verified": 1, "source_name": KD_NAME, "source_url": KD_URL, **rule}
json.dump({"passport": "RU", "last_checked": CHECKED, "next_check_due": DUE, "rules": out},
          open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(f"{len(out)} rules, {sum(r['verified'] for r in out.values())} verified, "
      f"{sum(bool(r.get('authorization', {}).get('steps')) for r in out.values() if r.get('authorization'))} with how-to-apply steps, "
      f"{sum(len(r.get('forms', [])) for r in out.values())} forms -> {OUT}")
