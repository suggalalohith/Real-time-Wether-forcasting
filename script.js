const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const REVERSE_GEO_URL = "https://geocoding-api.open-meteo.com/v1/reverse";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const AIR_QUALITY_URL = "https://air-quality-api.open-meteo.com/v1/air-quality";

const WORLD_CITIES = [
  { name: "London", lat: 51.5074, lon: -0.1278, countryCode: "GB" },
  { name: "New York", lat: 40.7128, lon: -74.006, countryCode: "US" },
  { name: "Tokyo", lat: 35.6762, lon: 139.6503, countryCode: "JP" },
  { name: "Sydney", lat: -33.8688, lon: 151.2093, countryCode: "AU" },
  { name: "Paris", lat: 48.8566, lon: 2.3522, countryCode: "FR" },
  { name: "Mumbai", lat: 19.076, lon: 72.8777, countryCode: "IN" },
  { name: "Singapore", lat: 1.3521, lon: 103.8198, countryCode: "SG" },
  { name: "Dubai", lat: 25.2048, lon: 55.2708, countryCode: "AE" },
  { name: "São Paulo", lat: -23.5505, lon: -46.6333, countryCode: "BR" },
  { name: "Cairo", lat: 30.0444, lon: 31.2357, countryCode: "EG" },
  { name: "Moscow", lat: 55.7558, lon: 37.6173, countryCode: "RU" },
  { name: "Nairobi", lat: -1.2921, lon: 36.8219, countryCode: "KE" },
  { name: "Los Angeles", lat: 34.0522, lon: -118.2437, countryCode: "US" },
  { name: "Mexico City", lat: 19.4326, lon: -99.1332, countryCode: "MX" },
  { name: "Rio de Janeiro", lat: -22.9068, lon: -43.1729, countryCode: "BR" },
  { name: "Bangkok", lat: 13.7563, lon: 100.5018, countryCode: "TH" },
  { name: "Berlin", lat: 52.52, lon: 13.405, countryCode: "DE" },
  { name: "Johannesburg", lat: -26.2041, lon: 28.0473, countryCode: "ZA" },
  { name: "Toronto", lat: 43.6532, lon: -79.3832, countryCode: "CA" },
  { name: "Seoul", lat: 37.5665, lon: 126.978, countryCode: "KR" },
];

const RADAR_CITIES = WORLD_CITIES.slice(0, 12);

const els = {
  cityInput: document.getElementById("cityInput"),
  btnSearch: document.getElementById("btnSearch"),
  btnLocate: document.getElementById("btnLocate"),
  btnThemeSidebar: document.getElementById("btnThemeSidebar"),
  sidebarScrollChart: document.getElementById("sidebarScrollChart"),
  sidebarScrollMap: document.getElementById("sidebarScrollMap"),
  loader: document.getElementById("loader"),
  errorMsg: document.getElementById("errorMsg"),
  weatherBox: document.getElementById("weatherBox"),
  heroPanel: document.getElementById("heroPanel"),
  forecast: document.getElementById("forecast"),
  chartCanvas: document.getElementById("tempChart"),
  insightValue: document.getElementById("insightValue"),
  insightHint: document.getElementById("insightHint"),
  insightSpark: document.getElementById("insightSpark"),
  mapLoading: document.getElementById("mapLoading"),
  radarUI: document.getElementById("radarUI"),
  radarPlay: document.getElementById("radarPlay"),
  radarSlider: document.getElementById("radarSlider"),
  radarTimeLabel: document.getElementById("radarTimeLabel"),
  airValue: document.getElementById("airValue"),
  airHint: document.getElementById("airHint"),
  airPm25: document.getElementById("airPm25"),
  airOzone: document.getElementById("airOzone"),
};

let chartInstance = null;
let weatherMap = null;
let mapTileLayer = null;
let mapMarkersLayer = null;
let mapMarkersLoaded = false;
let loaderWatchdogId = null;
let loaderIsOn = false;
let radarPlayTimer = null;
let radarPlaying = false;
let radarTimes = [];
let radarByCity = new Map(); 
let radarMarkers = new Map();
let mapPointLayer = null;
let lastMapClickTs = 0;
let mapClickMarker = null;
let userLocationLayer = null;
let userLocationMarker = null;

function wmoToOwmIcon(code, isDay = true) {
  const s = isDay ? "d" : "n";
  if (code === 0) return `01${s}`;
  if (code === 1) return `02${s}`;
  if (code === 2) return `03${s}`;
  if (code === 3) return `04${s}`;
  if (code === 45 || code === 48) return `50${s}`;
  if (code >= 51 && code <= 57) return `09${s}`;
  if (code >= 61 && code <= 67) return `10${s}`;
  if (code >= 71 && code <= 77) return `13${s}`;
  if (code >= 80 && code <= 82) return `09${s}`;
  if (code >= 85 && code <= 86) return `13${s}`;
  if (code >= 95 && code <= 99) return `11${s}`;
  return `03${s}`;
}

function owmIconUrl(icon, size = "2x") {
  return `https://openweathermap.org/img/wn/${icon}@${size}.png`;
}

