from __future__ import annotations

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.routers import api, pages

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Учебное приложение прогноза погоды с FastAPI, HTML, CSS и API Open-Meteo.",
)

app.mount("/static", StaticFiles(directory="static"), name="static")
app.include_router(pages.router)
app.include_router(api.router)
