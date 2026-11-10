from datetime import datetime

from fastapi import APIRouter
from pydantic import BaseModel

from app.core.db import DbSession
from app.modules.mail import service

# Mounted only when ENV=dev (see main.py).
router = APIRouter(prefix="/dev", tags=["dev"])


class MailOut(BaseModel):
    id: str
    to: str
    subject: str
    body: str
    created_at: datetime


@router.get("/mail", response_model=list[MailOut])
def dev_mailbox(db: DbSession) -> list[MailOut]:
    return [MailOut.model_validate(m, from_attributes=True) for m in service.recent(db)]