function wmoDescription(code) {
  const d = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Rime fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    56: "Freezing drizzle",
    57: "Freezing drizzle",
    61: "Slight rain",
    63: "Rain",
    65: "Heavy rain",
    66: "Freezing rain",
    67: "Freezing rain",
    71: "Snow fall",
    73: "Snow fall",
    75: "Heavy snow",
    77: "Snow grains",
    80: "Rain showers",
    81: "Rain showers",
    82: "Violent rain",
    85: "Snow showers",
    86: "Heavy snow showers",
    95: "Thunderstorm",
    96: "Thunderstorm with hail",
    97: "Thunderstorm",
    99: "Thunderstorm with hail",
  };
  return d[code] || "Weather";
}

function wmoRadarCategory(code) {
  if ((code >= 56 && code <= 57) || (code >= 66 && code <= 67)) return "ice";
  if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) return "snow";
  if ((code >= 51 && code <= 57) || (code >= 61 && code <= 67) || (code >= 45 && code <= 48)) return "mix";
  if ((code >= 80 && code <= 82) || (code >= 95 && code <= 99) || (code >= 63 && code <= 65)) return "rain";
  return "rain";
}

function radarColorForCategory(category) {
  if (category === "snow") return "#60a5fa";
  if (category === "ice") return "#f472b6";
  if (category === "mix") return "#a78bfa";
  return "#38bdf8";
}

function categorizeUsAqi(aqi) {
  const v = Number(aqi);
  if (!Number.isFinite(v)) return { label: "—", color: "var(--text-muted)" };
  if (v <= 50) return { label: "Good", color: "#38bdf8" };
  if (v <= 100) return { label: "Moderate", color: "#fde047" };
  if (v <= 150) return { label: "Unhealthy (SG)", color: "#f59e0b" };
  if (v <= 200) return { label: "Unhealthy", color: "#fb7185" };
  if (v <= 300) return { label: "Very Unhealthy", color: "#f472b6" };
  return { label: "Hazardous", color: "#ef4444" };
}

function airQualityUrl(lat, lon) {
  const p = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "us_aqi,pm2_5,ozone",
    timezone: "auto",
  });
  return `${AIR_QUALITY_URL}?${p.toString()}`;
}

async function fetchAirQuality(lat, lon) {
  return fetchJson(airQualityUrl(lat, lon));
}

function renderAirQuality(air) {
  const cur = air?.current;
  const aqi = cur?.us_aqi;
  const pm25 = cur?.pm2_5;
  const ozone = cur?.ozone;

  if (!els.airValue || !els.airHint) return;

  if (!cur || aqi == null) {
    els.airValue.textContent = "—";
    els.airHint.textContent = "Air quality unavailable.";
    if (els.airPm25) els.airPm25.textContent = "—";
    if (els.airOzone) els.airOzone.textContent = "—";
    return;
  }

  const cat = categorizeUsAqi(aqi);
  els.airValue.textContent = `AQI ${Math.round(aqi)}`;
  els.airValue.style.color = cat.color;
  els.airHint.textContent = `${cat.label} · PM2.5 ${pm25 != null ? Number(pm25).toFixed(1) : "—"} µg/m³ · Ozone ${
    ozone != null ? Number(ozone).toFixed(0) : "—"
  }`;
  if (els.airPm25) els.airPm25.textContent = pm25 != null ? Number(pm25).toFixed(1) : "—";
  if (els.airOzone) els.airOzone.textContent = ozone != null ? Number(ozone).toFixed(0) : "—";
}

function markerIconHtmlForTemp(code, isDay, temp) {
  const iconId = wmoToOwmIcon(code, isDay);
  const iconUrl = owmIconUrl(iconId, "2x");
  return `
    <div class="weather-marker">
      <img src="${iconUrl}" alt="" width="22" height="22" />
      <span>${temp}°</span>
    </div>`;
}

