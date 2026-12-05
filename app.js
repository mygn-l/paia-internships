import express from "express";
import path from "path";

import config from "./config.js";
import entry_api from "./entry/entry-api.js";
import entry_config from "./entry/entry-config.js";
import connect from "./lib/db.js";
import error_handler from "./lib/error-handler.js";
import login_api from "./login/login-api.js";
import login_guard from "./login/login-guard.js";
import mcp_api from "./mcp/mcp-api.js";

const PAGE = path.resolve(import.meta.dirname, "public/index.html");

await connect();

const app = express();

app.use(express.json());
app.use(login_api);
app.use(login_guard);
app.use("/api", entry_api);
app.use("/mcp", mcp_api);
app.get(entry_config.PAGES, function (req, res) {
  return res.sendFile(PAGE);
});
app.use(error_handler);

app.listen(config.PORT, config.HOST, function (error) {
  if (error) {
    throw error;
  }
  console.log(`${config.TITLE} running at http://localhost:${config.PORT}`);
});
