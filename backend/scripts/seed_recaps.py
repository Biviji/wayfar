"""Five demo travellers, each with a finished trip that has a plan, a journal and photos, published
as its recap; they follow each other, like and comment on each other's trips.

    py -m uv run python -m scripts.seed_recaps                    # add or refresh them
    py -m uv run python -m scripts.seed_recaps --follow USERNAME  # they also follow you

Every account uses the password ``Travel2026!`` and the @example.com address printed at the end.
Running it again deletes these five accounts first (only those emails, with their files).

Trips are made through the API, so everything is checked like a real traveller's: photos are
decoded, stripped of metadata and stored encrypted. The photos are free Pixabay photos
(https://pixabay.com/service/license-summary/), picked by eye for each place; they're downloaded
once by id into backend/uploads/.seed-cache (needs PIXABAY_API_KEY in backend/.env).
"""

from __future__ import annotations

import argparse
import os
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from pathlib import Path
from typing import Any

import httpx
from fastapi.testclient import TestClient
from sqlalchemy import delete, select

from app.core.config import get_settings
from app.core.db import SessionLocal, utcnow
from app.core.security import hash_password
from app.core.storage import get_storage, user_folder
from app.main import create_app
from app.modules.auth.models import User
from app.modules.people.models import PublicProfile
from app.modules.profile.models import TravelProfile
from app.modules.recap.models import TripComment, TripLike
from app.modules.trips.models import Trip

PASSWORD = "Travel2026!"  # noqa: S105 - shared password of the local demo accounts only
CACHE = get_settings().upload_dir / ".seed-cache"


@dataclass
class Stop:
    title: str
    place: str
    lat: float
    lng: float
    time: str | None = None
    category: str = "sightseeing"


@dataclass
class Day:
    n: int  # day of the trip, from 1
    title: str
    note: str
    stops: list[Stop]
    photos: list[int]  # Pixabay ids
    places: list[str] = field(default_factory=list)  # journal tags (defaults to the stops)


@dataclass
class Traveller:
    name: str
    username: str
    passport: list[str]
    location: str
    bio: str
    home_airport: str
    currency: str
    title: str
    destination: str
    started: int  # days ago
    length: int
    days: list[Day]

    @property
    def email(self) -> str:
        return f"{self.username}@example.com"


