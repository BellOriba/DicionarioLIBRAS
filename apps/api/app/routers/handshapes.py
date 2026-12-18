from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import Handshape
from app.db.session import get_db
from app.schemas.handshape import HandshapeListResponse, HandshapeRead

router = APIRouter(prefix="/api/v1/handshapes", tags=["handshapes"])


@router.get("", response_model=HandshapeListResponse)
async def list_handshapes(
    db: Annotated[AsyncSession, Depends(get_db)],
    family: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> HandshapeListResponse:
    stmt = select(Handshape)
    count_stmt = select(func.count(Handshape.id))

    if family is not None:
        stmt = stmt.where(Handshape.family == family)
        count_stmt = count_stmt.where(Handshape.family == family)

    stmt = stmt.order_by(Handshape.code.asc()).limit(limit).offset(offset)

    result = await db.execute(stmt)
    items = [HandshapeRead.model_validate(row) for row in result.scalars().all()]
    total = int((await db.execute(count_stmt)).scalar_one())

    return HandshapeListResponse(items=items, total=total)


@router.get("/{code}", response_model=HandshapeRead)
async def get_handshape_by_code(
    code: str,
    db: Annotated[AsyncSession, Depends(get_db)],
) -> HandshapeRead:
    stmt = select(Handshape).where(Handshape.code == code)
    handshape = (await db.execute(stmt)).scalar_one_or_none()
    if handshape is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Handshape '{code}' not found",
        )
    return HandshapeRead.model_validate(handshape)
