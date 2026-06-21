const STORAGE = {
  city: "weatherPro:lastCity",
  units: "weatherPro:units",
  recent: "weatherPro:recentCities",
  notifications: "weatherPro:notifications"
};

const DEFAULT_RECENT = [
  { name: "Москва", displayName: "Москва", icon: "☁️", temperature: 15, country: "Россия" },
  { name: "Лондон", displayName: "Лондон", icon: "🌧️", temperature: 18, country: "Великобритания" },
  { name: "Дубай", displayName: "Дубай", icon: "☀️", temperature: 29, country: "ОАЭ" },
  { name: "Нью-Йорк", displayName: "Нью-Йорк", icon: "☁️", temperature: 23, country: "США" }
];

const appConfig = window.WEATHER_APP || { page: "home", defaultCity: "Москва", version: "0.0" };
const phoneShell = document.querySelector(".phone-shell");

let lastWeatherPayload = null;

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page || appConfig.page;
  applySavedScene();
  renderStatusTime();
  registerGlobalNetworkHandlers();

  if (page === "home") initHomePage();
  if (page === "search") initSearchPage();
  if (page === "settings") initSettingsPage();
  if (page === "offline") initOfflinePage();
});

function getUnits() {
  return localStorage.getItem(STORAGE.units) || "metric";
}

function setUnits(units) {
  localStorage.setItem(STORAGE.units, units === "imperial" ? "imperial" : "metric");
}

function getLastCity() {
  return localStorage.getItem(STORAGE.city) || appConfig.defaultCity || "Москва";
}

function setLastCity(city) {
  if (!city) return;
  localStorage.setItem(STORAGE.city, city);
}

function getRecentCities() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE.recent) || "[]");
    return Array.isArray(raw) && raw.length ? raw : DEFAULT_RECENT;
  } catch {
    return DEFAULT_RECENT;
  }
}

function saveRecentCity(city) {
  const normalized = {
    name: city.name,
    displayName: city.displayName || city.display_name || city.name,
    country: city.country || "",
    icon: city.icon || "☁️",
    temperature: Number.isFinite(Number(city.temperature)) ? Math.round(Number(city.temperature)) : null
  };

  const existing = getRecentCities().filter((item) => item.name.toLowerCase() !== normalized.name.toLowerCase());
  localStorage.setItem(STORAGE.recent, JSON.stringify([normalized, ...existing].slice(0, 6)));
}

function applySavedScene() {
  const savedScene = sessionStorage.getItem("weatherPro:scene");
  if (phoneShell && savedScene) phoneShell.dataset.scene = savedScene;
}

function setScene(isDay) {
  const scene = isDay ? "day" : "night";
  if (phoneShell) phoneShell.dataset.scene = scene;
  sessionStorage.setItem("weatherPro:scene", scene);
}

function registerGlobalNetworkHandlers() {
  window.addEventListener("offline", () => {
    if (document.body.dataset.page !== "offline") window.location.href = "/offline";
  });
}

function renderStatusTime() {
  const statusTime = document.getElementById("statusTime");
  if (!statusTime) return;

  const update = () => {
    statusTime.textContent = new Intl.DateTimeFormat("ru-RU", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date());
  };

  update();
  window.setInterval(update, 30_000);
}

async function fetchJson(url) {
  if (!navigator.onLine) throw new Error("Нет интернета");

  const response = await fetch(url, { headers: { Accept: "application/json" } });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = payload.detail || "Не удалось получить данные.";
    throw new Error(detail);
  }

  return payload;
}

function formatTemperature(value, unit = "°C") {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "--°";
  return `${Math.round(Number(value))}°`;
}

function formatTemperatureShort(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return "--";
  return `${Math.round(Number(value))}°`;
}

function formatTemperatureRange(min, max) {
  const maxValue = max === null || max === undefined ? "--" : Math.round(Number(max));
  const minValue = min === null || min === undefined ? "--" : Math.round(Number(min));
  return `${maxValue}/${minValue}`;
}

function setMessage(element, text) {
  if (element) element.textContent = text || "";
}

function initHomePage() {
  loadWeather(getLastCity());
}

async function loadWeather(city) {
  const message = document.getElementById("messageBox");
  setMessage(message, "");

  try {
    const query = new URLSearchParams({ city, units: getUnits() });
    const data = await fetchJson(`/api/weather?${query.toString()}`);
    lastWeatherPayload = data;
    renderWeather(data);
    setLastCity(data.current.city);
    saveRecentCity({
      name: data.current.city,
      displayName: data.location.display_name,
      country: data.current.country,
      temperature: data.current.temperature,
      icon: data.current.icon
    });
  } catch (error) {
    if (!navigator.onLine || error.message === "Нет интернета") {
      window.location.href = "/offline";
      return;
    }
    setMessage(message, error.message);
  }
}

