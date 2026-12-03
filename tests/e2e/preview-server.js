const express = require("express");
const path = require("node:path");

const app = express();
const publicDirectory = path.resolve(__dirname, "../../public");
const port = Number(process.env.PORT) || 4173;

app.disable("x-powered-by");
app.use(express.static(publicDirectory));

app.listen(port, "127.0.0.1", () => {
  console.log(`Smart Check-In browser test server is ready on port ${port}.`);
});
