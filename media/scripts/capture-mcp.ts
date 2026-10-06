/**
 * @file Real MCP transcript for the MCP clip: starts the server in memory over the
 * local data, calls search_generic and match_composition with the demo 02 composition,
 * and saves the requests and the exact text responses.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createLogger } from "../../lib/observe/logger";
import { createServer } from "../../mcp/src/create-server";
import { loadData } from "../../mcp/src/data";

const JSON_INDENT = 2;

const DATA = join(import.meta.dirname, "..", "..", "public", "data");
const OUT = join(import.meta.dirname, "..", "src", "generated", "mcp-transcript.json");
const logger = createLogger({ component: "capture-mcp" });

const component = (molecule: string, value: string): Record<string, unknown> => ({ name_as_printed: `${molecule} ${value} mg`, molecule, salt_form: null, strength_value: value, strength_unit: "mg", per_volume_value: null, per_volume_unit: null, eq_to: null, release_as_printed: null });
const calls: { name: string; arguments: Record<string, unknown> }[] = [
  { name: "match_composition", arguments: { components: [component("Telmisartan", "40"), component("Amlodipine", "5")], dosage_form_as_printed: "Tablets" } },
  { name: "match_composition", arguments: { components: [component("Telmisartan", "40"), component("Amlodipine", "10")], dosage_form_as_printed: "Tablets" } },
];
const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
const server = createServer(loadData(DATA));
await server.connect(serverTransport);
const client = new Client({ name: "dawasaathi-media", version: "0.1.0" });
await client.connect(clientTransport);
const transcript = [];
for (const call of calls) {
  const result = await client.callTool(call);
  const text = (result.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n");
  transcript.push({ tool: call.name, request: call.arguments, response: text });
}
await client.close();
writeFileSync(OUT, `${JSON.stringify(transcript, null, JSON_INDENT)}\n`);
logger.info({ calls: transcript.length }, "mcp transcript written");
