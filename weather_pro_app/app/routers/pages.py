from __future__ import annotations

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates

from app.config import settings

templates = Jinja2Templates(directory="templates")
router = APIRouter(tags=["pages"])


def _context(request: Request, *, page: str, title: str) -> dict[str, object]:
    return {
        "request": request,
        "page": page,
        "title": f"{title} · {settings.app_name}",
        "app_name": settings.app_name,
        "version": settings.app_version,
        "default_city": settings.default_city,
    }


@router.get("/", response_class=HTMLResponse)
async def home(request: Request) -> HTMLResponse:
    return templates.TemplateResponse("home.html", _context(request, page="home", title="Главная"))


@router.get("/search", response_class=HTMLResponse)
async def search(request: Request) -> HTMLResponse:
    return templates.TemplateResponse("search.html", _context(request, page="search", title="Выбор города"))


@router.get("/settings", response_class=HTMLResponse)
async def settings_page(request: Request) -> HTMLResponse:
    return templates.TemplateResponse("settings.html", _context(request, page="settings", title="Настройки"))


@router.get("/offline", response_class=HTMLResponse)
async def offline(request: Request) -> HTMLResponse:
    return templates.TemplateResponse("offline.html", _context(request, page="offline", title="Нет интернета"))
