from collections.abc import Iterator
from datetime import UTC, datetime
from typing import IO, Annotated

from fastapi import APIRouter, Depends, Response, status
from fastapi.responses import StreamingResponse

from app.core.config import get_settings
from app.core.db import DbSession
from app.core.storage import Storage, get_storage
from app.modules.account import service
from app.modules.account.schemas import AccountSummaryOut
from app.modules.auth.router import SignedInUser
from app.modules.auth.schemas import DeleteAccountIn

router = APIRouter(prefix="/account", tags=["account"])


@router.get("/summary", response_model=AccountSummaryOut)
def summary(user: SignedInUser, db: DbSession) -> AccountSummaryOut:
    return service.summary(db, user)


def _chunks(file: IO[bytes]) -> Iterator[bytes]:
    with file:
        while chunk := file.read(256 * 1024):
            yield chunk


@router.get(
    "/export",
    response_class=StreamingResponse,
    responses={200: {"content": {"application/zip": {}}, "description": "A zip of the account"}},
)
def export(
    user: SignedInUser, db: DbSession, storage: Annotated[Storage, Depends(get_storage)]
) -> StreamingResponse:
    """Everything the account holds, as a zip (the right to one's data)."""
    name = f"wayfar-data-{datetime.now(UTC):%Y-%m-%d}.zip"
    return StreamingResponse(
        _chunks(service.export(db, storage, user)),
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="{name}"',
            "Cache-Control": "no-store",
        },
    )


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def delete(
    data: DeleteAccountIn,
    response: Response,
    user: SignedInUser,
    db: DbSession,
    storage: Annotated[Storage, Depends(get_storage)],
) -> None:
    """Deletes the account right away (see service.delete for what stays with companions)."""
    service.delete(db, storage, user, data.password)
    response.delete_cookie(get_settings().session_cookie, path="/")
