from __future__ import annotations

from fastapi import APIRouter, HTTPException, Query, status

from app.config import settings
from app.schemas import CitySearchItem, WeatherPayload
from app.services.weather_service import CityNotFoundError, WeatherClientError, weather_service

router = APIRouter(prefix="/api", tags=["weather"])


@router.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "version": settings.app_version}


@router.get("/search", response_model=list[CitySearchItem])
async def search_city(
    q: str = Query(..., min_length=2, max_length=80),
    limit: int = Query(5, ge=1, le=10),
) -> list[CitySearchItem]:
    try:
        return await weather_service.search_city(q, limit=limit)
    except WeatherClientError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.get("/weather", response_model=WeatherPayload)
async def weather(
    city: str = Query(settings.default_city, min_length=2, max_length=80),
    units: str = Query("metric", pattern="^(metric|imperial)$"),
) -> WeatherPayload:
    try:
        return await weather_service.get_weather(city, units=units)
    except CityNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except WeatherClientError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

