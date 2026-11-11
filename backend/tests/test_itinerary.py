from fastapi.testclient import TestClient

from app.main import create_app

from .test_trips import day, japan, ready


def trip_id(client: TestClient, **extra: object) -> str:
    res = client.post("/trips", json=japan(**extra))
    assert res.status_code == 201, res.text
    return str(res.json()["id"])


def item(**extra: object) -> dict[str, object]:
    return {
        "day": day(11),
        "start_time": "10:00",
        "end_time": "12:00",
        "title": "Visit Senso-ji Temple",
        "category": "sightseeing",
        "place": "Senso-ji, Asakusa",
        **extra,
    }


def test_items_need_a_login(client: TestClient) -> None:
    assert client.get("/trips/x/items").status_code == 401
    assert client.post("/trips/x/items", json=item()).status_code == 401


def test_add_and_list_items_in_plan_order(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    later = client.post(f"/trips/{tid}/items", json=item(start_time="18:00", end_time=None))
    anytime = client.post(
        f"/trips/{tid}/items", json=item(title="Buy a Suica card", start_time=None, end_time=None)
    )
    early = client.post(f"/trips/{tid}/items", json=item(title="Breakfast", start_time="08:30"))
    next_day = client.post(f"/trips/{tid}/items", json=item(day=day(10), title="Arrive"))
    for res in (later, anytime, early, next_day):
        assert res.status_code == 201, res.text

    items = client.get(f"/trips/{tid}/items").json()
    # by day; timed items by start time; untimed items last
    assert [i["title"] for i in items] == [
        "Arrive",
        "Breakfast",
        "Visit Senso-ji Temple",
        "Buy a Suica card",
    ]
    first = items[1]
    assert first["start_time"] == "08:30:00"
    assert first["category"] == "sightseeing"
    assert first["on_map"] is True
    assert first["trip_id"] == tid


def test_items_must_fall_within_the_trip(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    res = client.post(f"/trips/{tid}/items", json=item(day=day(40)))
    assert res.status_code == 422
    assert res.json()["errors"]["day"] == "Choose a day within the trip dates"


def test_drafts_need_dates_before_planning(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client, start_date=None, end_date=None)
    res = client.post(f"/trips/{tid}/items", json=item())
    assert res.status_code == 422
    assert res.json()["type"] == "trip_has_no_dates"


def test_item_fields_are_validated(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    res = client.post(
        f"/trips/{tid}/items",
        json=item(title="  ", start_time="12:00", end_time="11:00", category="party"),
    )
    assert res.status_code == 422
    errors = res.json()["errors"]
    assert set(errors) >= {"title", "end_time", "category"}
    res = client.post(f"/trips/{tid}/items", json=item(start_time=None, end_time="11:00"))
    assert res.json()["errors"]["end_time"] == "Add a start time first"


def test_edit_only_what_is_sent(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    iid = client.post(f"/trips/{tid}/items", json=item(notes="Go early")).json()["id"]

    res = client.patch(f"/trips/{tid}/items/{iid}", json={"title": "Senso-ji at sunrise"})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["title"] == "Senso-ji at sunrise"
    assert body["notes"] == "Go early"
    assert body["start_time"] == "10:00:00"

    # clear the times and the place, move to another trip day
    res = client.patch(
        f"/trips/{tid}/items/{iid}",
        json={"start_time": None, "end_time": None, "place": None, "day": day(12)},
    )
    body = res.json()
    assert (body["start_time"], body["end_time"], body["place"]) == (None, None, None)
    assert body["day"] == day(12)

    # an end before the (kept) start is refused
    client.patch(f"/trips/{tid}/items/{iid}", json={"start_time": "15:00"})
    res = client.patch(f"/trips/{tid}/items/{iid}", json={"end_time": "14:00"})
    assert res.status_code == 422
    assert res.json()["errors"]["end_time"] == "The end time must be after the start"

    res = client.patch(f"/trips/{tid}/items/{iid}", json={"day": day(90)})
    assert res.status_code == 422


def test_delete_item_and_items_go_with_the_trip(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client)
    a = client.post(f"/trips/{tid}/items", json=item()).json()["id"]
    client.post(f"/trips/{tid}/items", json=item(title="Lunch"))

    assert client.delete(f"/trips/{tid}/items/{a}").status_code == 204
    assert client.delete(f"/trips/{tid}/items/{a}").status_code == 404
    assert [i["title"] for i in client.get(f"/trips/{tid}/items").json()] == ["Lunch"]

    assert client.delete(f"/trips/{tid}").status_code == 204
    assert client.get(f"/trips/{tid}/items").status_code == 404


def test_other_travellers_cannot_see_or_change_items(client: TestClient) -> None:
    ready(client, "viktoria@example.com")
    tid = trip_id(client, visibility="public")
    iid = client.post(f"/trips/{tid}/items", json=item()).json()["id"]

    with TestClient(create_app()) as other:
        ready(other, "ann@example.com")
        # someone else's trip looks exactly like a missing one
        assert other.get(f"/trips/{tid}/items").status_code == 404
        assert other.post(f"/trips/{tid}/items", json=item()).status_code == 404
        assert other.patch(f"/trips/{tid}/items/{iid}", json={"title": "x"}).status_code == 404
        assert other.delete(f"/trips/{tid}/items/{iid}").status_code == 404

    assert len(client.get(f"/trips/{tid}/items").json()) == 1
