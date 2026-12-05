import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";

import config from "../config.js";
import entry_mcp from "../entry/entry-mcp.js";

const router = express.Router();

router.post("/", async function (req, res) {
  const server = new McpServer({ name: config.MCP_NAME, version: "1.0.0" });
  entry_mcp(server);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", function () {
    transport.close();
    server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

router.all("/", function (req, res) {
  return res.status(405).end();
});

export default router;
