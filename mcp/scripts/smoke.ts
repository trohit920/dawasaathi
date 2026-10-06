/**
 * @file Stdio smoke test: starts dist/server.js with JANAUSHADHI_DATA_DIR and calls all
 * four tools through the SDK client. Usage: JANAUSHADHI_DATA_DIR=../public/data npm run smoke -w mcp
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const dataDir = process.env.JANAUSHADHI_DATA_DIR ?? "../public/data";
const transport = new StdioClientTransport({ command: "node", args: ["dist/server.js"], env: { ...process.env, JANAUSHADHI_DATA_DIR: dataDir } });
const client = new Client({ name: "smoke", version: "0.0.0" });
await client.connect(transport);
const { tools } = await client.listTools();
const calls: [string, Record<string, unknown>][] = [
  ["search_generic", { molecule: "Paracetamol", limit: 3 }],
  ["match_composition", { components: [{ name_as_printed: "Paracetamol 500 mg", molecule: "Paracetamol", salt_form: null, strength_value: "500", strength_unit: "mg", per_volume_value: null, per_volume_unit: null, eq_to: null, release_as_printed: null }], dosage_form_as_printed: "Tablets" }],
  ["find_kendras", { pin: "110001", limit: 3 }],
  ["compare_price", { drugCode: 23, printed_mrp_inr: "30.00", mrp_applies_to: "pack", pack_count: 10 }],
];
const lines: string[] = [`tools: ${tools.map((t) => t.name).join(", ")}`];
let failed = false;
for (const [name, args] of calls) {
  const result = await client.callTool({ name, arguments: args });
  failed ||= result.isError === true;
  const first = (result.content as { type: string; text?: string }[])[0];
  lines.push(`${name}: ${result.isError === true ? "ERROR" : "ok"} | ${(first?.text ?? "").split("\n")[0] ?? ""}`);
}
await client.close();
process.stdout.write(`${lines.join("\n")}\n`);
process.exitCode = failed ? 1 : 0;
