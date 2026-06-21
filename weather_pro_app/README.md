# Weather Pro — прогноз погоды

Профессиональная учебная реализация веб-приложения под мобильный дизайн-макет из Figma: главная страница прогноза, выбор города, настройки и экран ошибки «Нет интернета».

## Что реализовано

- FastAPI backend с разделением на роутеры, сервисы, схемы и утилиты.
- Получение погоды через Open-Meteo Forecast API.
- Поиск города через Open-Meteo Geocoding API.
- Отображение текущей температуры, влажности и скорости ветра.
- Прогноз на 7 дней вперед.
- Выбор города пользователем и сохранение последних городов в `localStorage`.
- Переключение единиц температуры: °C / °F.
- Обработка отсутствия интернета и отдельный экран `/offline`.
- Адаптивная мобильная верстка в стиле Figma: glassmorphism, day/night background, bottom navigation.

## Структура проекта

```text
weather_pro_app/
├── main.py
├── requirements.txt
├── app/
│   ├── config.py
│   ├── schemas.py
│   ├── routers/
│   │   ├── api.py
│   │   └── pages.py
│   ├── services/
│   │   └── weather_service.py
│   └── utils/
│       └── weather_codes.py
├── templates/
│   ├── base.html
│   ├── home.html
│   ├── search.html
│   ├── settings.html
│   ├── offline.html
│   └── partials/
│       └── nav.html
└── static/
    ├── css/
    │   └── styles.css
    └── js/
        └── app.js
```

## Запуск

```bash
python -m venv .venv
```

### Windows

```bash
.venv\Scripts\activate
```

### macOS / Linux

```bash
source .venv/bin/activate
```

### Установка и старт сервера

```bash
pip install -r requirements.txt
uvicorn main:app --reload
```

Откройте в браузере:

```text
http://127.0.0.1:8000
```

## Основные URL

- `/` — главный экран погоды.
- `/search` — поиск и выбор города.
- `/settings` — настройки.
- `/offline` — экран отсутствия интернета.
- `/api/weather?city=Москва&units=metric` — JSON-прогноз.
- `/api/search?q=Москва` — JSON-поиск города.

## Что показать в отчете по практике

1. Скриншоты страниц: главная, поиск, настройки, нет интернета.
2. Ссылку на GitHub-репозиторий и ветку по фамилии.
3. Описание структуры проекта.
4. Краткое объяснение, как frontend получает данные от backend.
5. Чек-лист тестирования: Chrome DevTools mobile mode, отключение интернета, поиск нескольких городов, переключение °C/°F.
