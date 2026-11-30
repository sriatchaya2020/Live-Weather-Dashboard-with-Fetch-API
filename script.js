const API_URLS = {
  geocoding: "https://geocoding-api.open-meteo.com/v1/search",
  forecast: "https://api.open-meteo.com/v1/forecast",
};

const WEATHER_CODES = {
  0: "Clear",
  1: "Mostly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Freezing fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Heavy drizzle",
  56: "Freezing drizzle",
  57: "Heavy freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Heavy freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Heavy snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm with hail",
  99: "Heavy thunderstorm with hail",
};

const searchForm = document.querySelector("#search-form");
const cityInput = document.querySelector("#city-input");
const searchButton = document.querySelector("#search-button");
const statusMessage = document.querySelector("#status-message");
const weatherResults = document.querySelector("#weather-results");
const currentWeather = document.querySelector("#current-weather");
const forecastList = document.querySelector("#forecast-list");

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  searchWeather(cityInput.value);
});

async function findCity(name) {
  const url = `${API_URLS.geocoding}?name=${encodeURIComponent(name)}&count=1&language=en&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("network");
  }

  const data = await response.json();
  const city = data.results?.[0];
  if (!city) {
    throw new Error("not-found");
  }

  return {
    name: city.name,
    admin1: city.admin1,
    country: city.country,
    latitude: city.latitude,
    longitude: city.longitude,
  };
}

async function getWeather(latitude, longitude) {
  const url = new URL(API_URLS.forecast);
  url.searchParams.set("latitude", latitude);
  url.searchParams.set("longitude", longitude);
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min");
  url.searchParams.set("forecast_days", "5");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("network");
  }

  return response.json();
}

async function searchWeather(cityName) {
  const name = cityName.trim();
  if (!name) {
    setStatus("Please enter a city name.");
    cityInput.focus();
    return;
  }

  weatherResults.classList.remove("is-visible");
  setLoading(true);
  setStatus("Finding your forecast...", "loading");

  try {
    const city = await findCity(name);
    const weather = await getWeather(city.latitude, city.longitude);
    renderWeather(city, weather);
    localStorage.setItem("weatherwise.lastCity", name);
    setStatus("");
  } catch (error) {
    if (error instanceof Error && error.message === "not-found") {
      setStatus("City not found. Check the spelling and try again.");
    } else {
      setStatus("Network problem: Please check your connection and try again.");
    }
  } finally {
    setLoading(false);
  }
}

function renderWeather(city, weather) {
  if (!weather.current || !weather.daily || weather.daily.time.length !== 5) {
    throw new Error("The weather service returned incomplete forecast data.");
  }

  const placeParts = [city.admin1, city.country].filter(Boolean);
  const condition = getWeatherLabel(weather.current.weather_code);

  currentWeather.replaceChildren();
  const place = createElement("div", "current-place-block");
  place.append(
    createElement("p", "current-location", placeParts.join(", ")),
    createElement("h2", "current-place", city.name),
    createElement("p", "current-condition", condition),
  );

  const reading = createElement("div", "current-weather-reading");
  reading.append(createTemperature(weather.current.temperature_2m));
  const details = createElement("div", "current-details");
  details.append(
    createDetail("Today", formatDate(weather.daily.time[0], { weekday: "long" })),
    createDetail("High", formatTemperature(weather.daily.temperature_2m_max[0])),
    createDetail("Low", formatTemperature(weather.daily.temperature_2m_min[0])),
  );
  reading.append(details);
  currentWeather.append(place, reading);

  forecastList.replaceChildren();
  weather.daily.time.forEach((date, index) => {
    const card = createElement("article", "forecast-card");
    card.append(
      createElement(
        "p",
        "forecast-day",
        index === 0 ? "Today" : formatDate(date, { weekday: "short" }),
      ),
      createElement(
        "p",
        "forecast-condition",
        getWeatherLabel(weather.daily.weather_code[index]),
      ),
    );

    const temperatures = createElement("p", "forecast-temperatures");
    temperatures.append(
      createElement("span", "", formatTemperature(weather.daily.temperature_2m_max[index])),
      createElement("span", "forecast-low", formatTemperature(weather.daily.temperature_2m_min[index])),
    );
    card.append(temperatures);
    forecastList.append(card);
  });

  weatherResults.classList.add("is-visible");
}

function createDetail(label, value) {
  const detail = createElement("div", "current-detail");
  detail.append(
    createElement("span", "current-detail-label", label),
    createElement("span", "current-detail-value", value),
  );
  return detail;
}

function createTemperature(temperature) {
  const reading = createElement("p", "current-temperature");
  reading.append(
    document.createTextNode(formatTemperature(temperature).replace("°", "")),
    createElement("span", "", "°"),
  );
  return reading;
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text) {
    element.textContent = text;
  }
  return element;
}

function getWeatherLabel(code) {
  return WEATHER_CODES[code] ?? "Conditions unavailable";
}

function formatTemperature(temperature) {
  return `${Math.round(temperature)}°`;
}

function formatDate(date, options) {
  return new Date(`${date}T12:00:00`).toLocaleDateString(undefined, options);
}

function setLoading(isLoading) {
  searchButton.disabled = isLoading;
  searchButton.querySelector("span").textContent = isLoading ? "Loading" : "Search";
  cityInput.disabled = isLoading;
  searchForm.setAttribute("aria-busy", String(isLoading));
}

function setStatus(message, state) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("is-loading", state === "loading");
}

const lastCity = localStorage.getItem("weatherwise.lastCity");
if (lastCity) {
  cityInput.value = lastCity;
  searchWeather(lastCity);
}