async function handleMapPointWeather(latlng) {
  if (!mapPointLayer) return;

  const { lat, lng } = latlng;
  const latNum = Number(lat);
  const lonNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) return;

  if (mapClickMarker) {
    mapPointLayer.removeLayer(mapClickMarker);
    mapClickMarker = null;
  }

  mapClickMarker = L.marker([latNum, lonNum]).addTo(mapPointLayer);
  mapClickMarker.bindPopup("Loading weather…").openPopup();

  try {
    const data = await fetchWeatherSnapshot(latNum, lonNum);
    const cur = data.current;
    if (!cur) throw new Error("Weather unavailable");

    const code = cur.weather_code;
    const isDay = cur.is_day === 1;
    const temp = Math.round(cur.temperature_2m);
    const desc = wmoDescription(code);

    const labelPromise = reverseGeocode(latNum, lonNum).catch(() => null);
    const label = await labelPromise;
    const placeName = label?.name || "Selected location";
    const placeCountry = label?.country || "";
    const placeFull = placeCountry ? `${placeName}, ${placeCountry}` : placeName;

    const popupHtml = `
      <div class="map-popup">
        <p class="map-popup__title">${escapeHtml(placeFull)}</p>
        <p class="map-popup__temp">${temp}°C</p>
        <p class="map-popup__desc">${escapeHtml(desc)}</p>
        <p class="map-popup__hint">Click to load in dashboard</p>
      </div>`;

    const iconDiv = L.divIcon({
      className: "map-marker-icon",
      html: markerIconHtmlForTemp(code, isDay, temp),
      iconSize: [88, 32],
      iconAnchor: [44, 16],
      popupAnchor: [0, -12],
    });

    mapClickMarker.setIcon(iconDiv);
    mapClickMarker.setPopupContent(popupHtml);

    mapClickMarker.off("click");
    mapClickMarker.on("click", () => {
      els.cityInput.value = placeName;
      loadWeatherAt(latNum, lonNum, placeName, placeCountry);
      els.heroPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  } catch {
    mapClickMarker.setPopupContent("Weather unavailable. Try again.");
  }
}

function setUserLocationMarker(lat, lon, placeName, placeCountry, current) {
  if (!weatherMap) return;
  if (!userLocationLayer) userLocationLayer = L.layerGroup().addTo(weatherMap);
  if (userLocationMarker) userLocationLayer.removeLayer(userLocationMarker);

  const code = current.weather_code;
  const isDay = current.is_day === 1;
  const temp = Math.round(current.temperature_2m);
  const placeFull = placeCountry ? `${placeName}, ${placeCountry}` : placeName;

  const iconId = wmoToOwmIcon(code, isDay);
  const iconDiv = L.divIcon({
    className: "map-marker-icon",
    html: `
      <div class="weather-marker">
        <img src="${owmIconUrl(iconId, "2x")}" alt="" width="22" height="22" />
        <span>${temp}°</span>
      </div>`,
    iconSize: [88, 32],
    iconAnchor: [44, 16],
    popupAnchor: [0, -12],
  });

  userLocationMarker = L.marker([lat, lon], { icon: iconDiv }).addTo(userLocationLayer);
  userLocationMarker.bindPopup(
    `<div class="map-popup">
      <p class="map-popup__title">${escapeHtml(placeFull)}</p>
      <p class="map-popup__temp">${temp}°C</p>
      <p class="map-popup__desc">${escapeHtml(wmoDescription(code))}</p>
      <p class="map-popup__hint">Your current location</p>
    </div>`,
    { maxWidth: 260, className: "weather-popup" }
  );
}

function setWeatherBackgroundFromWmo(code) {
  const targets = [document.body, els.weatherBox].filter(Boolean);
  targets.forEach((t) => {
    t.classList.remove(
      "weather-bg--clear",
      "weather-bg--clouds",
      "weather-bg--rain",
      "weather-bg--snow",
      "weather-bg--drizzle",
      "weather-bg--thunder"
    );
  });

  const add = (...classes) => targets.forEach((t) => classes.forEach((c) => t.classList.add(c)));

  if (code === 0 || code === 1) add("weather-bg--clear");
  else if (code >= 95 && code <= 99) add("weather-bg--rain");
  else if (code >= 51 && code <= 67) add("weather-bg--rain");
  else if (code >= 80 && code <= 82) add("weather-bg--rain");
  else if ((code >= 71 && code <= 77) || (code >= 85 && code <= 86)) add("weather-bg--snow", "weather-bg--clouds");
  else if (code === 2 || code === 3) add("weather-bg--clouds");
  else if (code >= 45 && code <= 48) add("weather-bg--clouds");
  else add("weather-bg--clouds");
}

function showError(message) {
  els.errorMsg.textContent = message;
  els.errorMsg.hidden = false;
}

function hideError() {
  els.errorMsg.hidden = true;
  els.errorMsg.textContent = "";
}

function setLoading(isLoading) {
  if (!els.loader) return;
  loaderIsOn = isLoading;
  if (loaderWatchdogId) clearTimeout(loaderWatchdogId);

  if (isLoading) {
    els.loader.hidden = false;
    els.loader.style.display = "grid";
  } else {
    els.loader.hidden = true;
    els.loader.style.display = "none";
  }

  if (isLoading) {
    loaderWatchdogId = setTimeout(() => {
      if (!loaderIsOn) return;
      loaderIsOn = false;
      els.loader.hidden = true;
      els.loader.style.display = "none";
      showError("Request timed out. Please try again.");
    }, 18000);
  }
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeoutMs = 12000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const res = await fetch(url, { signal: controller.signal });
  const data = await res.json().catch(() => ({}));
  clearTimeout(timeoutId);
  if (!res.ok) throw new Error(data.reason || res.statusText || "Request failed");
  return data;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function formatDayLabel(isoDate) {
  const d = new Date(isoDate + "T12:00:00");
  const today = new Date();
  const isToday =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
  if (isToday) return "Today";
  return d.toLocaleDateString(undefined, { weekday: "short" });
}

function formatTimeIso(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function forecastUrl(lat, lon) {
  const p = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,sunrise,sunset,uv_index_max",
    timezone: "auto",
    forecast_days: "10",
    wind_speed_unit: "ms",
    temperature_unit: "celsius",
  });
  return `${FORECAST_URL}?${p.toString()}`;
}

function snapshotUrl(lat, lon) {
  const p = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,weather_code,is_day",
    wind_speed_unit: "ms",
    temperature_unit: "celsius",
  });
  return `${FORECAST_URL}?${p.toString()}`;
}

function radarHourlyUrl(lat, lon) {
  const p = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: "precipitation,weather_code",
    timezone: "auto",
    forecast_days: "1",
    models: "best_match",
    wind_speed_unit: "ms",
    temperature_unit: "celsius",
  });
  return `${FORECAST_URL}?${p.toString()}`;
}

async function fetchForecastBundle(lat, lon) {
  return fetchJson(forecastUrl(lat, lon));
}

