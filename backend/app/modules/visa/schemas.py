from pydantic import BaseModel


class CountryOut(BaseModel):
    code: str
    name: str
