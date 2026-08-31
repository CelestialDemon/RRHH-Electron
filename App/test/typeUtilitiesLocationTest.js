import test from "node:test";
import assert from "node:assert/strict";
import locationValidation from "../preload/location_validation.cjs";

globalThis.locationValidation = locationValidation;

const {
  isValidCountryCode,
  isValidCountryName,
  getCountryCodeFromName,
  isValidCity,
} = await import("../src/functions/utilities/type_utilities.js");

test("isValidCountryCode accepts only normalized ISO alpha-2 codes", () => {
  assert.equal(isValidCountryCode("ES"), true);
  assert.equal(isValidCountryCode(" es "), true);
  assert.equal(isValidCountryCode("ESP"), false);
  assert.equal(isValidCountryCode("U.S.A"), false);
  assert.equal(isValidCountryCode(724), false);
  assert.equal(isValidCountryCode(null), false);
});

test("isValidCountryName accepts trimmed English and Spanish names", () => {
  assert.equal(isValidCountryName("Spain"), true);
  assert.equal(isValidCountryName(" spain "), true);
  assert.equal(isValidCountryName("España"), true);
  assert.equal(isValidCountryName("Espana"), true);
  assert.equal(isValidCountryName("Not a country"), false);
  assert.equal(isValidCountryName(null), false);
});

test("getCountryCodeFromName resolves English and Spanish names", () => {
  assert.equal(getCountryCodeFromName("Spain"), "ES");
  assert.equal(getCountryCodeFromName(" España "), "ES");
  assert.equal(getCountryCodeFromName("France"), "FR");
  assert.equal(getCountryCodeFromName("Not a country"), null);
  assert.equal(getCountryCodeFromName(null), null);
});

test("isValidCity checks a normalized city against an alpha-2 country code", () => {
  assert.equal(isValidCity("Madrid", "ES"), true);
  assert.equal(isValidCity(" madrid ", " es "), true);
  assert.equal(isValidCity("Paris", "ES"), false);
  assert.equal(isValidCity("Paris", "FR"), true);
  assert.equal(isValidCity("Madrid", "ESP"), false);
  assert.equal(isValidCity(null, "ES"), false);
  assert.equal(isValidCity("Madrid", null), false);
});
