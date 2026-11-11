"""Fill the local database with demo travellers, for trying profiles, follows, trips and search.

    py -m uv run python -m scripts.seed_demo                   # add or refresh the demo accounts
    py -m uv run python -m scripts.seed_demo --follow USERNAME  # they also follow you

Every demo account uses the password ``Travel2026!`` and an @example.com address listed below.
Running it again first deletes the previous demo accounts (only those emails), so it never
touches real accounts. Dates are relative to today, so trips are always a mix of past,
ongoing, upcoming and drafts.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta

from sqlalchemy import delete, select

from app.core.db import SessionLocal, utcnow
from app.core.security import hash_password
from app.modules.auth.models import User
from app.modules.people.models import Follow, PublicProfile
from app.modules.profile.models import TravelProfile
from app.modules.saved.models import SavedDestination
from app.modules.trips.models import Trip

PASSWORD = "Travel2026!"  # noqa: S105 - shared password of the local demo accounts only


@dataclass
class DemoTrip:
    title: str
    destination: str
    # days from today; None = draft without dates
    start: int | None
    length: int = 7
    visibility: str = "public"
    notes: str | None = None


@dataclass
class Demo:
    name: str
    username: str
    passport: list[str]
    location: str
    bio: str
    home_airport: str
    currency: str
    trips: list[DemoTrip] = field(default_factory=list)
    saved: list[str] = field(default_factory=list)
    # days since the account was created
    joined: int = 120

    @property
    def email(self) -> str:
        return f"{self.username}@example.com"


DEMO: list[Demo] = [
    Demo(
        "Lena Weber",
        "lena.weber",
        ["DE"],
        "Berlin, Germany",
        "Slow travel, night trains and bakeries in every town I visit.",
        "Berlin (BER)",
        "EUR",
        [
            DemoTrip("Lisbon long weekend", "PT", -60, 4),
            DemoTrip("Georgia wine route", "GE", 18, 10, notes="Kakheti in harvest season."),
            DemoTrip("Japan in spring", "JP", 140, 16),
            DemoTrip("Iceland someday", "IS", None, visibility="followers"),
        ],
        ["JP", "GE", "NO"],
        joined=400,
    ),
    Demo(
        "Marcus Hill",
        "marcus.hill",
        ["US"],
        "Austin, USA",
        "Weekend hikes, cheap flights and too many airport lounges.",
        "Austin (AUS)",
        "USD",
        [
            DemoTrip("Patagonia trek", "AR", -120, 14),
            DemoTrip("Mexico City food tour", "MX", -3, 8, notes="Tacos al pastor, every day."),
            DemoTrip("Morocco desert", "MA", 75, 9),
        ],
        ["AR", "PE", "MA"],
        joined=320,
    ),
    Demo(
        "Ana Souza",
        "ana.souza",
        ["BR", "PT"],
        "São Paulo, Brazil",
        "Two passports, one backpack. Photographer for small hotels.",
        "São Paulo (GRU)",
        "BRL",
        [
            DemoTrip("Cape Town & Garden Route", "ZA", -200, 12),
            DemoTrip("Vietnam north to south", "VN", 30, 21),
            DemoTrip("Private: visa run plan", "PY", 5, 2, visibility="private"),
        ],
        ["VN", "ZA", "TH"],
        joined=260,
    ),
    Demo(
        "Arjun Mehta",
        "arjun.mehta",
        ["IN"],
        "Bengaluru, India",
        "Software by day, visa paperwork expert by night.",
        "Bengaluru (BLR)",
        "INR",
        [
            DemoTrip("Thailand island hopping", "TH", -40, 10),
            DemoTrip("Schengen first time", "FR", 55, 12, notes="Visa appointment booked."),
            DemoTrip("Kenya safari", "KE", None),
        ],
        ["FR", "IT", "KE"],
        joined=210,
    ),
    Demo(
        "Yuki Tanaka",
        "yuki.tanaka",
        ["JP"],
        "Osaka, Japan",
        "Cafés, record shops and the occasional mountain hut.",
        "Osaka (KIX)",
        "JPY",
        [
            DemoTrip("Seoul cafés", "KR", -15, 5),
            DemoTrip("Taiwan by rail", "TW", 22, 8),
            DemoTrip("Portugal coast", "PT", 160, 14, visibility="followers"),
        ],
        ["KR", "TW", "PT"],
        joined=180,
    ),
    Demo(
        "Oliver Grant",
        "oliver.grant",
        ["GB"],
        "Manchester, UK",
        "Football away days turned into a travel habit.",
        "Manchester (MAN)",
        "GBP",
        [
            DemoTrip("Istanbul derby weekend", "TR", -90, 4),
            DemoTrip("Dubai stopover", "AE", 0, 3),
            DemoTrip("USA road trip", "US", 110, 18, notes="ESTA done."),
        ],
        ["TR", "US"],
        joined=150,
    ),
    Demo(
        "Camille Laurent",
        "camille.laurent",
        ["FR"],
        "Lyon, France",
        "Architecture student. Collecting train tickets and museum maps.",
        "Lyon (LYS)",
        "EUR",
        [
            DemoTrip("Copenhagen design week", "DK", -25, 5),
            DemoTrip("Mexico murals", "MX", 45, 12),
        ],
        ["DK", "MX", "JP"],
        joined=95,
    ),
    Demo(
        "Chidi Okafor",
        "chidi.okafor",
        ["NG"],
        "Lagos, Nigeria",
        "Planning every trip around visa rules, so you don't have to.",
        "Lagos (LOS)",
        "NGN",
        [
            DemoTrip("Ghana with family", "GH", -70, 9),
            DemoTrip("Indonesia first time", "ID", 35, 14, notes="Visa on arrival at Bali."),
            DemoTrip("Brazil carnival", "BR", None, visibility="followers"),
        ],
        ["ID", "BR", "AE"],
        joined=70,
    ),
    Demo(
        "Sophie Brennan",
        "sophie.brennan",
        ["AU"],
        "Melbourne, Australia",
        "Diving, dumplings and long-haul flights.",
        "Melbourne (MEL)",
        "AUD",
        [
            DemoTrip("Bali dive trip", "ID", -150, 10),
            DemoTrip("Japan ski season", "JP", 60, 12),
            DemoTrip("Fiji reset", "FJ", 200, 7),
        ],
        ["JP", "FJ", "NZ"],
        joined=45,
    ),
    Demo(
        "Min-jun Park",
        "minjun.park",
        ["KR"],
        "Seoul, South Korea",
        "Just joined. First big trip coming up!",
        "Seoul (ICN)",
        "KRW",
        [DemoTrip("Europe in 3 weeks", "IT", 90, 21, notes="Rome, Florence, Venice.")],
        ["IT", "ES"],
        joined=6,
    ),
]

# who follows whom (by username), with how many days ago it happened
FOLLOWS: list[tuple[str, str, int]] = [
    ("lena.weber", "camille.laurent", 80),
    ("lena.weber", "yuki.tanaka", 60),
    ("lena.weber", "ana.souza", 30),
    ("marcus.hill", "lena.weber", 200),
    ("marcus.hill", "oliver.grant", 90),
    ("marcus.hill", "sophie.brennan", 20),
    ("ana.souza", "lena.weber", 150),
    ("ana.souza", "chidi.okafor", 40),
    ("ana.souza", "marcus.hill", 100),
    ("arjun.mehta", "lena.weber", 110),
    ("arjun.mehta", "chidi.okafor", 35),
    ("arjun.mehta", "yuki.tanaka", 12),
    ("yuki.tanaka", "lena.weber", 70),
    ("yuki.tanaka", "minjun.park", 3),
    ("yuki.tanaka", "sophie.brennan", 25),
    ("oliver.grant", "marcus.hill", 85),
    ("oliver.grant", "lena.weber", 50),
    ("camille.laurent", "lena.weber", 60),
    ("camille.laurent", "ana.souza", 55),
    ("chidi.okafor", "arjun.mehta", 30),
    ("chidi.okafor", "ana.souza", 28),
    ("chidi.okafor", "lena.weber", 20),
    ("sophie.brennan", "yuki.tanaka", 30),
    ("sophie.brennan", "marcus.hill", 15),
    ("minjun.park", "yuki.tanaka", 5),
    ("minjun.park", "lena.weber", 4),
    ("minjun.park", "camille.laurent", 2),
]

# demo travellers who follow --follow (the person trying the app)
FOLLOW_YOU = ["lena.weber", "ana.souza", "yuki.tanaka", "chidi.okafor", "minjun.park"]


def ago(days: int) -> datetime:
    return utcnow() - timedelta(days=days)


def seed(follow_username: str | None) -> None:
    today = date.today()
    with SessionLocal() as db:
        emails = [d.email for d in DEMO]
        removed = db.execute(delete(User).where(User.email.in_(emails))).rowcount
        db.flush()

        users: dict[str, User] = {}
        for d in DEMO:
            joined = ago(d.joined)
            user = User(
                email=d.email,
                name=d.name,
                password_hash=hash_password(PASSWORD),
                email_verified_at=joined,
                terms_accepted_at=joined,
                created_at=joined,
            )
            db.add(user)
            db.flush()
            users[d.username] = user
            db.add(
                PublicProfile(
                    user_id=user.id,
                    username=d.username,
                    bio=d.bio,
                    location=d.location,
                    created_at=joined,
                )
            )
            db.add(
                TravelProfile(
                    user_id=user.id,
                    citizenships=d.passport,
                    passport_expiry=today.replace(year=today.year + 6),
                    home_airport=d.home_airport,
                    currency=d.currency,
                )
            )
            for i, t in enumerate(d.trips):
                start = today + timedelta(days=t.start) if t.start is not None else None
                end = start + timedelta(days=t.length - 1) if start else None
                created = ago(max(1, d.joined - 10 * (i + 1)))
                db.add(
                    Trip(
                        owner_id=user.id,
                        title=t.title,
                        destination=t.destination,
                        start_date=start,
                        end_date=end,
                        notes=t.notes,
                        visibility=t.visibility,
                        created_at=created,
                        updated_at=created,
                    )
                )
            for code in d.saved:
                db.add(SavedDestination(user_id=user.id, country=code))

        for follower, followee, days in FOLLOWS:
            db.add(
                Follow(
                    follower_id=users[follower].id,
                    followee_id=users[followee].id,
                    created_at=ago(days),
                )
            )

        if follow_username:
            you = db.scalar(select(PublicProfile).where(PublicProfile.username == follow_username))
            if you is None:
                raise SystemExit(f"No profile with the username @{follow_username}")
            for i, name in enumerate(FOLLOW_YOU):
                db.add(
                    Follow(
                        follower_id=users[name].id,
                        followee_id=you.user_id,
                        created_at=ago(1 + i * 2),
                    )
                )

        db.commit()
        print(f"Removed {removed} old demo accounts, added {len(DEMO)}.")
        print(f"Log in as any of them with the password {PASSWORD}:")
        for d in DEMO:
            print(f"  {d.name:<16} @{d.username:<16} {d.email}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--follow", metavar="USERNAME", help="demo travellers also follow you")
    seed(parser.parse_args().follow)
