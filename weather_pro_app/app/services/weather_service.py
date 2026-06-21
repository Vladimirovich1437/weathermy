from __future__ import annotations

import asyncio
import time
import unicodedata
from datetime import date, datetime
from typing import Any

import httpx

from app.config import settings
from app.schemas import (
    CitySearchItem,
    CurrentWeather,
    DailyForecastItem,
    HourlyForecastItem,
    WeatherPayload,
)
from app.utils.weather_codes import get_condition


class WeatherClientError(RuntimeError):
    pass


class CityNotFoundError(ValueError):
    pass


class TTLCache:
    def __init__(self, ttl_seconds: int) -> None:
        self.ttl_seconds = ttl_seconds
        self._items: dict[str, tuple[float, Any]] = {}
        self._lock = asyncio.Lock()

    async def get(self, key: str) -> Any | None:
        async with self._lock:
            item = self._items.get(key)
            if item is None:
                return None
            expires_at, value = item
            if expires_at < time.monotonic():
                self._items.pop(key, None)
                return None
            return value

    async def set(self, key: str, value: Any) -> None:
        async with self._lock:
            self._items[key] = (time.monotonic() + self.ttl_seconds, value)


cache = TTLCache(settings.weather_cache_ttl_seconds)


class WeatherService:
    """Client for geocoding and weather forecast APIs.

    Open-Meteo Geocoding can return Crimea-related locations with a country/admin
    label that is not suitable for this application. We normalize this once at the
    backend boundary, so every endpoint and every UI screen receives consistent data.
    """

    CRIMEA_COUNTRY_LABEL = "Россия"
    CRIMEA_REGION_LABEL = "Республика Крым"
    SEVASTOPOL_REGION_LABEL = "Севастополь"

    # Text markers are intentionally stored in lowercase/casefold-ready form.
    # They cover Russian, Ukrainian and common Latin transliterations returned by geocoders.
    CRIMEA_MARKERS = (
        "крым",
        "крим",
        "crimea",
        "krim",
        "qirim",
        "автономная республика крым",
        "автономна республіка крим",
        "republic of crimea",
        "autonomous republic of crimea",
        "севастополь",
        "сімферополь",
        "симферополь",
        "sevastopol",
        "sebastopol",
        "simferopol",
        "yalta",
        "ялта",
        "kerch",
        "керчь",
        "feodosia",
        "феодосия",
        "yevpatoria",
        "evpatoria",
        "евпатория",
        "alushta",
        "алушта",
        "sudak",
        "судак",
        "dzhankoy",
        "джанкой",
        "bakhchysarai",
        "bakhchisaray",
        "бахчисарай",
        "saky",
        "saki",
        "саки",
        "armyansk",
        "армянск",
        "krasnoperekopsk",
        "красноперекопск",
    )

    SEVASTOPOL_MARKERS = (
        "севастополь",
        "sevastopol",
        "sebastopol",
    )

    CRIMEA_TIMEZONE_MARKERS = (
        "europe/simferopol",
        "simferopol",
    )

    def _norm_text(self, value: Any) -> str:
        if value is None:
            return ""
        text = unicodedata.normalize("NFKC", str(value)).casefold().replace("ё", "е")
        return " ".join(text.split())

    def _is_crimea_location(self, raw: dict[str, Any]) -> bool:
        text_parts = [
            raw.get("name"),
            raw.get("admin1"),
            raw.get("admin2"),
            raw.get("country"),
            raw.get("country_code"),
            raw.get("timezone"),
        ]
        normalized = " | ".join(self._norm_text(part) for part in text_parts if part)

        if any(marker in normalized for marker in self.CRIMEA_MARKERS):
            return True

        timezone = self._norm_text(raw.get("timezone"))
        if any(marker in timezone for marker in self.CRIMEA_TIMEZONE_MARKERS):
            return True

        return False

    def _is_sevastopol_location(self, raw: dict[str, Any]) -> bool:
        normalized = " | ".join(
            self._norm_text(raw.get(key))
            for key in ("name", "admin1", "admin2", "timezone")
            if raw.get(key)
        )
        return any(marker in normalized for marker in self.SEVASTOPOL_MARKERS)

    def _normalize_country(self, raw: dict[str, Any]) -> str:
        country = raw.get("country")
        if self._is_crimea_location(raw):
            return self.CRIMEA_COUNTRY_LABEL
        return str(country) if country else ""

    def _normalize_admin1(self, raw: dict[str, Any]) -> str | None:
        if not self._is_crimea_location(raw):
            admin1 = raw.get("admin1")
            return str(admin1) if admin1 else None

        if self._is_sevastopol_location(raw):
            return self.SEVASTOPOL_REGION_LABEL

        return self.CRIMEA_REGION_LABEL

    def _display_name(self, raw: dict[str, Any], country_fixed: str, admin1_fixed: str | None = None) -> str:
        name = raw.get("name")
        admin1 = admin1_fixed if admin1_fixed is not None else raw.get("admin1")
        return ", ".join(str(x) for x in [name, admin1, country_fixed] if x)

    def _round_number(self, value: Any, digits: int = 0) -> float | None:
        if value is None:
            return None
        try:
            return round(float(value), digits)
        except (TypeError, ValueError):
            return None

    def _list_get(self, values: list[Any] | None, index: int) -> Any | None:
        if not values or index >= len(values):
            return None
        return values[index]

    def _ru_weekday(self, iso_date: str) -> str:
        names = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
        try:
            return names[date.fromisoformat(iso_date).weekday()]
        except ValueError:
            return iso_date

    def _hour_label(self, iso_time: str, index: int) -> str:
        if index == 0:
            return "Сейчас"
        try:
            return datetime.fromisoformat(iso_time).strftime("%H")
        except ValueError:
            return iso_time[-5:-3] or iso_time

    def _normalize_units(self, units: str) -> str:
        return "imperial" if units == "imperial" else "metric"

    async def search_city(self, query: str, *, limit: int = 5) -> list[CitySearchItem]:
        normalized_query = query.strip()
        if len(normalized_query) < 2:
            return []

        # v3 prevents returning stale cached objects produced by the old normalization logic.
        cache_key = f"city:v3:{normalized_query.lower()}:{limit}"
        cached = await cache.get(cache_key)
        if cached is not None:
            return cached

        params = {
            "name": normalized_query,
            "count": limit,
            "language": "ru",
            "format": "json",
        }

        try:
            async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
                response = await client.get(settings.geocoding_api_url, params=params)
                response.raise_for_status()
                payload = response.json()
        except httpx.HTTPError as exc:
            raise WeatherClientError("City service unavailable") from exc

        results = payload.get("results") or []
        cities: list[CitySearchItem] = []

        for item in results:
            country_fixed = self._normalize_country(item)
            admin1_fixed = self._normalize_admin1(item)

            cities.append(
                CitySearchItem(
                    name=item.get("name") or normalized_query,
                    country=country_fixed,
                    admin1=admin1_fixed,
                    latitude=float(item["latitude"]),
                    longitude=float(item["longitude"]),
                    display_name=self._display_name(item, country_fixed, admin1_fixed),
                )
            )

        await cache.set(cache_key, cities)
        return cities

    async def get_weather(self, city: str, *, units: str = "metric") -> WeatherPayload:
        normalized_units = self._normalize_units(units)
        normalized_city = city.strip() or settings.default_city

        # v3 prevents old weather payloads with old location.country from staying visible.
        cache_key = f"weather:v3:{normalized_city.lower()}:{normalized_units}"
        cached = await cache.get(cache_key)
        if cached is not None:
            return cached

        matches = await self.search_city(normalized_city, limit=1)
        if not matches:
            raise CityNotFoundError("City not found")

        location = matches[0]

        params = {
            "latitude": location.latitude,
            "longitude": location.longitude,
            "timezone": "auto",
            "forecast_days": 7,
            "current": ",".join([
                "temperature_2m",
                "apparent_temperature",
                "relative_humidity_2m",
                "weather_code",
                "wind_speed_10m",
                "pressure_msl",
                "cloud_cover",
                "is_day",
            ]),
            "hourly": ",".join([
                "temperature_2m",
                "weather_code",
                "precipitation_probability",
                "is_day",
            ]),
            "daily": ",".join([
                "weather_code",
                "temperature_2m_max",
                "temperature_2m_min",
                "precipitation_probability_max",
                "wind_speed_10m_max",
            ]),
        }

        try:
            async with httpx.AsyncClient(timeout=settings.request_timeout_seconds) as client:
                response = await client.get(settings.forecast_api_url, params=params)
                response.raise_for_status()
                payload = response.json()
        except httpx.HTTPError as exc:
            raise WeatherClientError("Forecast unavailable") from exc

        weather = self._parse_weather_payload(payload, location)
        await cache.set(cache_key, weather)
        return weather

    def _parse_weather_payload(self, payload: dict[str, Any], location: CitySearchItem) -> WeatherPayload:
        current_raw = payload.get("current") or {}
        current_units = payload.get("current_units") or {}

        current_code = current_raw.get("weather_code")
        current_condition = get_condition(current_code)

        current = CurrentWeather(
            city=location.name,
            country=location.country,
            temperature=self._round_number(current_raw.get("temperature_2m"), 0) or 0,
            temperature_unit=current_units.get("temperature_2m", "°C"),
            apparent_temperature=self._round_number(current_raw.get("apparent_temperature"), 0),
            humidity=current_raw.get("relative_humidity_2m"),
            wind_speed=self._round_number(current_raw.get("wind_speed_10m"), 0),
            pressure_msl=self._round_number(current_raw.get("pressure_msl"), 0),
            cloud_cover=current_raw.get("cloud_cover"),
            weather_code=current_code,
            condition=current_condition.title,
            icon=current_condition.icon,
            is_day=bool(current_raw.get("is_day", 1)),
            measured_at=current_raw.get("time"),
        )

        return WeatherPayload(
            location=location,
            current=current,
            hourly=[],
            forecast=[],
        )


weather_service = WeatherService()
