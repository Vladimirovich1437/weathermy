from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class WeatherCondition:
    code: int
    title: str
    icon: str


# WMO weather interpretation codes used by Open-Meteo.
WEATHER_CODES: dict[int, WeatherCondition] = {
    0: WeatherCondition(0, "Ясно", "☀️"),
    1: WeatherCondition(1, "В основном ясно", "🌤️"),
    2: WeatherCondition(2, "Переменная облачность", "⛅"),
    3: WeatherCondition(3, "Пасмурно", "☁️"),
    45: WeatherCondition(45, "Туман", "🌫️"),
    48: WeatherCondition(48, "Изморозь", "🌫️"),
    51: WeatherCondition(51, "Морось", "🌦️"),
    53: WeatherCondition(53, "Морось", "🌦️"),
    55: WeatherCondition(55, "Сильная морось", "🌧️"),
    56: WeatherCondition(56, "Ледяная морось", "🌧️"),
    57: WeatherCondition(57, "Ледяная морось", "🌧️"),
    61: WeatherCondition(61, "Небольшой дождь", "🌧️"),
    63: WeatherCondition(63, "Дождь", "🌧️"),
    65: WeatherCondition(65, "Сильный дождь", "🌧️"),
    66: WeatherCondition(66, "Ледяной дождь", "🌧️"),
    67: WeatherCondition(67, "Ледяной дождь", "🌧️"),
    71: WeatherCondition(71, "Небольшой снег", "🌨️"),
    73: WeatherCondition(73, "Снег", "🌨️"),
    75: WeatherCondition(75, "Сильный снег", "❄️"),
    77: WeatherCondition(77, "Снежные зерна", "❄️"),
    80: WeatherCondition(80, "Ливень", "🌦️"),
    81: WeatherCondition(81, "Ливень", "🌧️"),
    82: WeatherCondition(82, "Сильный ливень", "⛈️"),
    85: WeatherCondition(85, "Снегопад", "🌨️"),
    86: WeatherCondition(86, "Сильный снегопад", "❄️"),
    95: WeatherCondition(95, "Гроза", "⛈️"),
    96: WeatherCondition(96, "Гроза с градом", "⛈️"),
    99: WeatherCondition(99, "Сильная гроза", "⛈️"),
}


def get_condition(code: int | None) -> WeatherCondition:
    """Return a safe condition object for a WMO weather code."""
    if code is None:
        return WeatherCondition(-1, "Нет данных", "—")
    return WEATHER_CODES.get(code, WeatherCondition(code, "Погодные условия", "☁️"))
