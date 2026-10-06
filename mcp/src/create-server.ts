/**
 * @file Builds the MCP server with its four read-only tools over injected data.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ServerData } from "./data";
import { registerComparePrice } from "./tools/compare-price";
import { registerFindKendras } from "./tools/find-kendras";
import { registerMatchComposition } from "./tools/match-composition";
import { registerSearchGeneric } from "./tools/search-generic";

/** Package name and version reported to clients. */
export const SERVER_INFO = { name: "janaushadhi-mcp", version: "0.1.0" } as const;

/** Create a server with every tool registered. */
export function createServer(data: ServerData): McpServer {
  const server = new McpServer(SERVER_INFO);
  registerSearchGeneric(server, data);
  registerMatchComposition(server, data);
  registerFindKendras(server, data);
  registerComparePrice(server, data);
  return server;
}
