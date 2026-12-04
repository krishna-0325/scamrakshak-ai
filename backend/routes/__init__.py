from .analyze import router as analyze_router
from .emergency import router as emergency_router
from .history import router as history_router
from .report import router as report_router
from .screenshot import router as screenshot_router
from .training import router as training_router

__all__ = [
    "analyze_router",
    "emergency_router",
    "history_router",
    "report_router",
    "screenshot_router",
    "training_router",
]