TRAVELLERS = [
    Traveller(
        name="Sofia Marín",
        username="sofia.marin",
        passport=["ES"],
        location="Madrid, Spain",
        bio="Trains over planes. Always the window seat, always a pastry.",
        home_airport="MAD",
        currency="EUR",
        title="Lisbon & Porto by train",
        destination="PT",
        started=75,
        length=6,
        days=[
            Day(
                1,
                "Alfama and tram 28",
                "Dropped the bags and got lost in Alfama straight away – the best way to see it. "
                "Tram 28 is packed by ten, so ride it early or walk the same route downhill.",
                [
                    Stop("Alfama", "Alfama, Lisbon", 38.7114, -9.1304, "10:00"),
                    Stop("Tram 28", "Praça Martim Moniz, Lisbon", 38.7158, -9.1356, "12:30"),
                    Stop("Miradouro de Santa Luzia", "Alfama, Lisbon", 38.7118, -9.1301, "18:30"),
                ],
                [4820579, 2203329, 2898787],
            ),
            Day(
                2,
                "Belém",
                "Pastéis de Belém before the queue gets long (go at opening), then the monastery "
                "cloister and the tower. Buy the combined ticket online.",
                [
                    Stop("Jerónimos Monastery", "Belém, Lisbon", 38.6979, -9.2068, "10:00"),
                    Stop("Belém Tower", "Belém, Lisbon", 38.6916, -9.2160, "13:00"),
                ],
                [2614627, 211219, 1079586],
            ),
            Day(
                3,
                "Sintra",
                "Train from Rossio, 40 minutes. Pena Palace is pure fairy tale – take the bus up, "
                "walk down through the park. The fog lifted right at noon.",
                [Stop("Pena Palace", "Sintra", 38.7876, -9.3906, "11:00")],
                [3892229, 393865, 4231443],
            ),
            Day(
                5,
                "Porto riverside",
                "Train up the coast to Porto. Dinner on the Ribeira with the rabelo boats "
                "in front: "
                "touristy, still worth it once.",
                [
                    Stop("Ribeira", "Ribeira, Porto", 41.1406, -8.6131, "17:00"),
                    Stop("Livraria Lello", "Rua das Carmelitas, Porto", 41.1469, -8.6150, "11:00"),
                ],
                [2048724, 4488495, 2211719],
            ),
            Day(
                6,
                "Dom Luís I Bridge",
                "Walked the top deck of the bridge at sunset to the port cellars in Gaia. "
                "The best view of the whole trip.",
                [Stop("Dom Luís I Bridge", "Porto", 41.1399, -8.6094, "19:00")],
                [4441037, 3956709],
            ),
        ],
    ),
    Traveller(
        name="Kenji Mori",
        username="kenji.mori",
        passport=["JP"],
        location="Osaka, Japan",
        bio="Waterfalls, onsen and long drives with a good playlist.",
        home_airport="KIX",
        currency="JPY",
        title="Iceland ring road",
        destination="IS",
        started=52,
        length=8,
        days=[
            Day(
                1,
                "Reykjavik",
                "Picked up the car and went up Hallgrímskirkja tower for the colourful roofs. "
                "Hot dog at Bæjarins Beztu, with everything.",
                [Stop("Hallgrímskirkja", "Reykjavík", 64.1417, -21.9266, "15:00")],
                [3829041, 1098216],
            ),
            Day(
                2,
                "Waterfall day",
                "Seljalandsfoss – you can walk behind it, bring a rain jacket. Skógafoss an hour "
                "later, with a rainbow in the spray the whole afternoon.",
                [
                    Stop("Seljalandsfoss", "South Iceland", 63.6156, -19.9885, "10:00"),
                    Stop("Skógafoss", "South Iceland", 63.5321, -19.5114, "14:00"),
                ],
                [3241402, 2608985, 3021652],
            ),
            Day(
                3,
                "Black sand at Reynisfjara",
                "Beautiful and genuinely dangerous: the sneaker waves are real. Stay far from the "
                "water line.",
                [Stop("Reynisfjara", "Vík", 63.4044, -19.0450, "11:00")],
                [6203278, 4329904],
            ),
            Day(
                4,
                "Glacier lagoon",
                "Jökulsárlón at 7 am with nobody around, seals between the icebergs. Then Diamond "
                "Beach across the road, ice glittering on black sand.",
                [
                    Stop("Jökulsárlón", "Vatnajökull", 64.0784, -16.2306, "07:00"),
                    Stop("Diamond Beach", "Breiðamerkursandur", 64.0441, -16.1777, "09:00"),
                ],
                [1214063, 6627210, 7566872],
            ),
            Day(
                6,
                "Mývatn",
                "Steaming ground at Hverir smells like eggs and looks like Mars. Finished the day "
                "in the nature baths – cheaper and calmer than the Blue Lagoon.",
                [Stop("Mývatn", "North Iceland", 65.6039, -16.9961, "13:00")],
                [270406, 2219580, 7148369],
                places=["Mývatn", "Hverir", "Mývatn Nature Baths"],
            ),
        ],
    ),
    Traveller(
        name="Amara Okoye",
        username="amara.okoye",
        passport=["NG"],
        location="Lagos, Nigeria",
        bio="Markets, spices and the stories behind them.",
        home_airport="LOS",
        currency="NGN",
        title="Marrakech to the Sahara",
        destination="MA",
        started=40,
        length=7,
        days=[
            Day(
                1,
                "Jemaa el-Fnaa",
                "The square wakes up at sunset: food stalls, music, smoke. Agree the price before "
                "anyone hands you anything. The lamp souk next door is a dream.",
                [
                    Stop("Jemaa el-Fnaa", "Medina, Marrakech", 31.6258, -7.9891, "18:00"),
                    Stop("Souk Semmarine", "Medina, Marrakech", 31.6290, -7.9870, "16:00"),
                ],
                [2746495, 657161, 3621967],
            ),
            Day(
                2,
                "Jardin Majorelle",
                "That blue! Book a time slot online, mornings are quietest.",
                [Stop("Jardin Majorelle", "Gueliz, Marrakech", 31.6417, -8.0033, "09:30")],
                [2458048, 4057318],
            ),
            Day(
                3,
                "Over the Atlas to Aït Benhaddou",
                "Tizi n'Tichka pass is all hairpins. Aït Benhaddou looks exactly like the films "
                "it's been in – climb to the granary at the top for the view.",
                [Stop("Aït Benhaddou", "Ouarzazate", 31.0472, -7.1318, "14:00")],
                [1188581, 1037717, 2750042],
            ),
            Day(
                4,
                "Todra Gorge",
                "The walls get so close you can almost touch both sides. Climbers everywhere.",
                [Stop("Todra Gorge", "Tinghir", 31.5906, -5.5917, "11:00")],
                [373423, 2611197],
            ),
            Day(
                5,
                "A night in the dunes",
                "Camels into Erg Chebbi at sunset, dinner and drums at the camp, and more stars "
                "than I have ever seen. Sunrise from the top of the dune was worth the climb.",
                [Stop("Erg Chebbi", "Merzouga", 31.0802, -4.0133, "17:30")],
                [3199693, 4988075, 9977957],
                places=["Merzouga", "Erg Chebbi"],
            ),
        ],
    ),
    Traveller(
        name="Lukas Novák",
        username="lukas.novak",
        passport=["CZ"],
        location="Prague, Czechia",
        bio="Boots on, phone off. Hut to hut whenever I can.",
        home_airport="PRG",
        currency="CZK",
        title="Dolomites hut to hut",
        destination="IT",
        started=66,
        length=6,
        days=[
            Day(
                1,
                "Lago di Braies",
                "Arrived before the shuttle buses and had the lake almost to myself. The loop "
                "around it takes an hour.",
                [Stop("Lago di Braies", "Prags, South Tyrol", 46.6943, 12.0853, "07:30")],
                [4431134, 5072803],
            ),
            Day(
                2,
                "Tre Cime di Lavaredo",
                "The classic loop around the three peaks, slept at Rifugio Locatelli with the "
                "north faces glowing at sunset.",
                [
                    Stop("Tre Cime di Lavaredo", "Auronzo di Cadore", 46.6187, 12.3026, "09:00"),
                    Stop("Rifugio Locatelli", "Sesto Dolomites", 46.6300, 12.3060, "17:00"),
                ],
                [1646144, 8404275, 4312789],
            ),
            Day(
                3,
                "Down to Cortina",
                "Long descent and a proper lunch on a hut terrace. Rest day in town.",
                [Stop("Cortina d'Ampezzo", "Belluno", 46.5405, 12.1357, "15:00")],
                [8497574, 3871247],
            ),
            Day(
                4,
                "Seceda ridge",
                "Cable car up from Ortisei, then the ridge that looks like a wave about to break.",
                [Stop("Seceda", "Val Gardena", 46.6005, 11.7253, "10:00")],
                [5561678, 5140706],
            ),
            Day(
                5,
                "Alpe di Siusi",
                "Europe's biggest high meadow: easy walking, cows with bells, the Sassolungo "
                "behind everything.",
                [Stop("Alpe di Siusi", "Seiser Alm", 46.5404, 11.6227, "11:00")],
                [7305769, 8080087, 8497575],
            ),
        ],
    ),
    Traveller(
        name="Priya Raman",
        username="priya.raman",
        passport=["IN"],
        location="Bengaluru, India",
        bio="Eating my way around Asia, one bowl of noodles at a time.",
        home_airport="BLR",
        currency="INR",
        title="Vietnam north to south",
        destination="VN",
        started=28,
        length=10,
        days=[
            Day(
                1,
                "Hanoi Old Quarter",
                "Pho for breakfast on a tiny plastic stool, a walk around Hoan Kiem Lake, and the "
                "red bridge lit up at night. Crossing the street is a skill: walk slowly, "
                "never stop.",
                [
                    Stop("Hoan Kiem Lake", "Hoàn Kiếm, Hanoi", 21.0288, 105.8525, "08:00"),
                    Stop("The Huc Bridge", "Hoàn Kiếm, Hanoi", 21.0305, 105.8526, "19:30"),
                ],
                [3609871, 2123648, 4176310, 973991],
                places=["Hoan Kiem Lake", "The Huc Bridge", "Old Quarter"],
            ),
            Day(
                2,
                "Ha Long Bay",
                "Overnight boat between the limestone islands, kayaking into a lagoon in the "
                "afternoon. Pick a smaller boat that goes to Lan Ha Bay – far fewer crowds.",
                [Stop("Ha Long Bay", "Quảng Ninh", 20.9101, 107.1839, "12:00")],
                [6762301, 4364342, 2404431],
            ),
            Day(
                5,
                "Hoi An lanterns",
                "The old town at night is all silk lanterns and little paper boats on the river. "
                "Got a dress made in a day for less than a dinner at home.",
                [Stop("Hoi An Ancient Town", "Hội An", 15.8801, 108.3380, "18:00")],
                [2494520, 8104131, 5528959],
            ),
            Day(
                6,
                "The Golden Bridge",
                "The giant stone hands at Ba Na Hills – go on a weekday morning, it gets "
                "busy fast.",
                [Stop("Golden Bridge", "Bà Nà Hills, Da Nang", 15.9951, 107.9966, "09:00")],
                [4587202, 7561548],
            ),
            Day(
                9,
                "Saigon",
                "Coffee with condensed milk, the war museum (heavy, important) and rooftop bars.",
                [Stop("Ben Thanh Market", "District 1, Ho Chi Minh City", 10.7725, 106.6980)],
                [9069634, 3989110],
            ),
            Day(
                10,
                "Mekong Delta",
                "Up at 5 for the Cai Rang floating market. Pineapples sold from boat to boat.",
                [Stop("Cai Rang Floating Market", "Cần Thơ", 10.0039, 105.7454, "06:00")],
                [3013639, 6609821],
            ),
        ],
    ),
]