async function fetchWeatherSnapshot(lat, lon) {
  return fetchJson(snapshotUrl(lat, lon));
}

async function reverseGeocode(lat, lon) {
  const url = `${REVERSE_GEO_URL}?${new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    language: "en",
  })}`;
  const data = await fetchJson(url);
  const r = data.results?.[0];
  if (!r) return null;
  return { name: r.name, country: r.country_code ?? "" };
}

function renderInsightCard(daily) {
  const uv = daily?.uv_index_max?.[0];
  const sr = daily?.sunrise?.[0];
  const ss = daily?.sunset?.[0];
  const uvText = uv != null && !Number.isNaN(Number(uv)) ? Number(uv).toFixed(1) : "—";
  els.insightValue.textContent = uvText !== "—" ? `UV ${uvText}` : "—";
  els.insightHint.textContent =
    sr && ss
      ? `Sunrise ${formatTimeIso(sr)} · Sunset ${formatTimeIso(ss)}`
      : "Sunrise & sunset appear when available for this location.";
  const maxes = daily?.temperature_2m_max || [];
  if (maxes.length < 2) {
    els.insightSpark.innerHTML = "";
    return;
  }
  const vals = maxes.slice(0, 10).map((v) => (v != null ? Number(v) : null)).filter((v) => v != null);
  const hi = Math.max(...vals);
  const lo = Math.min(...vals);
  const range = hi - lo || 1;
  els.insightSpark.innerHTML = vals
    .map(
      (v) =>
        `<span class="insight__bar" style="height:${Math.max(8, ((v - lo) / range) * 100)}%"></span>`
    )
    .join("");
}

function renderMainWeather(data, locationName, countryCode) {
  const cur = data.current;
  const code = cur.weather_code;
  const isDay = cur.is_day === 1;
  const icon = wmoToOwmIcon(code, isDay);
  const temp = Math.round(cur.temperature_2m);
  const feels =
    cur.apparent_temperature != null ? Math.round(cur.apparent_temperature) : temp;
  const humidity = Math.round(cur.relative_humidity_2m);
  const wind = cur.wind_speed_10m != null ? Number(cur.wind_speed_10m).toFixed(1) : "—";
  const dailyMin = data.daily?.temperature_2m_min?.[0];
  const dailyMax = data.daily?.temperature_2m_max?.[0];
  const uvToday = data.daily?.uv_index_max?.[0];
  const uvDisplay =
    uvToday != null && !Number.isNaN(Number(uvToday)) ? Number(uvToday).toFixed(1) : "—";

  const rangeHint =
    dailyMin != null && dailyMax != null
      ? `${Math.round(dailyMin)}° – ${Math.round(dailyMax)}°`
      : "";

  setWeatherBackgroundFromWmo(code);

  const place = countryCode ? `${locationName}, ${countryCode}` : locationName;

  els.weatherBox.innerHTML = `
    <div class="hero-weather__visual">
      <div class="hero-weather__glow" aria-hidden="true"></div>
      <div class="hero-weather__icon-wrap">
        <img class="hero-weather__icon" src="${owmIconUrl(icon, "4x")}" alt="${escapeHtml(wmoDescription(code))}" />
      </div>
      <div class="hero-weather__copy">
        <p class="hero-weather__location">${escapeHtml(place)}</p>
        <p class="hero-weather__condition">${escapeHtml(wmoDescription(code))}${rangeHint ? ` · ${escapeHtml(rangeHint)}` : ""}</p>
        <p class="hero-weather__temp">${temp}<span class="hero-weather__unit">°C</span></p>
      </div>
    </div>
    <div class="hero-weather__stats" role="group" aria-label="Current details">
      <div class="metric-box" aria-label="Humidity">
        <div class="metric-box__row">
          <span class="metric-box__dot stat-pill__dot--a" aria-hidden="true"></span>
          <span class="metric-box__label">Humidity</span>
        </div>
        <div class="metric-box__value">${humidity}%</div>
      </div>

      <div class="metric-box" aria-label="Wind">
        <div class="metric-box__row">
          <span class="metric-box__dot stat-pill__dot--b" aria-hidden="true"></span>
          <span class="metric-box__label">Wind</span>
        </div>
        <div class="metric-box__value">${wind} m/s</div>
      </div>

      <div class="metric-box" aria-label="Feels like">
        <div class="metric-box__row">
          <span class="metric-box__dot stat-pill__dot--c" aria-hidden="true"></span>
          <span class="metric-box__label">Feels</span>
        </div>
        <div class="metric-box__value">${feels}°</div>
      </div>

      <div class="metric-box" aria-label="UV index">
        <div class="metric-box__row">
          <span class="metric-box__dot stat-pill__dot--d" aria-hidden="true"></span>
          <span class="metric-box__label">UV</span>
        </div>
        <div class="metric-box__value">${escapeHtml(uvDisplay)}</div>
      </div>
    </div>
  `;

  renderInsightCard(data.daily);
}

