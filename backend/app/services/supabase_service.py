from typing import Any, Dict, List, Optional
import httpx

from app.core.config import Settings
from app.core.security import AuthenticatedUser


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
        except httpx.HTTPError:
            return None
        return None

    async def select_user_records(
        self, table: str, order_col: str = "created_at", limit: int = 50
    ) -> List[Dict[str, Any]]:
        if not self.enabled:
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
            if resp.status_code == 200:
                data = resp.json()
                return data if isinstance(data, list) else []
        except httpx.HTTPError:
            return []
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
