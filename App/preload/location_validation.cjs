const countries = require("i18n-iso-countries/index");

countries.registerLocale(require("i18n-iso-countries/langs/en.json"));
countries.registerLocale(require("i18n-iso-countries/langs/es.json"));

const cityNamesByCountry = new Map();
let cityProvider;

function normalizeCountryCode(countryCode) {
  if (typeof countryCode !== "string") return "";
  return countryCode.trim().toUpperCase();
}

function normalizeLookupText(value) {
  if (typeof value !== "string") return "";

  return value
    .trim()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function isValidCountryCode(countryCode) {
  const normalizedCode = normalizeCountryCode(countryCode);

  return /^[A-Z]{2}$/.test(normalizedCode) && countries.isValid(normalizedCode);
}

function isValidCountryName(countryName) {
  if (typeof countryName !== "string") return false;

  const normalizedName = countryName.trim();
  if (normalizedName.length === 0) return false;

  return getCountryCodeFromName(normalizedName) !== null;
}

function getCountryCodeFromName(countryName) {
  if (typeof countryName !== "string") return null;

  const normalizedName = countryName.trim();
  if (normalizedName.length === 0) return null;

  for (const locale of ["en", "es"]) {
    const countryCode = countries.getSimpleAlpha2Code(normalizedName, locale);
    if (typeof countryCode === "string" && isValidCountryCode(countryCode)) {
      return countryCode.toUpperCase();
    }
  }

  return null;
}

function getCityNames(countryCode) {
  if (cityNamesByCountry.has(countryCode)) {
    return cityNamesByCountry.get(countryCode);
  }

  cityProvider ??= require("country-state-city").City;

  const cities = cityProvider.getCitiesOfCountry(countryCode) ?? [];
  const cityNames = new Set(cities.map(city => normalizeLookupText(city.name)));
  cityNamesByCountry.set(countryCode, cityNames);

  return cityNames;
}

function isValidCity(cityName, countryCode) {
  const normalizedCityName = normalizeLookupText(cityName);
  const normalizedCountryCode = normalizeCountryCode(countryCode);

  if (normalizedCityName.length === 0 || !isValidCountryCode(normalizedCountryCode)) {
    return false;
  }

  try {
    return getCityNames(normalizedCountryCode).has(normalizedCityName);
  } catch (_) {
    return false;
  }
}

module.exports = Object.freeze({
  isValidCountryCode,
  isValidCountryName,
  getCountryCodeFromName,
  isValidCity,
});
