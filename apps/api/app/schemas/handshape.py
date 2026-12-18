from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class HandshapeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    family: str
    label_pt: str
    ref_brito_46: str | None = None
    ref_pimenta_61: str | None = None
    ref_felipe_64: str | None = None
    ref_faria_79: str | None = None
    ref_signbank_ufsc: str | None = None
    hamnosys_symbol: str
    pose_json: dict[str, Any]
    thumbnail_url: str | None = None
    created_at: datetime
    updated_at: datetime


class HandshapeListResponse(BaseModel):
    items: list[HandshapeRead]
    total: int