function renderForecast10(daily) {
  const times = daily.time || [];
  const codes = daily.weather_code || [];
  const maxT = daily.temperature_2m_max || [];
  const minT = daily.temperature_2m_min || [];

  const nums = [];
  for (let i = 0; i < Math.min(10, times.length); i++) {
    if (minT[i] != null) nums.push(Number(minT[i]));
    if (maxT[i] != null) nums.push(Number(maxT[i]));
  }
  const globalMin = nums.length ? Math.min(...nums) : 0;
  const globalMax = nums.length ? Math.max(...nums) : 1;
  const gRange = globalMax - globalMin || 1;

  els.forecast.innerHTML = times
    .slice(0, 10)
    .map((iso, i) => {
      const code = codes[i] ?? 0;
      const hi = maxT[i] != null ? Math.round(maxT[i]) : null;
      const lo = minT[i] != null ? Math.round(minT[i]) : null;
      const label = formatDayLabel(iso);
      const icon = wmoToOwmIcon(code, true);
      const barWidth =
        hi != null && lo != null ? Math.max(6, ((hi - lo) / gRange) * 100) : 0;
      const barLeft =
        lo != null ? ((lo - globalMin) / gRange) * 100 : 0;

      const d = new Date(iso + "T12:00:00");
      const dateText = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
      return `
      <article class="forecast-card" style="--delay:${i}">
        <div class="forecast-card__top">
          <div>
            <p class="forecast-card__day">${escapeHtml(label)}</p>
            <p class="forecast-card__date">${escapeHtml(dateText)}</p>
          </div>
          <img class="forecast-card__icon" src="${owmIconUrl(icon)}" alt="" width="44" height="44" />
        </div>
        <p class="forecast-card__cond">${escapeHtml(wmoDescription(code))}</p>
        <div class="forecast-card__temps" aria-label="High and low temperatures">
          <span class="forecast-card__hi">${hi != null ? hi + "°" : "—"}</span>
          <span class="forecast-card__lo">${lo != null ? lo + "°" : "—"}</span>
        </div>
        <div class="forecast-card__bar" aria-hidden="true" title="${lo != null && hi != null ? `${lo}° – ${hi}°` : ""}">
          <span style="margin-left:${Math.max(0, Math.min(94, barLeft))}%; width:${Math.max(0, Math.min(100, barWidth))}%"></span>
        </div>
      </article>`;
    })
    .join("");
}

function destroyChart() {
  if (chartInstance) {
    chartInstance.destroy();
    chartInstance = null;
  }
}

function getAccentRgb() {
  const isLight = document.body.classList.contains("theme-light");
  return isLight ? "2, 132, 199" : "34, 211, 238";
}

function drawTempChart(labels, highs, lows) {
  if (typeof Chart === "undefined") {
    showError("Chart.js did not load (likely blocked by browser).");
    return;
  }
  destroyChart();
  const ctx = els.chartCanvas.getContext("2d");
  const isLight = document.body.classList.contains("theme-light");
  const gridColor = isLight ? "rgba(15,23,42,0.06)" : "rgba(255,255,255,0.06)";
  const textColor = isLight ? "#64748b" : "#94a3b8";
  const rgb = getAccentRgb();

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "High °C",
          data: highs,
          borderColor: "#fde047",
          backgroundColor: "rgba(253, 224, 71, 0.08)",
          fill: false,
          tension: 0.4,
          pointRadius: 3,
          pointHoverRadius: 5,
          borderWidth: 2.5,
        },
        {
          label: "Low °C",
          data: lows,
          borderColor: `rgb(${rgb})`,
          backgroundColor: `rgba(${rgb}, 0.06)`,
          fill: false,
          tension: 0.4,
          pointRadius: 3,
          pointHoverRadius: 5,
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: {
          display: true,
          position: "top",
          align: "end",
          labels: {
            color: textColor,
            font: { family: "'Inter', sans-serif", size: 11 },
            boxWidth: 10,
            padding: 12,
          },
        },
        tooltip: {
          backgroundColor: isLight ? "rgba(255,255,255,0.96)" : "rgba(15,23,42,0.94)",
          titleColor: isLight ? "#0f172a" : "#f1f5f9",
          bodyColor: isLight ? "#334155" : "#cbd5e1",
          borderColor: `rgba(${rgb}, 0.35)`,
          borderWidth: 1,
          padding: 12,
          cornerRadius: 12,
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: textColor, font: { family: "'Inter', sans-serif", size: 11 } },
        },
        y: {
          grid: { color: gridColor },
          ticks: {
            color: textColor,
            font: { family: "'Inter', sans-serif", size: 11 },
          },
        },
      },
    },
  });
}

function applyForecastAndChart(data) {
  const daily = data.daily;
  if (!daily?.time?.length) throw new Error("No forecast data");

  renderForecast10(daily);
  const times = daily.time.slice(0, 10);
  const labels = times.map((t) => formatDayLabel(t));
  const highs = (daily.temperature_2m_max || []).slice(0, 10).map((t) => (t != null ? Math.round(t) : null));
  const lows = (daily.temperature_2m_min || []).slice(0, 10).map((t) => (t != null ? Math.round(t) : null));
  drawTempChart(labels, highs, lows);
}

async function geocodeCity(name) {
  const url = `${GEO_URL}?${new URLSearchParams({ name: name.trim(), count: "1", language: "en" })}`;
  const data = await fetchJson(url);
  const r = data.results?.[0];
  if (!r) throw new Error("City not found. Try another spelling.");
  return {
    lat: r.latitude,
    lon: r.longitude,
    name: r.name,
    country: r.country_code ?? "",
  };
}

