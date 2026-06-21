from __future__ import annotations

from pydantic import BaseModel, Field


class CitySearchItem(BaseModel):
    name: str
    country: str | None = None
    admin1: str | None = None
    latitude: float
    longitude: float
    display_name: str


class CurrentWeather(BaseModel):
    city: str
    country: str | None = None
    temperature: float
    temperature_unit: str
    apparent_temperature: float | None = None
    humidity: int | None = None
    humidity_unit: str = "%"
    wind_speed: float | None = None
    wind_speed_unit: str = "km/h"
    pressure_msl: float | None = None
    cloud_cover: int | None = None
    weather_code: int | None = None
    condition: str
    icon: str
    is_day: bool = True
    measured_at: str | None = None


class HourlyForecastItem(BaseModel):
    time: str
    label: str
    weather_code: int | None = None
    condition: str
    icon: str
    temperature: float | None = None
    precipitation_probability: int | None = None
    is_day: bool = True


class DailyForecastItem(BaseModel):
    date: str
    weekday: str
    weather_code: int | None = None
    condition: str
    icon: str
    temperature_max: float | None = None
    temperature_min: float | None = None
    precipitation_probability: int | None = None
    wind_speed_max: float | None = None


class WeatherPayload(BaseModel):
    location: CitySearchItem
    current: CurrentWeather
    hourly: list[HourlyForecastItem] = Field(default_factory=list)
    forecast: list[DailyForecastItem] = Field(default_factory=list)


class ErrorPayload(BaseModel):
    detail: str