FOLLOWS = [
    ("sofia.marin", "lukas.novak"),
    ("sofia.marin", "priya.raman"),
    ("kenji.mori", "lukas.novak"),
    ("kenji.mori", "amara.okoye"),
    ("amara.okoye", "priya.raman"),
    ("amara.okoye", "sofia.marin"),
    ("lukas.novak", "kenji.mori"),
    ("priya.raman", "amara.okoye"),
    ("priya.raman", "kenji.mori"),
]
LIKES = {
    "sofia.marin": ["kenji.mori", "lukas.novak", "priya.raman"],
    "kenji.mori": ["sofia.marin", "amara.okoye", "lukas.novak", "priya.raman"],
    "amara.okoye": ["priya.raman", "sofia.marin", "kenji.mori"],
    "lukas.novak": ["kenji.mori", "sofia.marin"],
    "priya.raman": ["amara.okoye", "sofia.marin", "kenji.mori", "lukas.novak"],
}
# (trip owner, commenter, text) in order
COMMENTS = [
    ("sofia.marin", "priya.raman", "Saving this! Did you book the Sintra palace tickets ahead?"),
    ("sofia.marin", "sofia.marin", "Yes, online the day before – the queue at the gate was huge."),
    ("kenji.mori", "lukas.novak", "That lagoon at 7 am looks unreal. Which month was this?"),
    ("kenji.mori", "kenji.mori", "Early October – cold, but almost no tour buses."),
    ("amara.okoye", "sofia.marin", "The night in the dunes is on my list now. Which camp?"),
    ("lukas.novak", "kenji.mori", "How hard is the Tre Cime loop? Doable for a beginner?"),
    ("lukas.novak", "lukas.novak", "Very doable – about 4 hours and well marked."),
    ("priya.raman", "amara.okoye", "The lantern photos! Hoi An is next for me."),
]


