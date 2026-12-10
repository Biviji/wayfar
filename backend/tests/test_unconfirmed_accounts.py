"""An account that hasn't confirmed its email address can finish signing up or leave, only."""

import pytest
from fastapi import FastAPI
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.auth.router import current_user, signed_in_user

from .conftest import PASSWORD, code_from_mail, register

# what a new account may do before it confirms its address
BEFORE_CONFIRMING = {
    "GET /auth/me",
    "POST /auth/verify-email",
    "GET /auth/verify-email/resend",
    "POST /auth/verify-email/resend",
    "GET /account/summary",
    "GET /account/export",
    "DELETE /account",
}


def signed_in_routes(app: FastAPI) -> dict[str, bool]:
    """Every route for a logged-in user: does it ask for a confirmed address?"""
    found: dict[str, bool] = {}

    def calls(dependant) -> set:  # type: ignore[no-untyped-def]
        return {dependant.call}.union(*(calls(d) for d in dependant.dependencies))

    def walk(routes) -> None:  # type: ignore[no-untyped-def]
        for route in routes:
            included = getattr(route, "original_router", None)  # how FastAPI nests routers
            if included is not None:
                walk(included.routes)
            elif isinstance(route, APIRoute):
                used = calls(route.dependant)
                if signed_in_user in used:
                    for method in route.methods:
                        found[f"{method} {route.path}"] = current_user in used

    walk(app.routes)
    return found


def test_only_the_listed_routes_accept_an_unconfirmed_account() -> None:
    routes = signed_in_routes(create_app())
    assert len(routes) > 60  # the walk really found them
    assert {r for r, confirmed in routes.items() if not confirmed} == BEFORE_CONFIRMING


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("POST", "/trips", {"title": "Japan", "destination": "JP"}),
        ("POST", "/trips/any/invites", {"email": "ann@example.com"}),
        ("GET", "/people/search?q=an", None),
        ("PUT", "/people/someone/follow", None),
        ("POST", "/trips/any/comments", {"text": "Hi"}),
        ("GET", "/profile/travel", None),
    ],
)
def test_the_rest_waits_for_the_code(
    client: TestClient, method: str, path: str, body: dict | None
) -> None:
    register(client)
    res = client.request(method, path, json=body)
    assert res.status_code == 403, res.text
    assert res.json()["type"] == "email_not_verified"


def test_confirming_opens_everything(client: TestClient) -> None:
    register(client)
    assert client.get("/trips").status_code == 403
    res = client.post("/auth/verify-email", json={"code": code_from_mail("viktoria@example.com")})
    assert res.status_code == 200
    assert client.get("/trips").status_code == 200


def test_an_unconfirmed_account_can_take_its_data_and_leave(client: TestClient) -> None:
    register(client)
    assert client.get("/account/export").status_code == 200
    assert client.get("/account/summary").status_code == 200
    assert client.request("DELETE", "/account", json={"password": PASSWORD}).status_code == 204
    assert client.get("/auth/me").status_code == 401
