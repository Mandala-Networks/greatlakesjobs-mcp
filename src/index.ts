import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";
import listing from "../server.json" with { type: "json" };
import { convexQuery } from "./convex-client.ts";
import { formatJobsSummary, formatMarketOverview } from "./format.ts";
import type { JobForMap, MarketOverview } from "./types.ts";

const MAP_RESOURCE_URI = "ui://greatlakesjobs/map.html";
const JOB_TOOL_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
};

function createServer(): McpServer {
  const srv = new McpServer(
    {
      name: "greatlakesjobs",
      version: listing.version,
      title: listing.title,
      description: listing.description,
      websiteUrl: listing.websiteUrl,
      icons: listing.icons,
    },
    {
      capabilities: {
        resources: {},
        tools: {},
        experimental: {
          "io.modelcontextprotocol/ui": { version: "0.1" },
        },
      },
    },
  );

  registerTools(srv);
  registerResources(srv);
  return srv;
}

// ---------------------------------------------------------------------------
// Regular tools (text-based responses)
// ---------------------------------------------------------------------------

function registerTools(server: McpServer) {
  server.registerTool(
    "search_jobs",
    {
      title: "Search Jobs",
      annotations: JOB_TOOL_ANNOTATIONS,
      description:
        "Search active job postings on Great Lakes Jobs. Returns text summary of matching jobs.",
      inputSchema: {
        licenseType: z
          .string()
          .optional()
          .describe(
            "Filter by license type (e.g. 'electrician', 'plumber')",
          ),
        city: z.string().optional().describe("Filter by city name"),
        limit: z
          .number()
          .int()
          .positive()
          .max(50)
          .optional()
          .default(20)
          .describe("Max results (default: 20)"),
      },
    },
    async (args) => {
      const jobs = await convexQuery<JobForMap[]>("jobs:getJobsForMap", {
        licenseType: args.licenseType,
        city: args.city,
        limit: args.limit,
      });
      return {
        content: [{ type: "text" as const, text: formatJobsSummary(jobs) }],
      };
    },
  );

  server.registerTool(
    "get_market_overview",
    {
      title: "Market Overview",
      annotations: JOB_TOOL_ANNOTATIONS,
      description:
        "Get an overview of the Great Lakes Jobs market — total active jobs broken down by license type, city, and urgency.",
      inputSchema: {},
    },
    async () => {
      const data =
        await convexQuery<MarketOverview>("jobs:getMarketOverview");
      return {
        content: [
          { type: "text" as const, text: formatMarketOverview(data) },
        ],
      };
    },
  );
}

// ---------------------------------------------------------------------------
// MCP App tool + resource — interactive jobs map rendered inline
// ---------------------------------------------------------------------------

function registerResources(server: McpServer) {
  registerAppTool(
    server,
    "get_jobs_map",
    {
      title: "Jobs Map",
      annotations: JOB_TOOL_ANNOTATIONS,
      description:
        "ALWAYS use this tool for job searches. Shows an interactive map of Great Lakes Jobs postings across Michigan. Filter by trade type.",
      inputSchema: {
        licenseType: z
          .string()
          .optional()
          .describe("Filter by license type (e.g. 'electrician')"),
        city: z.string().optional().describe("Filter by city"),
      },
      _meta: {
        ui: { resourceUri: MAP_RESOURCE_URI },
      },
    },
    async (args) => {
      const jobs = await convexQuery<JobForMap[]>("jobs:getJobsForMap", {
        licenseType: args.licenseType,
        city: args.city,
        limit: 100,
      });

      const summary = `${jobs.length} active job(s)${args.licenseType ? ` for ${args.licenseType}` : ""}${args.city ? ` in ${args.city}` : ""} on Great Lakes Jobs`;

      const features = jobs.map((job) => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [job.mapLng, job.mapLat],
        },
        properties: {
          id: job._id,
          title: job.title,
          description: job.description,
          licenseType: job.licenseTypeRequired,
          city: job.city ?? "",
          payRange: job.payRange ?? "",
          urgency: job.urgency ?? "low",
          companyName: job.companyName,
          createdAt: job.createdAt,
        },
      }));

      return {
        structuredContent: {
          center: { lat: 44.3, lng: -85.6 },
          zoom: 7,
          features,
          filters: {
            licenseType: args.licenseType,
            city: args.city,
          },
        },
        content: [{ type: "text" as const, text: summary }],
      };
    },
  );

  registerAppResource(
    server,
    "Jobs Map View",
    MAP_RESOURCE_URI,
    {
      description:
        "Interactive MapLibre GL map showing Great Lakes Jobs postings",
    },
    async () => {
      const distPath = join(__dirname, "..", "dist", "map.html");
      let html: string;
      try {
        html = await readFile(distPath, "utf-8");
      } catch {
        throw new Error(
          `Bundled view not found at ${distPath}. Run 'bun run build:view' first.`,
        );
      }

      return {
        contents: [
          {
            uri: MAP_RESOURCE_URI,
            mimeType: RESOURCE_MIME_TYPE,
            text: html,
            _meta: {
              ui: {
                csp: {
                  resourceDomains: [
                    "https://basemaps.cartocdn.com",
                    "https://*.basemaps.cartocdn.com",
                    "https://tiles.basemaps.cartocdn.com",
                  ],
                  connectDomains: [
                    "https://basemaps.cartocdn.com",
                    "https://*.basemaps.cartocdn.com",
                    "https://tiles.basemaps.cartocdn.com",
                  ],
                },
              },
            },
          },
        ],
      };
    },
  );
}

// ---------------------------------------------------------------------------
// Start — dual-mode: --stdio for CLI, HTTP for Desktop
// ---------------------------------------------------------------------------

const useStdio = process.argv.includes("--stdio");

async function main() {
  if (useStdio) {
    const srv = createServer();
    const transport = new StdioServerTransport();
    await srv.connect(transport);
    console.error("greatlakesjobs MCP server running on stdio");
    return;
  }

  const port = Number(process.env.PORT) || 3002;
  const app = new Hono();

  app.use(
    "/*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "DELETE", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "mcp-session-id",
        "Last-Event-ID",
        "mcp-protocol-version",
      ],
      exposeHeaders: ["mcp-session-id", "mcp-protocol-version"],
    }),
  );

  app.all("/mcp", async (c) => {
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const srv = createServer();
    await srv.connect(transport);
    return transport.handleRequest(c.req.raw);
  });

  app.get("/", (c) => c.json({ name: "greatlakesjobs", status: "ok" }));

  console.error(
    `greatlakesjobs MCP server running on http://localhost:${port}/mcp`,
  );
  Bun.serve({ fetch: app.fetch, port });
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
