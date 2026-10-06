/**
 * @file Entry point: load JANAUSHADHI_DATA_DIR and serve over stdio. Exits non-zero
 * with a readable message when the data is missing.
 */
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./create-server";
import { loadData, McpDataError } from "./data";

/** Start the server. */
async function main(): Promise<number> {
  try {
    const data = loadData(process.env.JANAUSHADHI_DATA_DIR);
    await createServer(data).connect(new StdioServerTransport());
    return 0;
  } catch (error) {
    const message = error instanceof McpDataError ? error.message : "janaushadhi-mcp failed to start";
    process.stderr.write(`janaushadhi-mcp: ${message}\n`);
    return 1;
  }
}

const code = await main();
if (code !== 0) {
  process.exit(code);
}
