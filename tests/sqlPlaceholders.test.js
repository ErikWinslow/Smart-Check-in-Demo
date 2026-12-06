const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const routesDir = path.join(__dirname, "..", "src", "routes");

// pg placeholders must be `$N`. When built dynamically inside a template
// literal that means `$${values.length}`; a bare `${values.length}` silently
// inlines the number (e.g. `status = 1`) and breaks the query.
test("dynamic SQL placeholders keep their $ prefix", () => {
  const offenders = [];
  for (const file of fs.readdirSync(routesDir).filter((name) => name.endsWith(".js"))) {
    const lines = fs.readFileSync(path.join(routesDir, file), "utf8").split("\n");
    lines.forEach((line, index) => {
      if (/(?<!\$)\$\{(values|params)\.length\}/.test(line)) {
        offenders.push(`${file}:${index + 1}: ${line.trim()}`);
      }
    });
  }
  assert.deepEqual(offenders, []);
});