function renderWeather(data) {
  setScene(Boolean(data.current.is_day));

  const cityName = document.getElementById("cityName");
  const countryName = document.getElementById("countryName");
  const currentTemp = document.getElementById("currentTemp");
  const currentIcon = document.getElementById("currentIcon");
  const conditionText = document.getElementById("conditionText");
  const heroRange = document.getElementById("heroRange");
  const weatherSummary = document.getElementById("weatherSummary");
  const humidityValue = document.getElementById("humidityValue");
  const windValue = document.getElementById("windValue");
  const windUnit = document.getElementById("windUnit");
  const feelsLikeValue = document.getElementById("feelsLikeValue");

  const today = data.forecast?.[0];

  if (cityName) cityName.textContent = data.current.city;
  if (countryName) countryName.textContent = normalizeCountry(data.current.country);
  if (currentTemp) currentTemp.textContent = formatTemperature(data.current.temperature, data.current.temperature_unit);
  if (currentIcon) currentIcon.innerHTML = weatherGlyph(data.current.weather_code, data.current.is_day, "hero");
  if (conditionText) conditionText.textContent = data.current.condition;
  if (heroRange && today) {
    heroRange.textContent = `Макс.: ${formatTemperatureShort(today.temperature_max)}, мин.: ${formatTemperatureShort(today.temperature_min)}`;
  }
  if (weatherSummary) weatherSummary.textContent = buildSummary(data);
  if (humidityValue) humidityValue.textContent = data.current.humidity === null ? "--%" : `${data.current.humidity}%`;
  if (windValue) windValue.textContent = data.current.wind_speed === null ? "--" : Math.round(data.current.wind_speed);
  if (windUnit) windUnit.textContent = data.current.wind_speed_unit || "км/ч";
  if (feelsLikeValue) feelsLikeValue.textContent = formatTemperature(data.current.apparent_temperature ?? data.current.temperature, data.current.temperature_unit);

  renderHourly(data);
  renderDaily(data);
}

function normalizeCountry(country) {
  if (!country) return "";
  const map = { "Russia": "Россия", "Russian Federation": "Россия" };
  return map[country] || country;
}

function buildSummary(data) {
  const condition = String(data.current.condition || "погода").toLowerCase();
  const wind = data.current.wind_speed === null || data.current.wind_speed === undefined
    ? "умеренный ветер"
    : `ветер до ${Math.round(data.current.wind_speed)} ${data.current.wind_speed_unit || "км/ч"}`;

  const nextCloudyHour = (data.hourly || []).find((item) => [2, 3, 45, 48, 51, 53, 55, 61, 63, 65, 80, 81, 82].includes(Number(item.weather_code)));
  const timePart = nextCloudyHour && nextCloudyHour.label !== "Сейчас" ? ` около ${nextCloudyHour.label}:00` : "";

  return `Ожидается ${condition}${timePart}. ${capitalizeFirst(wind)}.`;
}

function capitalizeFirst(value) {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

function renderHourly(data) {
  const hourlyScroller = document.getElementById("hourlyScroller");
  if (!hourlyScroller) return;

  let hourly = Array.isArray(data.hourly) && data.hourly.length ? data.hourly : synthesizeHourly(data);
  hourly = hourly.slice(0, 12);

  hourlyScroller.innerHTML = hourly.map((item, index) => `
    <article class="hourly-item" title="${escapeHtml(item.condition || "")}">
      <span class="hourly-time">${escapeHtml(item.label || (index === 0 ? "Сейчас" : "--"))}</span>
      <span class="hourly-icon" aria-hidden="true">${weatherGlyph(item.weather_code, item.is_day, "small")}</span>
      <span class="hourly-pop">${formatPop(item.precipitation_probability)}</span>
      <strong class="hourly-temp">${formatTemperature(item.temperature, data.current.temperature_unit)}</strong>
    </article>
  `).join("");
}

function synthesizeHourly(data) {
  const current = data.current;
  const base = Number(current.temperature) || 0;
  const now = new Date();

  return Array.from({ length: 8 }, (_, index) => {
    const hour = new Date(now.getTime() + index * 60 * 60 * 1000);
    return {
      label: index === 0 ? "Сейчас" : String(hour.getHours()).padStart(2, "0"),
      weather_code: current.weather_code,
      condition: current.condition,
      temperature: base + Math.round(Math.sin(index / 2) * 2),
      precipitation_probability: index === 0 ? data.forecast?.[0]?.precipitation_probability : null,
      is_day: current.is_day
    };
  });
}

function formatPop(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value)) || Number(value) < 25) return "";
  return `${Math.round(Number(value))}%`;
}