async function loadWeatherAt(lat, lon, label, countryCode) {
  hideError();
  setLoading(true);

  if (els.airValue) {
    els.airValue.textContent = "—";
    els.airValue.style.color = "";
  }
  if (els.airHint) els.airHint.textContent = "Loading air quality…";
  if (els.airPm25) els.airPm25.textContent = "—";
  if (els.airOzone) els.airOzone.textContent = "—";

  try {
    const airPromise = fetchAirQuality(lat, lon).catch(() => null);
    const data = await fetchForecastBundle(lat, lon);
    renderMainWeather(data, label, countryCode);
    applyForecastAndChart(data);

    airPromise.then((air) => {
      if (air) renderAirQuality(air);
      else renderAirQuality({ current: null });
    });

    return data;
  } catch (e) {
    showError(e.message || "Could not load weather.");
    els.forecast.innerHTML = "";
    destroyChart();
    els.insightValue.textContent = "—";
    els.insightHint.textContent = "—";
    els.insightSpark.innerHTML = "";
    return null;
  } finally {
    setLoading(false);
  }
}

async function getWeatherByCity(city) {
  const trimmed = city.trim();
  if (!trimmed) {
    showError("Please enter a city name.");
    return;
  }
  hideError();
  setLoading(true);
  try {
    const g = await geocodeCity(trimmed);
    els.cityInput.value = g.name;
    await loadWeatherAt(g.lat, g.lon, g.name, g.country);
  } catch (e) {
    setLoading(false);
    showError(e.message || "Could not find that city.");
    els.forecast.innerHTML = "";
    destroyChart();
  }
}

async function getWeatherByCoords(lat, lon) {
  let label = "Your location";
  let country = "";
  try {
    const rev = await reverseGeocode(lat, lon);
    if (rev) {
      label = rev.name;
      country = rev.country || "";
    }
  } catch {
  }
  const data = await loadWeatherAt(lat, lon, label, country);
  if (data?.current) {
    setUserLocationMarker(lat, lon, label, country, data.current);
    weatherMap?.setView([lat, lon], 4);
  }
}

function requestLocation() {
  if (!navigator.geolocation) {
    showError("Geolocation is not supported by this browser.");
    return;
  }
  hideError();
  setLoading(true);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      getWeatherByCoords(pos.coords.latitude, pos.coords.longitude);
    },
    (err) => {
      setLoading(false);
      const messages = {
        1: "Location access denied. Allow location or search by city.",
        2: "Location unavailable.",
        3: "Location request timed out.",
      };
      showError(messages[err.code] || "Could not get your location.");
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 }
  );
}


function createBaseTileLayer() {
  const isLight = document.body.classList.contains("theme-light");
  const url = isLight
    ? "https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
    : "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
  return L.tileLayer(url, {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 19,
  });
}

function refreshMapBasemap() {
  if (!weatherMap || !mapTileLayer) return;
  weatherMap.removeLayer(mapTileLayer);
  mapTileLayer = createBaseTileLayer();
  mapTileLayer.addTo(weatherMap);
  if (typeof mapTileLayer.bringToBack === "function") mapTileLayer.bringToBack();
}

