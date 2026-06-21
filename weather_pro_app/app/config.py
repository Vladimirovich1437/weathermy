from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    """Runtime settings for the application.

    The project intentionally uses Open-Meteo, because it does not require an API key
    for educational/non-commercial usage and is convenient for student practice.
    """

    app_name: str = "Weather Pro"
    app_version: str = "0.0"
    default_city: str = "Москва"
    request_timeout_seconds: float = 8.0
    weather_cache_ttl_seconds: int = 300
    geocoding_api_url: str = "https://geocoding-api.open-meteo.com/v1/search"
    forecast_api_url: str = "https://api.open-meteo.com/v1/forecast"


settings = Settings()
