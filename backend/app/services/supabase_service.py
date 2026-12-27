import logging
from typing import Any, Dict, List, Optional
import httpx

from app.core.config import Settings
from app.core.errors import AgriSenseError
from app.core.security import AuthenticatedUser


logger = logging.getLogger("agrisense.supabase")


class SupabaseRestClient:
    """Thin async client calling Supabase PostgREST with the user's JWT so RLS is enforced."""

    def __init__(self, settings: Settings, user: AuthenticatedUser) -> None:
        self.base_url = settings.supabase_url.rstrip("/")
        self.anon_key = settings.effective_supabase_key
        self.user = user
        self.enabled = bool(self.base_url and self.anon_key)

    def _headers(self, prefer_return: bool = False) -> Dict[str, str]:
        headers = {
            "apikey": self.anon_key,
            "Authorization": f"Bearer {self.user.access_token}",
            "Content-Type": "application/json",
        }
        if prefer_return:
            headers["Prefer"] = "return=representation"
        return headers

    async def insert_record(self, table: str, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.enabled:
            return None
        url = f"{self.base_url}/rest/v1/{table}"
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(url, headers=self._headers(prefer_return=True), json=payload)
            if resp.status_code in (200, 201):
                rows = resp.json()
                return rows[0] if isinstance(rows, list) and rows else None
            logger.warning(
                "Supabase insert into '%s' failed (%s): %s",
                table,
                resp.status_code,
                resp.text[:200],
            )
        except httpx.HTTPError as exc:
            logger.warning("Supabase insert connection error for '%s': %s", table, exc)
        return None

    async def select_user_records(
        self,
        table: str,
        order_col: str = "created_at",
        limit: int = 50,
        raise_on_error: bool = False,
    ) -> List[Dict[str, Any]]:
        if not self.enabled:
            if raise_on_error:
                raise AgriSenseError(
                    code="SUPABASE_NOT_CONFIGURED",
                    message="Supabase URL or publishable/anon key is not configured on the backend.",
                    status_code=503,
                )
            return []

        url = f"{self.base_url}/rest/v1/{table}"
        params = {
            "select": "*",
            "user_id": f"eq.{self.user.user_id}",
            "order": f"{order_col}.desc",
            "limit": str(limit),
        }
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(url, headers=self._headers(), params=params)
        except httpx.HTTPError as exc:
            logger.warning("Supabase select connection error for '%s': %s", table, exc)
            if raise_on_error:
                raise AgriSenseError(
                    code="SUPABASE_CONNECTION_ERROR",
                    message=f"Unable to reach Supabase database: {exc}",
                    status_code=502,
                    details={"table": table},
                ) from exc
            return []

        if resp.status_code == 200:
            data = resp.json()
            return data if isinstance(data, list) else []

        logger.warning(
            "Supabase select on '%s' failed (%s): %s",
            table,
            resp.status_code,
            resp.text[:200],
        )
        if raise_on_error:
            raise AgriSenseError(
                code="SUPABASE_QUERY_FAILED",
                message=(
                    f"Database query failed on table '{table}' (HTTP {resp.status_code}). "
                    "Ensure database/schema.sql has been applied in your Supabase SQL Editor."
                ),
                status_code=502,
                details={"table": table, "upstream_status": resp.status_code},
            )
        return []

    async def ensure_chat_session(
        self, session_id: Optional[str], title: str, language: str
    ) -> Optional[str]:
        if not self.enabled:
            return session_id
        if session_id:
            return session_id
        row = await self.insert_record(
            "chat_sessions",
            {
                "user_id": self.user.user_id,
                "title": title[:80],
                "language": language,
            },
        )
        return str(row["id"]) if row and "id" in row else None
