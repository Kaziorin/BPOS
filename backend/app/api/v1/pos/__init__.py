"""Module pos API router."""
from fastapi import APIRouter

router = APIRouter()

from . import routers_pos
router.include_router(routers_pos.router)
from . import routers_pos_edge_cases
router.include_router(routers_pos_edge_cases.router)

__all__ = ["router"]