def pixabay_key() -> str:
    key = os.environ.get("PIXABAY_API_KEY")
    env = Path(".env")
    if not key and env.is_file():
        for line in env.read_text(encoding="utf-8").splitlines():
            if line.startswith("PIXABAY_API_KEY="):
                key = line.split("=", 1)[1].strip()
    if not key:
        raise SystemExit("Set PIXABAY_API_KEY in backend/.env to download the trip photos.")
    return key


def photo(pid: int) -> bytes:
    """A Pixabay photo by id (about 1280 px), downloaded once."""
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / f"{pid}.jpg"
    if not cached.is_file():
        res = httpx.get(
            "https://pixabay.com/api/", params={"key": pixabay_key(), "id": pid}, timeout=30
        )
        res.raise_for_status()
        url = res.json()["hits"][0]["largeImageURL"]
        cached.write_bytes(httpx.get(url, timeout=120, follow_redirects=True).content)
    return cached.read_bytes()


def make_accounts() -> None:
    """The five accounts, made fresh (an earlier run's accounts and files go first)."""
    today = date.today()
    storage = get_storage()
    with SessionLocal() as db:
        emails = [t.email for t in TRAVELLERS]
        for user_id in db.scalars(select(User.id).where(User.email.in_(emails))):
            storage.delete_folder(user_folder(user_id))
        db.execute(delete(User).where(User.email.in_(emails)))
        for i, t in enumerate(TRAVELLERS):
            joined = utcnow() - timedelta(days=200 + i * 30)
            user = User(
                email=t.email,
                name=t.name,
                password_hash=hash_password(PASSWORD),
                email_verified_at=joined,
                terms_accepted_at=joined,
                created_at=joined,
            )
            db.add(user)
            db.flush()
            db.add(
                PublicProfile(
                    user_id=user.id,
                    username=t.username,
                    bio=t.bio,
                    location=t.location,
                    created_at=joined,
                )
            )
            db.add(
                TravelProfile(
                    user_id=user.id,
                    citizenships=t.passport,
                    passport_expiry=today.replace(year=today.year + 6),
                    home_airport=t.home_airport,
                    currency=t.currency,
                )
            )
        db.commit()


