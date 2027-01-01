# Great Lakes Jobs MCP server

Find licensed trade jobs in Michigan, compare hiring activity across cities,
and explore openings on a map in your Model Context Protocol (MCP) client.
[Great Lakes Jobs](https://www.greatlakesjobs.com) and
[Mandala Networks](https://github.com/Mandala-Networks) maintain this server.

## Tools

| Tool | What it does |
| --- | --- |
| `search_jobs` | Lists active postings by license type and city, with pay when available. The default limit is 20 and the maximum is 50. |
| `get_market_overview` | Shows the total active jobs and counts by license type, top 10 cities, and urgency. |
| `get_jobs_map` | Maps up to 100 postings filtered by license type or city and returns a text summary. |

In clients that support **MCP Apps**, the Jobs Map opens inline. Zoom into a
cluster, filter by trade, or select a pin to see the employer, job details, and
urgency. The map uses MapLibre and loads basemap tiles from CARTO.

All three tools are read-only. The server sends search filters to Convex to
retrieve public Great Lakes Jobs postings. You can search without an account
or API key. The server cannot post jobs or submit applications.

## Example prompts

- “List five electrician jobs in Grand Rapids and include pay ranges when available.”
- “Which Michigan cities have the most active postings? How many jobs are high urgency statewide?”
- “Show me a map of plumbing jobs in Michigan.”

## Installation

Install [Bun](https://bun.sh) and make sure your MCP client can find `bun` on
its `PATH`. The `start.sh` launcher also requires Bash.

### Claude Code plugin

Add the marketplace and install the plugin in Claude Code.

```text
/plugin marketplace add Mandala-Networks/greatlakesjobs-mcp
/plugin install greatlakesjobs@Mandala-Networks
```

The plugin ships as source. Install its dependencies once per version in the
plugin directory. This example uses the default cache path for version 1.0.0.

```sh
bun install --frozen-lockfile --cwd ~/.claude/plugins/cache/Mandala-Networks/greatlakesjobs/1.0.0
```

If the path differs, find the plugin's `installPath` in `claude plugin list --json`.
Restart Claude Code and check the connection with `/mcp`.

### Any MCP client with stdio support

Clone the repository and install its dependencies.

```sh
git clone https://github.com/Mandala-Networks/greatlakesjobs-mcp.git
cd greatlakesjobs-mcp
bun install --frozen-lockfile
```

For clients that use `mcpServers`, add the following entry to your MCP
configuration. Replace the example path with the absolute path to your checkout.

```json
{
  "mcpServers": {
    "greatlakesjobs": {
      "command": "/absolute/path/to/greatlakesjobs-mcp/start.sh"
    }
  }
}
```

You can also launch the server directly with `bun run start` from the repository
directory. The interactive map is already bundled in `dist/map.html`.

### Optional local HTTP mode

From the checkout with dependencies installed, run `bun run serve`. Connect a
Streamable HTTP client to `http://localhost:3002/mcp`. To change the port, set
`PORT`, for example `PORT=4000 bun run serve`.

This server has no built-in authentication. Keep it on a trusted network.
Great Lakes Jobs does not provide a hosted MCP endpoint.

## Support and license

Call [Great Lakes Jobs](https://www.greatlakesjobs.com) at
[(616) 888-7760](tel:+16168887760) for support.

[Privacy policy](https://www.greatlakesjobs.com/privacy) ·
[Terms of service](https://www.greatlakesjobs.com/terms) ·
[MIT license](LICENSE)
