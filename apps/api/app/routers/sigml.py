from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.schemas.phonology import PhonologyDocumentV11, SigmlConversionResponse
from app.services.phonology_converter import (
    phonology_to_sigml,
    sigml_to_phonology,
    validate_sigml_dtd,
)

router = APIRouter(prefix="/api/v1/sigml", tags=["phonology"])


class SigmlParseRequest(BaseModel):
    sigml_xml: str = Field(min_length=1)


@router.post("/convert", response_model=SigmlConversionResponse)
async def convert_phonology_to_sigml(doc: PhonologyDocumentV11) -> SigmlConversionResponse:
    result = phonology_to_sigml(doc)
    return SigmlConversionResponse(
        gloss=result.gloss,
        hamnosys_str=result.hamnosys_str,
        sigml_xml=result.sigml_xml,
        dtd_valid=result.dtd_valid,
        dtd_errors=result.dtd_errors,
    )


@router.post("/parse", response_model=PhonologyDocumentV11)
async def parse_sigml_to_phonology(payload: SigmlParseRequest) -> PhonologyDocumentV11:
    is_valid, errors = validate_sigml_dtd(payload.sigml_xml)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": "SiGML XML failed sigml.dtd validation", "errors": errors},
        )
    try:
        return sigml_to_phonology(payload.sigml_xml)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=str(exc),
        ) from exc