def ok(res: httpx.Response) -> dict[str, Any]:
    if res.status_code >= 400:
        raise SystemExit(
            f"{res.request.method} {res.request.url.path}: {res.status_code} {res.text}"
        )
    return res.json() if res.content else {}


def browser(email: str) -> TestClient:
    client = TestClient(create_app())
    ok(client.post("/auth/login", json={"email": email, "password": PASSWORD}))
    return client


def make_trip(t: Traveller) -> str:
    client = browser(t.email)
    start = date.today() - timedelta(days=t.started)
    trip = ok(
        client.post(
            "/trips",
            json={
                "title": t.title,
                "destination": t.destination,
                "start_date": start.isoformat(),
                "end_date": (start + timedelta(days=t.length - 1)).isoformat(),
                "visibility": "public",
            },
        )
    )["id"]
    for d in t.days:
        day = (start + timedelta(days=d.n - 1)).isoformat()
        for s in d.stops:
            ok(
                client.post(
                    f"/trips/{trip}/items",
                    json={
                        "day": day,
                        "title": s.title,
                        "place": s.place,
                        "lat": s.lat,
                        "lng": s.lng,
                        "start_time": s.time,
                        "category": s.category,
                    },
                )
            )
        ok(
            client.put(
                f"/trips/{trip}/journal/{day}",
                json={
                    "title": d.title,
                    "note": d.note,
                    "places": d.places or [s.title for s in d.stops],
                },
            )
        )
        for pid in d.photos:
            ok(
                client.post(
                    f"/trips/{trip}/journal/{day}/photos",
                    files={"file": (f"{pid}.jpg", photo(pid), "image/jpeg")},
                )
            )
    ok(client.put(f"/trips/{trip}/recap"))
    print(f"  {t.name:<12} {t.title} ({sum(len(d.photos) for d in t.days)} photos)")
    return str(trip)


def backdate(trips: dict[str, str]) -> None:
    """As if it all happened over time: each recap posted two days after its trip ended,
    comments and likes in the days after that."""
    with SessionLocal() as db:
        for t in TRAVELLERS:
            trip = db.get(Trip, trips[t.username])
            assert trip is not None and trip.end_date is not None
            posted = datetime.combine(trip.end_date + timedelta(days=2), time(19, 30), UTC)
            trip.published_at = posted
            comments = db.scalars(
                select(TripComment)
                .where(TripComment.trip_id == trip.id)
                .order_by(TripComment.created_at)
            )
            for i, c in enumerate(comments):
                c.created_at = posted + timedelta(days=1 + i, hours=3 * i)
            for i, like in enumerate(
                db.scalars(select(TripLike).where(TripLike.trip_id == trip.id))
            ):
                like.created_at = posted + timedelta(hours=5 + 7 * i)
        db.commit()


def seed(follow_username: str | None) -> None:
    make_accounts()
    print("Trips:")
    trips = {t.username: make_trip(t) for t in TRAVELLERS}
    email = {t.username: t.email for t in TRAVELLERS}

    clients = {u: browser(e) for u, e in email.items()}
    for follower, followee in FOLLOWS:
        ok(clients[follower].put(f"/people/{followee}/follow"))
    if follow_username:
        for c in clients.values():
            ok(c.put(f"/people/{follow_username}/follow"))
    for owner, fans in LIKES.items():
        for fan in fans:
            if fan != owner:
                ok(clients[fan].put(f"/trips/{trips[owner]}/like"))
    for owner, author, text in COMMENTS:
        ok(clients[author].post(f"/trips/{trips[owner]}/comments", json={"text": text}))

    backdate(trips)

    print(f"\nLog in as any of them with the password {PASSWORD}:")
    for t in TRAVELLERS:
        print(
            f"  {t.name:<12} @{t.username:<13} {t.email}  /u/{t.username}/trips/{trips[t.username]}"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--follow", metavar="USERNAME", help="they also follow you")
    seed(parser.parse_args().follow)
