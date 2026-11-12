from fastapi.testclient import TestClient

from app.main import create_app

from .test_trips import day, japan, ready

# japan(): a trip from day(10) to day(24)


def trip_id(client: TestClient, **extra: object) -> str:
    res = client.post("/trips", json=japan(**extra))
    assert res.status_code == 201, res.text
    return str(res.json()["id"])


def flight(**extra: object) -> dict[str, object]:
    return {
        "title": "mh88",
        "start_date": day(10),
        "start_time": "23:30",
        "end_time": "07:30",
        "from_place": "KUL Kuala Lumpur",
        "to_place": "NRT Tokyo Narita",
        "reference": "X7K2QP",
        **extra,
    }


def test_bookings_need_a_login(client: TestClient) -> None:
    assert client.get("/trips/x/bookings").status_code == 401
    assert client.post("/trips/x/bookings/flights", json=flight()).status_code == 401


def test_add_each_kind_and_list_in_date_order(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    base = f"/trips/{tid}/bookings"

    place = client.post(f"{base}/places", json={"title": "Meiji Jingu", "address": "Shibuya"})
    ticket = client.post(
        f"{base}/tickets",
        json={
            "title": "teamLab Planets",
            "start_date": day(12),
            "start_time": "10:30",
            "quantity": 2,
        },
    )
    stay = client.post(
        f"{base}/stays",
        json={
            "title": "Shinjuku Granbell Hotel",
            "start_date": day(10),
            "start_time": "15:00",
            "end_date": day(14),
            "quantity": 2,
        },
    )
    fl = client.post(f"{base}/flights", json=flight())
    for res in (place, ticket, stay, fl):
        assert res.status_code == 201, res.text

    body = fl.json()
    assert body["kind"] == "flight"
    assert body["title"] == "MH88"  # tidied up
    assert body["end_date"] == day(11)  # lands at 07:30 the next morning

    items = client.get(base).json()
    assert [b["kind"] for b in items] == ["stay", "flight", "ticket", "place"]
    assert items[0]["title"] == "Shinjuku Granbell Hotel"  # 15:00 before the 23:30 flight


def test_each_kind_is_checked(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    base = f"/trips/{trip_id(client)}/bookings"

    bad = client.post(f"{base}/flights", json=flight(title="hello world"))
    assert bad.json()["errors"] == {"title": "Enter the flight number, e.g. MH 88"}
    nights = client.post(
        f"{base}/stays", json={"title": "Hotel", "start_date": day(12), "end_date": day(12)}
    )
    assert nights.json()["errors"] == {"end_date": "Check-out must be after check-in"}
    guests = client.post(
        f"{base}/stays",
        json={"title": "Hotel", "start_date": day(12), "end_date": day(13), "quantity": 0},
    )
    assert "quantity" in guests.json()["errors"]
    nameless = client.post(f"{base}/tickets", json={"title": " ", "start_date": day(12)})
    assert nameless.json()["errors"] == {"title": "Enter what the ticket is for"}
    kind = client.post(
        f"{base}/tickets", json={"title": "Show", "start_date": day(12), "subtype": "party"}
    )
    assert "subtype" in kind.json()["errors"]


def test_dates_must_fit_the_trip(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    base = f"/trips/{trip_id(client)}/bookings"

    # a night flight the day before the trip is fine, a week before is not
    assert client.post(f"{base}/flights", json=flight(start_date=day(9))).status_code == 201
    far = client.post(f"{base}/flights", json=flight(start_date=day(3)))
    assert far.json()["errors"] == {"start_date": "Choose a day close to your trip dates"}
    # tickets are for days of the trip itself
    early = client.post(f"{base}/tickets", json={"title": "Tour", "start_date": day(9)})
    assert early.json()["errors"] == {"start_date": "Choose a day within the trip dates"}
    late = client.post(
        f"{base}/stays", json={"title": "Hotel", "start_date": day(20), "end_date": day(30)}
    )
    assert late.json()["errors"] == {"end_date": "Choose a check-out close to your trip dates"}

    draft = trip_id(client, start_date=None, end_date=None)
    res = client.post(f"/trips/{draft}/bookings/flights", json=flight())
    assert res.json()["type"] == "trip_has_no_dates"
    # places need no dates
    ok = client.post(f"/trips/{draft}/bookings/places", json={"title": "Senso-ji"})
    assert ok.status_code == 201


def test_a_ticket_can_go_straight_onto_the_plan(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    res = client.post(
        f"/trips/{tid}/bookings/tickets",
        json={
            "title": "teamLab Planets",
            "start_date": day(12),
            "start_time": "10:30",
            "address": "Toyosu",
            "add_to_plan": True,
        },
    )
    assert res.status_code == 201, res.text
    plan = client.get(f"/trips/{tid}/items").json()
    assert [(i["title"], i["day"], i["start_time"], i["place"]) for i in plan] == [
        ("teamLab Planets", day(12), "10:30:00", "Toyosu")
    ]


def test_edit_replaces_the_booking_and_delete_removes_it(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    base = f"/trips/{tid}/bookings"
    bid = client.post(f"{base}/flights", json=flight()).json()["id"]

    res = client.put(f"{base}/flights/{bid}", json=flight(end_time="23:55", reference=None))
    assert res.status_code == 200, res.text
    assert res.json()["end_date"] == day(10)  # same-day arrival now
    assert res.json()["reference"] is None
    # a flight can't be edited as a stay
    as_stay = client.put(
        f"{base}/stays/{bid}", json={"title": "Hotel", "start_date": day(11), "end_date": day(12)}
    )
    assert as_stay.status_code == 404

    assert client.delete(f"{base}/{bid}").status_code == 204
    assert client.delete(f"{base}/{bid}").status_code == 404
    assert client.get(base).json() == []
    # bookings go with the trip
    client.post(f"{base}/places", json={"title": "Senso-ji"})
    assert client.delete(f"/trips/{tid}").status_code == 204
    assert client.get(base).status_code == 404


def test_other_travellers_cannot_see_or_change_bookings(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client, visibility="public")
    base = f"/trips/{tid}/bookings"
    bid = client.post(f"{base}/flights", json=flight()).json()["id"]

    with TestClient(create_app()) as other:
        ready(other, "ann@example.com")
        assert other.get(base).status_code == 404
        assert other.post(f"{base}/places", json={"title": "x"}).status_code == 404
        assert other.put(f"{base}/flights/{bid}", json=flight()).status_code == 404
        assert other.delete(f"{base}/{bid}").status_code == 404
    assert len(client.get(base).json()) == 1