async function loadMapMarkers(map) {
  if (els.mapLoading) {
    els.mapLoading.hidden = false;
    els.mapLoading.style.display = "grid";
  }

  if (mapMarkersLayer) {
    map.removeLayer(mapMarkersLayer);
    mapMarkersLayer = null;
  }
  mapMarkersLayer = L.layerGroup().addTo(map);

  radarTimes = [];
  radarByCity = new Map();
  radarMarkers = new Map();
  radarPlaying = false;
  if (radarPlayTimer) clearInterval(radarPlayTimer);
  radarPlayTimer = null;

  const cities = RADAR_CITIES;
  for (const city of cities) {
    const key = city.name;
    const circle = L.circleMarker([city.lat, city.lon], {
      radius: 3,
      weight: 1,
      color: "rgba(148,163,184,0.9)",
      fillColor: "rgba(56,189,248,0.0)",
      fillOpacity: 0.0,
      opacity: 0.9,
    });

    circle.bindPopup(
      `<div class="map-popup">
        <p class="map-popup__title">${escapeHtml(city.name)}</p>
        <p class="map-popup__desc">Click to load in dashboard</p>
      </div>`,
      { maxWidth: 260, className: "weather-popup" }
    );

    circle.on("click", () => {
      els.cityInput.value = city.name;
      loadWeatherAt(city.lat, city.lon, city.name, city.countryCode || "");
      els.heroPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    circle.addTo(mapMarkersLayer);
    radarMarkers.set(key, circle);
  }

  if (els.mapLoading) {
    els.mapLoading.hidden = true;
    els.mapLoading.style.display = "none";
  }

  if (els.radarUI) {
    els.radarUI.hidden = false;
    els.radarPlay.disabled = false;
    els.radarSlider.disabled = true;
    els.radarSlider.max = "0";
    els.radarSlider.value = "0";
    els.radarTimeLabel.textContent = "Loading…";
  }

  const setRadarStep = (idx) => {
    if (!radarTimes.length) return;
    const step = Math.max(0, Math.min(idx, radarTimes.length - 1));
    els.radarSlider.value = String(step);
    const iso = radarTimes[step];
    const t = iso ? new Date(iso) : null;
    els.radarTimeLabel.textContent = t ? t.toLocaleString(undefined, { hour: "numeric", minute: "2-digit" }) : "—";

    for (const city of cities) {
      const key = city.name;
      const circle = radarMarkers.get(key);
      const payload = radarByCity.get(key);
      if (!circle || !payload) continue;

      const precip = payload.precipitation?.[step] ?? 0;
      const code = payload.weather_code?.[step] ?? 0;
      const category = wmoRadarCategory(code);
      const color = radarColorForCategory(category);

      if (!precip || precip < 0.05) {
        circle.setStyle({
          radius: 3,
          color: "rgba(148,163,184,0.35)",
          fillOpacity: 0.0,
          fillColor: color,
          opacity: 0.6,
        });
        continue;
      }

      const intensity = Math.log10(1 + precip); 
      const radius = Math.max(6, Math.min(18, 6 + intensity * 14));
      const fillOpacity = Math.max(0.18, Math.min(0.55, 0.18 + intensity * 0.25));

      circle.setStyle({
        radius,
        color,
        fillColor: color,
        fillOpacity,
        opacity: 0.9,
      });
    }
  };

  if (els.radarPlay && els.radarSlider && !els.radarUI.dataset.wired) {
    els.radarUI.dataset.wired = "1";
    els.radarPlay.addEventListener("click", () => {
      if (!radarTimes.length) return;
      radarPlaying = !radarPlaying;
      els.radarPlay.textContent = radarPlaying ? "❚❚" : "▶";
      if (radarPlaying) {
        radarPlayTimer = setInterval(() => {
          const next = (Number(els.radarSlider.value) || 0) + 1;
          if (next >= radarTimes.length) {
            setRadarStep(0);
          } else {
            setRadarStep(next);
          }
        }, 650);
      } else if (radarPlayTimer) {
        clearInterval(radarPlayTimer);
        radarPlayTimer = null;
      }
    });

    els.radarSlider.addEventListener("input", () => {
      radarPlaying = false;
      if (els.radarPlay) els.radarPlay.textContent = "▶";
      if (radarPlayTimer) {
        clearInterval(radarPlayTimer);
        radarPlayTimer = null;
      }
      setRadarStep(Number(els.radarSlider.value) || 0);
    });
  }

  const batchSize = 4;
  const maxOverlayWaitMs = 2500;
  const startedAt = Date.now();

  try {
    for (let start = 0; start < cities.length; start += batchSize) {
      const batch = cities.slice(start, start + batchSize);
      const results = await Promise.allSettled(
        batch.map((c) =>
          fetchJson(radarHourlyUrl(c.lat, c.lon))
            .then((data) => ({ city: c, data }))
            .catch((err) => {
              throw err;
            })
        )
      );

      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        const { city, data } = r.value;
        const times = data.hourly?.time || [];
        if (!times.length) continue;

        if (!radarTimes.length) {
          radarTimes = times.slice(0, 16); 
        }

        const precipitation = (data.hourly?.precipitation || []).slice(0, radarTimes.length);
        const weather_code = (data.hourly?.weather_code || []).slice(0, radarTimes.length);

        radarByCity.set(city.name, { precipitation, weather_code });
      }

      if (radarTimes.length && els.radarSlider) {
        els.radarSlider.max = String(radarTimes.length - 1);
        els.radarSlider.disabled = false;
        if (els.radarPlay) els.radarPlay.disabled = false;
        setRadarStep(Number(els.radarSlider.value) || 0);
      }

      if (Date.now() - startedAt > maxOverlayWaitMs) break;
      await new Promise((r) => setTimeout(r, 0));
    }

    if (radarByCity.size < cities.length) {
      const remaining = cities.filter((c) => !radarByCity.has(c.name));
      const remainingBatchSize = 4;
      for (let start = 0; start < remaining.length; start += remainingBatchSize) {
        const batch = remaining.slice(start, start + remainingBatchSize);
        const results = await Promise.allSettled(
          batch.map((c) =>
            fetchJson(radarHourlyUrl(c.lat, c.lon)).then((data) => ({ city: c, data }))
          )
        );
        for (const r of results) {
          if (r.status !== "fulfilled") continue;
          const { city, data } = r.value;
          const precipitation = (data.hourly?.precipitation || []).slice(0, radarTimes.length);
          const weather_code = (data.hourly?.weather_code || []).slice(0, radarTimes.length);
          radarByCity.set(city.name, { precipitation, weather_code });
        }
      }

      setRadarStep(Number(els.radarSlider.value) || 0);
    }
  } catch {
    if (els.radarTimeLabel) els.radarTimeLabel.textContent = "Radar unavailable";
  } finally {
    setTimeout(() => map.invalidateSize(), 200);
    mapMarkersLoaded = true;
  }
}

async function loadMapMarkersStatic(map) {
  if (els.mapLoading) {
    els.mapLoading.hidden = false;
    els.mapLoading.style.display = "grid";
  }

  if (mapMarkersLayer) {
    map.removeLayer(mapMarkersLayer);
    mapMarkersLayer = null;
  }
  mapMarkersLayer = L.layerGroup().addTo(map);

  const cities = WORLD_CITIES.slice(0, 18);
  const batchSize = 6;
  const maxOverlayWaitMs = 5500;

  const startedAt = Date.now();
  let overlayHidden = false;

  try {
    for (let start = 0; start < cities.length; start += batchSize) {
      const batch = cities.slice(start, start + batchSize);
      const results = await Promise.allSettled(
        batch.map((c) => fetchWeatherSnapshot(c.lat, c.lon).then((data) => ({ city: c, data })))
      );

      for (const r of results) {
        if (r.status !== "fulfilled") continue;
        const { city, data } = r.value;
        const cur = data.current;
        if (!cur) continue;

        const code = cur.weather_code;
        const isDay = cur.is_day === 1;
        const iconId = wmoToOwmIcon(code, isDay);
        const temp = Math.round(cur.temperature_2m);

        const html = `
          <div class="weather-marker">
            <img src="${owmIconUrl(iconId)}" alt="" width="22" height="22" />
            <span>${temp}°</span>
          </div>`;

        const divIcon = L.divIcon({
          className: "map-marker-icon",
          html,
          iconSize: [88, 32],
          iconAnchor: [44, 16],
          popupAnchor: [0, -12],
        });

        const marker = L.marker([city.lat, city.lon], { icon: divIcon });
        marker.bindPopup(
          `<div class="map-popup">
            <p class="map-popup__title">${escapeHtml(city.name)}</p>
            <p class="map-popup__temp">${temp}°C</p>
            <p class="map-popup__desc">${escapeHtml(wmoDescription(code))}</p>
            <p class="map-popup__hint">Click to load in dashboard</p>
          </div>`,
          { maxWidth: 260, className: "weather-popup" }
        );

        marker.on("click", () => {
          els.cityInput.value = city.name;
          loadWeatherAt(city.lat, city.lon, city.name, city.countryCode || "");
          els.heroPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
        });

        marker.addTo(mapMarkersLayer);
      }

      if (!overlayHidden && els.mapLoading) {
        const elapsed = Date.now() - startedAt;
        const markerCount = mapMarkersLayer.getLayers().length;
        if (markerCount > 0 || elapsed > maxOverlayWaitMs) {
          overlayHidden = true;
          els.mapLoading.hidden = true;
          els.mapLoading.style.display = "none";
        }
      }

      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    if (els.mapLoading && !overlayHidden) {
      els.mapLoading.hidden = true;
      els.mapLoading.style.display = "none";
    }
    setTimeout(() => map.invalidateSize(), 200);
    mapMarkersLoaded = true;
  }
}

function initMap() {
  if (typeof L === "undefined" || !document.getElementById("map")) return;

  weatherMap = L.map("map", { zoomControl: true, scrollWheelZoom: true }).setView([22, 10], 2);
  mapTileLayer = createBaseTileLayer();
  mapTileLayer.addTo(weatherMap);
  if (typeof mapTileLayer.bringToBack === "function") mapTileLayer.bringToBack();

  mapPointLayer = L.layerGroup().addTo(weatherMap);
  weatherMap.on("click", (e) => {
    const target = e?.originalEvent?.target;
    if (target && typeof target.closest === "function" && target.closest(".weather-marker")) return;

    const now = Date.now();
    if (now - lastMapClickTs < 900) return; 
    lastMapClickTs = now;
    handleMapPointWeather(e.latlng);
  });

  setTimeout(() => weatherMap.invalidateSize(), 400);
}

function initMapLazyMarkers() {
  const section = document.getElementById("sectionMap");
  if (!section || !weatherMap) return;

  const loadOnce = () => {
    if (mapMarkersLoaded) return;
    loadMapMarkersStatic(weatherMap).catch(() => {
      if (els.mapLoading) els.mapLoading.hidden = true;
    });
  };

  if (!("IntersectionObserver" in window)) {
    loadOnce();
    return;
  }

  const obs = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadOnce();
        obs.disconnect();
      }
    },
    { root: null, threshold: 0.15 }
  );
  obs.observe(section);
}

