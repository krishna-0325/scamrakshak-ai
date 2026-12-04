"""Safety history routes: GET /api/history and DELETE /api/history."""

from __future__ import annotations

from fastapi import APIRouter, Query

from database import clear_history_entries, get_history_entries
from models.schemas import DeleteHistoryResponse, HistoryListResponse

router = APIRouter(prefix="/api", tags=["History"])


@router.get("/history", response_model=HistoryListResponse)
def list_history_endpoint(limit: int = Query(default=50, ge=1, le=200)) -> HistoryListResponse:
    items = get_history_entries(limit=limit)
    return HistoryListResponse(items=items, total=len(items))


@router.delete("/history", response_model=DeleteHistoryResponse)
def delete_history_endpoint() -> DeleteHistoryResponse:
    deleted = clear_history_entries()
    return DeleteHistoryResponse(
        deleted_count=deleted,
        message=f"Cleared {deleted} safety history record(s).",
    )
