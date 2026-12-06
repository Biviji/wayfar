"""Errors as RFC 7807-style JSON: {type, title, status, detail, errors?: {field: message}}."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.storage import UnknownKeyError


class ApiError(Exception):
    def __init__(
        self,
        status: int,
        code: str,
        detail: str,
        errors: dict[str, str] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        self.status = status
        self.code = code
        self.detail = detail
        self.errors = errors
        self.headers = headers


def field_error(status: int, code: str, field: str, message: str) -> ApiError:
    return ApiError(status, code, message, errors={field: message})


def _body(status: int, code: str, detail: str, errors: dict[str, str] | None) -> dict[str, Any]:
    body: dict[str, Any] = {"type": code, "title": code.replace("_", " "), "status": status}
    body["detail"] = detail
    if errors:
        body["errors"] = errors
    return body


def _clean(msg: str) -> str:
    # Pydantic prefixes custom messages with "Value error, "
    return msg.removeprefix("Value error, ").removeprefix("Assertion failed, ")


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(
            _body(exc.status, exc.code, exc.detail, exc.errors),
            status_code=exc.status,
            headers=exc.headers,
        )

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for err in exc.errors():
            loc = [str(p) for p in err["loc"] if p not in ("body", "query", "path")]
            field = loc[0] if loc else "body"
            errors.setdefault(field, _clean(str(err["msg"])))
        n = len(errors)
        detail = f"Fix {n} thing{'s' if n != 1 else ''} below to continue."
        return JSONResponse(_body(422, "validation_error", detail, errors), status_code=422)

    @app.exception_handler(UnknownKeyError)
    async def _unknown_key(_: Request, exc: UnknownKeyError) -> JSONResponse:
        # logged by storage (and so reported); the traveller just can't open this file for now
        detail = "This file can't be opened right now. Try again later."
        return JSONResponse(_body(503, "file_unavailable", detail, None), status_code=503)


def problem_response(status: int, code: str, detail: str) -> JSONResponse:
    """The same error shape as ApiError, for code that runs outside the routers (middleware)."""
    return JSONResponse(_body(status, code, detail, None), status_code=status)
