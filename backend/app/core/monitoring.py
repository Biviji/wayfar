"""Error reports to Sentry (or any Sentry-compatible service, e.g. GlitchTip), when SENTRY_DSN
is set. Wayfar keeps passports and visas, so a report carries no personal data: no request
bodies, no local variables, no cookies or auth headers, no IP or user, and tokens are cut out
of URLs. What's left is the error, its stack trace (code only) and the route."""

import re
from typing import Any

from app.core.config import Settings

# paths and query parameters that carry a secret
_TOKEN_PATH = re.compile(r"(/invites?/)[^/?#]+")
_TOKEN_QUERY = re.compile(r"((?:^|[?&])(?:token|code|state|email)=)[^&#]*", re.IGNORECASE)
# SQLAlchemy puts the query's values in its messages; addresses can turn up in any message
_SQL_PARAMS = re.compile(r"\[parameters: .*?\](?=\s*(?:\(|$))", re.DOTALL)
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_KEEP_HEADERS = {"user-agent", "content-type", "content-length", "accept", "referer", "host"}


def scrub_url(url: str) -> str:
    url = _TOKEN_PATH.sub(r"\1[token]", url)
    return _TOKEN_QUERY.sub(r"\1[filtered]", url)


def scrub_text(text: str) -> str:
    return _EMAIL.sub("[email]", _SQL_PARAMS.sub("[parameters: filtered]", text))


def scrub(event: dict[str, Any], _hint: Any = None) -> dict[str, Any]:
    """Takes out of an event anything that could identify a traveller (before_send)."""
    request = event.get("request")
    if isinstance(request, dict):
        for key in ("data", "cookies", "env"):
            request.pop(key, None)
        if isinstance(request.get("url"), str):
            request["url"] = scrub_url(request["url"])
        if isinstance(request.get("query_string"), str):
            request["query_string"] = _TOKEN_QUERY.sub(
                r"\1[filtered]", "?" + request["query_string"]
            )[1:]
        headers = request.get("headers")
        if isinstance(headers, dict):
            request["headers"] = {
                k: (scrub_url(v) if k.lower() == "referer" and isinstance(v, str) else v)
                for k, v in headers.items()
                if k.lower() in _KEEP_HEADERS
            }
    # log lines and HTTP calls before the error: they may hold anything, and add little
    for key in ("user", "breadcrumbs", "extra"):
        event.pop(key, None)
    for exc in (event.get("exception") or {}).get("values", []):
        if isinstance(exc.get("value"), str):
            exc["value"] = scrub_text(exc["value"])
    logentry = event.get("logentry")
    if isinstance(logentry, dict):
        logentry.pop("params", None)
        for key in ("message", "formatted"):
            if isinstance(logentry.get(key), str):
                logentry[key] = scrub_text(logentry[key])
    return event


def init_monitoring(settings: Settings, transport: Any = None) -> bool:
    """Starts error reporting; False (and nothing sent) without SENTRY_DSN. `transport` is for
    tests: where the reports go instead of the DSN."""
    if not settings.sentry_dsn:
        return False
    import sentry_sdk

    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.env,
        release=settings.app_release,
        # collect nothing about the traveller or the request (Sentry's defaults collect much)
        data_collection={
            "user_info": False,
            "cookies": {"mode": "off"},
            "http_headers": {"request": {"mode": "allowlist", "terms": sorted(_KEEP_HEADERS)}},
            "http_bodies": [],
            "url_query_params": {"mode": "off"},
            "database_query_data": False,
            "stack_frame_variables": False,
            "gen_ai": {"inputs": False, "outputs": False},
            "mcp": {"inputs": False, "outputs": False},
            "graphql": {"document": False, "variables": False},
        },
        # errors only: no performance tracing or profiling
        traces_sample_rate=0,
        before_send=scrub,  # type: ignore[arg-type]
        **({"transport": transport} if transport is not None else {}),
    )
    return True
