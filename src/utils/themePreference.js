const THEMES = Object.freeze(["dark", "light"]);

function isSupportedTheme(value) {
  return THEMES.includes(value);
}

function normalizeTheme(value) {
  return value === "light" ? "light" : "dark";
}

module.exports = { THEMES, isSupportedTheme, normalizeTheme };