const THEME_KEY = "weather-dashboard-theme";

function applyTheme(theme) {
  document.body.classList.remove("theme-dark", "theme-light");
  document.body.classList.add(theme === "light" ? "theme-light" : "theme-dark");
  localStorage.setItem(THEME_KEY, theme);
  refreshMapBasemap();
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
  const theme =
    saved === "light" || saved === "dark" ? saved : prefersLight ? "light" : "dark";
  applyTheme(theme);
}

function toggleTheme() {
  const next = document.body.classList.contains("theme-light") ? "dark" : "light";
  applyTheme(next);
  if (chartInstance && els.forecast.querySelector(".forecast-card")) {
    const labels = chartInstance.data.labels;
    const highs = chartInstance.data.datasets[0].data;
    const lows = chartInstance.data.datasets[1].data;
    drawTempChart(labels, highs, lows);
  }
}

function scrollToSection(id) {
  const el = document.getElementById(id);
  el?.scrollIntoView({ behavior: "smooth", block: "start" });
}

els.btnSearch.addEventListener("click", () => getWeatherByCity(els.cityInput.value));
els.cityInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") getWeatherByCity(els.cityInput.value);
});
els.btnLocate.addEventListener("click", requestLocation);
els.btnThemeSidebar.addEventListener("click", toggleTheme);
els.sidebarScrollChart.addEventListener("click", () => scrollToSection("sectionChart"));
els.sidebarScrollMap.addEventListener("click", () => scrollToSection("sectionMap"));

initTheme();
initMap();
initMapLazyMarkers();
setLoading(false);
hideError();

window.addEventListener("resize", () => {
  if (weatherMap) weatherMap.invalidateSize();
});
