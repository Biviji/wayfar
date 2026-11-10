from fastapi import APIRouter

from app.modules.visa import service
from app.modules.visa.schemas import CountryOut

router = APIRouter(prefix="/visa", tags=["visa"])


@router.get("/countries", response_model=list[CountryOut])
def list_countries() -> list[CountryOut]:
    return [CountryOut(code=c, name=n) for c, n in service.countries().items()]
