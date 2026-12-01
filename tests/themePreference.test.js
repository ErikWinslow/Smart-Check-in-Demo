const test = require("node:test");
const assert = require("node:assert/strict");
const { isSupportedTheme, normalizeTheme } = require("../src/utils/themePreference");

test("dark and light are the only supported theme values", () => {
  assert.equal(isSupportedTheme("dark"), true);
  assert.equal(isSupportedTheme("light"), true);
  assert.equal(isSupportedTheme("white"), false);
  assert.equal(isSupportedTheme("LIGHT"), false);
  assert.equal(isSupportedTheme(null), false);
});

test("unknown or missing stored values safely fall back to dark", () => {
  assert.equal(normalizeTheme("dark"), "dark");
  assert.equal(normalizeTheme("light"), "light");
  assert.equal(normalizeTheme(undefined), "dark");
  assert.equal(normalizeTheme("system"), "dark");
});
