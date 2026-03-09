import type { JobForMap, MarketOverview } from "./types.ts";

export function formatJobsSummary(jobs: JobForMap[]): string {
  if (!jobs.length) return "No active jobs found matching your criteria.";

  const lines = [`${jobs.length} active job(s) found:\n`];
  for (const job of jobs) {
    const urgencyTag = job.urgency ? ` [${job.urgency.toUpperCase()}]` : "";
    const pay = job.payRange ? ` | ${job.payRange}` : "";
    lines.push(`- **${job.title}** at ${job.companyName}${urgencyTag}`);
    lines.push(
      `  ${job.city ?? "Location TBD"}${pay} | ${job.licenseTypeRequired}`,
    );
    lines.push(
      `  ${job.description.slice(0, 120)}${job.description.length > 120 ? "..." : ""}`,
    );
    lines.push("");
  }
  return lines.join("\n");
}

export function formatMarketOverview(data: MarketOverview): string {
  const lines = [
    "Great Lakes Jobs Market Overview",
    "================================",
    `Total Active Jobs: ${data.totalActiveJobs}`,
    "",
    "By License Type:",
  ];

  for (const [type, count] of Object.entries(data.byLicenseType)) {
    lines.push(`  ${type}: ${count}`);
  }

  if (Object.keys(data.byCity).length > 0) {
    lines.push("", "By City:");
    const sorted = Object.entries(data.byCity).sort((a, b) => b[1] - a[1]);
    for (const [city, count] of sorted.slice(0, 10)) {
      lines.push(`  ${city}: ${count}`);
    }
  }

  if (Object.keys(data.byUrgency).length > 0) {
    lines.push("", "By Urgency:");
    for (const [urgency, count] of Object.entries(data.byUrgency)) {
      lines.push(`  ${urgency}: ${count}`);
    }
  }

  return lines.join("\n");
}