function renderDaily(data) {
  const forecastList = document.getElementById("forecastList");
  if (!forecastList) return;

  let forecast = Array.isArray(data.forecast) ? data.forecast : [];
  if (!forecast.length) {
    forecast = synthesizeDaily(data);
  }

  const temps = forecast
    .flatMap((item) => [item.temperature_min, item.temperature_max])
    .filter((value) => Number.isFinite(Number(value)));

  const globalMin = temps.length ? Math.min(...temps) : Number(data.current.temperature) - 3;
  const globalMax = temps.length ? Math.max(...temps) : Number(data.current.temperature) + 3;
  const spread = Math.max(1, globalMax - globalMin);
  const currentTemp = Number(data.current.temperature);

  forecastList.innerHTML = forecast.slice(0, 7).map((item, index) => {
    const min = Number(item.temperature_min);
    const max = Number(item.temperature_max);
    const left = Number.isFinite(min) ? ((min - globalMin) / spread) * 100 : 0;
    const right = Number.isFinite(max) ? ((max - globalMin) / spread) * 100 : 100;
    const width = Math.max(9, right - left);
    const dot = Number.isFinite(currentTemp) && index === 0 ? ((currentTemp - globalMin) / spread) * 100 : null;

    return `
      <article class="daily-row" title="${escapeHtml(item.condition)}">
        <span class="daily-day">${escapeHtml(item.weekday)}</span>
        <span class="daily-icon" aria-hidden="true">${weatherGlyph(item.weather_code, true, "small")}</span>
        <span class="daily-min">${formatTemperatureShort(item.temperature_min)}</span>
        <span class="temp-bar" aria-hidden="true">
          <span class="temp-bar__range" style="--bar-left: ${clamp(left, 0, 96).toFixed(1)}%; --bar-width: ${clamp(width, 8, 100).toFixed(1)}%;"></span>
          ${dot !== null ? `<span class="temp-bar__dot" style="--dot-left: ${clamp(dot, 0, 100).toFixed(1)}%;"></span>` : ""}
        </span>
        <span class="daily-max">${formatTemperatureShort(item.temperature_max)}</span>
      </article>
    `;
  }).join("");
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function synthesizeDaily(data) {
  const current = data.current || {};
  const base = Number(current.temperature) || 0;
  const weekdays = ["Сегодня", "Завтра", "Ср", "Чт", "Пт", "Сб", "Вс"];

  return Array.from({ length: 7 }, (_, index) => ({
    weekday: weekdays[index] || `День ${index + 1}`,
    condition: current.condition || "Погода",
    weather_code: current.weather_code ?? 2,
    temperature_min: Math.round(base - 5 + Math.sin(index) * 2),
    temperature_max: Math.round(base + 1 + Math.cos(index) * 3)
  }));
}

function weatherGlyph(code, isDay = true, size = "small") {
  const weatherCode = Number(code);
  const className = `weather-svg weather-svg--${size}`;

  if ([95, 96, 99].includes(weatherCode)) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><path class="cloud" d="M28 66h39a17 17 0 0 0 0-34 24 24 0 0 0-46 9A13 13 0 0 0 28 66Z"/><path class="bolt" d="M46 62 36 86l18-17h-9l11-20H43Z"/></svg>`;
  }

  if ([71, 73, 75, 77, 85, 86].includes(weatherCode)) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><path class="cloud" d="M28 62h39a17 17 0 0 0 0-34 24 24 0 0 0-46 9A13 13 0 0 0 28 62Z"/><path class="snow" d="M34 73h10m-5-5v10M55 78h10m-5-5v10"/></svg>`;
  }

  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(weatherCode)) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><path class="cloud" d="M28 58h39a17 17 0 0 0 0-34 24 24 0 0 0-46 9A13 13 0 0 0 28 58Z"/><path class="rain" d="M34 67 29 78M48 67 43 81M62 67 57 78"/></svg>`;
  }

  if ([45, 48].includes(weatherCode)) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><path class="cloud" d="M28 52h39a17 17 0 0 0 0-34 24 24 0 0 0-46 9A13 13 0 0 0 28 52Z"/><path class="fog-line" d="M20 66h58M28 78h42"/></svg>`;
  }

  if (weatherCode === 0) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><circle class="sun" cx="48" cy="48" r="18"/><path class="ray" d="M48 14v10M48 72v10M14 48h10M72 48h10M24 24l7 7M65 65l7 7M72 24l-7 7M31 65l-7 7"/></svg>`;
  }

  if ([1, 2].includes(weatherCode) && isDay) {
    return `<svg class="${className}" viewBox="0 0 96 96" role="img"><circle class="sun" cx="35" cy="35" r="15"/><path class="ray" d="M35 10v9M35 51v9M10 35h9M51 35h9M18 18l6 6M46 46l6 6M52 18l-6 6M24 46l-6 6"/><path class="cloud" d="M32 68h39a16 16 0 0 0 0-32 23 23 0 0 0-44 8A13 13 0 0 0 32 68Z"/></svg>`;
  }

  return `<svg class="${className}" viewBox="0 0 96 96" role="img"><path class="cloud" d="M28 64h39a17 17 0 0 0 0-34 24 24 0 0 0-46 9A13 13 0 0 0 28 64Z"/></svg>`;
}

function initSearchPage() {
  const input = document.getElementById("citySearch");
  const results = document.getElementById("cityResults");
  const hint = document.getElementById("searchHint");

  renderRecentCities(results);

  results?.addEventListener("click", (event) => {
    const button = event.target.closest(".city-card");
    if (!button) return;
    const city = button.dataset.city;
    if (!city) return;
    setLastCity(city);
    window.location.href = "/";
  });

  document.querySelectorAll(".quick-chip").forEach((button) => {
    button.addEventListener("click", () => {
      const city = button.dataset.city;
      if (!city) return;
      if (input) input.value = city;
      setLastCity(city);
      window.location.href = "/";
    });
  });

  const debouncedSearch = debounce(async () => {
    const query = input.value.trim();
    setMessage(hint, "");

    if (query.length < 2) {
      renderRecentCities(results);
      return;
    }

    try {
      results.innerHTML = `<div class="city-card loading-card"><span>Ищем город...</span><span class="city-weather">⌛</span></div>`;
      const data = await fetchJson(`/api/search?q=${encodeURIComponent(query)}&limit=6`);

      if (!data.length) {
        results.innerHTML = "";
        setMessage(hint, "Город не найден. Попробуй другое название.");
        return;
      }

      results.innerHTML = data.map((city) => cityButtonMarkup(city)).join("");
    } catch (error) {
      if (!navigator.onLine || error.message === "Нет интернета") {
        window.location.href = "/offline";
        return;
      }
      renderRecentCities(results);
      setMessage(hint, error.message);
    }
  }, 280);

  input?.addEventListener("input", debouncedSearch);

  // UX: поле поиска всегда видно и готово к работе.
  if (input && window.innerWidth > 700) {
    window.setTimeout(() => input.focus(), 150);
  }
}

function renderRecentCities(container) {
  if (!container) return;
  container.innerHTML = getRecentCities().map((city) => `
    <button class="city-card" data-city="${escapeHtml(city.name)}">
      <span>${escapeHtml(city.displayName || city.name)}</span>
      <span class="city-weather"><span aria-hidden="true">${city.icon || "☁️"}</span> ${city.temperature === null || city.temperature === undefined ? "" : `${Math.round(city.temperature)}°`}</span>
    </button>
  `).join("");
}

function cityButtonMarkup(city) {
  return `
    <button class="city-card" data-city="${escapeHtml(city.name)}">
      <span>${escapeHtml(city.display_name || city.name)}</span>
      <span class="city-weather"><span aria-hidden="true">📍</span></span>
    </button>
  `;
}

function initSettingsPage() {
  const currentUnits = getUnits();
  const segments = [...document.querySelectorAll(".segment")];
  const notificationsToggle = document.getElementById("notificationsToggle");
  const message = document.getElementById("settingsMessage");
  const notifications = localStorage.getItem(STORAGE.notifications) !== "off";

  segments.forEach((segment) => {
    segment.classList.toggle("is-active", segment.dataset.unit === currentUnits);
    segment.addEventListener("click", () => {
      setUnits(segment.dataset.unit);
      segments.forEach((item) => item.classList.toggle("is-active", item === segment));
      setMessage(message, segment.dataset.unit === "imperial" ? "Температура переключена на °F." : "Температура переключена на °C.");

      if (lastWeatherPayload) {
        loadWeather(getLastCity());
      }
    });
  });

  if (notificationsToggle) {
    notificationsToggle.classList.toggle("is-on", notifications);
    notificationsToggle.setAttribute("aria-pressed", String(notifications));
    notificationsToggle.addEventListener("click", () => {
      const next = !notificationsToggle.classList.contains("is-on");
      notificationsToggle.classList.toggle("is-on", next);
      notificationsToggle.setAttribute("aria-pressed", String(next));
      localStorage.setItem(STORAGE.notifications, next ? "on" : "off");
      setMessage(message, next ? "Уведомления включены." : "Уведомления отключены.");
    });
  }

  document.querySelectorAll(".info-button").forEach((button) => {
    button.addEventListener("click", () => setMessage(message, button.dataset.info || ""));
  });
}

function initOfflinePage() {
  const retryButton = document.getElementById("retryButton");
  retryButton?.addEventListener("click", async () => {
    try {
      await fetchJson("/api/health");
      window.location.href = "/";
    } catch {
      retryButton.textContent = "Еще раз";
    }
  });
}

function debounce(callback, delay = 250) {
  let timerId;
  return (...args) => {
    window.clearTimeout(timerId);
    timerId = window.setTimeout(() => callback(...args), delay);
  };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
