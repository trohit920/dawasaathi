# janaushadhi-mcp

An MCP server that gives AI assistants the same exact-match Jan Aushadhi lookup the
DawaSaathi app uses. It has four read-only tools:

| Tool | What it does |
| --- | --- |
| `search_generic` | Lists Jan Aushadhi products that contain a molecule (exact name after spelling normalisation). This is a list, not a match. |
| `match_composition` | Runs the deterministic matcher on a composition a person has confirmed. A match needs every salt, salt form, strength, release type and dosage form to be identical. Anything else returns `NO_SAFE_MATCH` with a reason and never names a product. |
| `find_kendras` | Finds the nearest Kendras to a 6-digit PIN code or to a point. Stock is never guaranteed. |
| `compare_price` | Compares the per-unit Jan Aushadhi price with a printed MRP. It gives no percentage when either price is missing or the units differ. |

Every result carries the line "Confirm with your doctor or pharmacist before switching.",
the data source and the fetch date.

## Data: none is shipped

The package contains no catalogue or Kendra data. The official lists may be republished
only with PMBI's permission, and that permission is pending. Build the data locally from
the DawaSaathi repository (`npm run data:fetch && npm run data:build`), then point the
server at the output folder:

```sh
JANAUSHADHI_DATA_DIR=/path/to/dawasaathi/public/data node dist/server.js
```

If the variable is missing, the server exits with a readable message.

## Claude Desktop

Add this to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "janaushadhi": {
      "command": "node",
      "args": ["/path/to/dawasaathi/mcp/dist/server.js"],
      "env": { "JANAUSHADHI_DATA_DIR": "/path/to/dawasaathi/public/data" }
    }
  }
}
```

## Claude Code

```sh
claude mcp add janaushadhi --env JANAUSHADHI_DATA_DIR=/path/to/dawasaathi/public/data -- node /path/to/dawasaathi/mcp/dist/server.js
```

## Build and test

```sh
npm run build -w mcp                                     # bundles dist/server.js
JANAUSHADHI_DATA_DIR=../public/data npm run smoke -w mcp # stdio smoke test: calls all 4 tools
npx vitest run mcp                                       # in-memory protocol tests
```

## Status

- Not published to npm (`"private": true`) until the data permission question is settled.
- The matching vocabulary is pending pharmacist review.
- Independent project, not affiliated with PMBI or the Government of India.
