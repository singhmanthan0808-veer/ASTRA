import hmac
from uuid import UUID

from fastapi import Header, HTTPException, status

from app.core.config import settings


async def verify_internal_service(
    x_internal_secret: str = Header(..., alias="X-Internal-Secret"),
    x_user_id: str | None = Header(default=None, alias="X-User-Id"),
) -> dict[str, str | None]:
    configured_secret = settings.INTERNAL_AI_SECRET
    if not configured_secret or not hmac.compare_digest(
        x_internal_secret, configured_secret
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal AI service credentials.",
        )

    if x_user_id:
        try:
            UUID(x_user_id)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="X-User-Id must be a valid UUID.",
            ) from exc

    return {"user_id": x_user_id}