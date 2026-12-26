from dataclasses import dataclass
from typing import Optional
import httpx
from fastapi import Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings


@dataclass
class AuthenticatedUser:
    user_id: str
    email: Optional[str]
    access_token: str


async def verify_supabase_token(
    token: str,
    settings: Settings,
) -> AuthenticatedUser:
    """Validate a Supabase JWT via Supabase Auth /auth/v1/user."""
    supabase_key = settings.effective_supabase_key
    if not settings.supabase_url or not supabase_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "code": "SUPABASE_NOT_CONFIGURED",
                "message": "Supabase authentication is not configured on the backend.",
            },
        )

    url = f"{settings.supabase_url.rstrip('/')}/auth/v1/user"
    headers = {
        "Authorization": f"Bearer {token}",
        "apikey": supabase_key,
    }

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.get(url, headers=headers)
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail={
                "code": "AUTH_VERIFICATION_FAILED",
                "message": f"Unable to reach Supabase Auth service: {exc}",
            },
        ) from exc

    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_TOKEN",
                "message": "Authentication token is invalid or expired.",
            },
        )

    payload = resp.json()
    user_id = payload.get("id")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "INVALID_USER_PAYLOAD",
                "message": "Authenticated user record did not include an ID.",
            },
        )

    return AuthenticatedUser(
        user_id=user_id,
        email=payload.get("email"),
        access_token=token,
    )


async def get_optional_user(
    authorization: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> Optional[AuthenticatedUser]:
    """Return authenticated user if Bearer token is present; otherwise None when guest inference is allowed."""
    if not authorization:
        if not settings.allow_guest_inference:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail={
                    "code": "AUTH_REQUIRED",
                    "message": "Authentication is required for this endpoint.",
                },
            )
        return None

    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "MALFORMED_AUTH_HEADER",
                "message": "Authorization header must follow 'Bearer <token>' format.",
            },
        )

    return await verify_supabase_token(parts[1].strip(), settings)


async def get_required_user(
    authorization: Optional[str] = Header(default=None),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """Strictly require a valid Supabase Bearer token."""
    if not authorization:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "AUTH_REQUIRED",
                "message": "Authentication is required. Please sign in to continue.",
            },
        )

    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={
                "code": "MALFORMED_AUTH_HEADER",
                "message": "Authorization header must follow 'Bearer <token>' format.",
            },
        )

    return await verify_supabase_token(parts[1].strip(), settings)
