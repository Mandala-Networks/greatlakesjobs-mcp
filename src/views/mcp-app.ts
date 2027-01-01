import { App } from "@modelcontextprotocol/ext-apps";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { version } from "../../server.json";

const URGENCY_COLORS: Record<string, string> = {
  high: "#ef4444",
  medium: "#f97316",
  low: "#22c55e",
};

function esc(s: string): string {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
const tileStyle = isDark
  ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
  : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

let map: maplibregl.Map | null = null;
let currentData: any = null;

function renderMap(data: any) {
  currentData = data;
  const { center, features } = data;

  document.getElementById("loading")!.style.display = "none";
  document.getElementById("header")!.style.display = "flex";
  document.getElementById("map")!.style.display = "block";
  document.getElementById("legend")!.style.display = "block";

  const meta = document.getElementById("meta")!;
  meta.innerHTML = `<span><span class="stat">${features.length}</span> jobs</span>`;

  // Build filter chips from unique license types
  const types = [
    ...new Set(features.map((f: any) => f.properties.licenseType)),
  ] as string[];
  const chipsEl = document.getElementById("filter-chips")!;
  chipsEl.innerHTML = "";
  for (const type of types) {
    const btn = document.createElement("button");
    btn.className = "chip";
    btn.textContent = type;
    btn.dataset.type = type;
    btn.addEventListener("click", () => toggleFilter(btn, type));
    chipsEl.appendChild(btn);
  }

  if (map) {
    map.remove();
  }

  map = new maplibregl.Map({
    container: "map",
    style: tileStyle,
    center: [center.lng, center.lat],
    zoom: data.zoom ?? 7,
  });

  map.on("load", () => {
    addJobsLayer(features);
  });
}

function addJobsLayer(features: any[]) {
  if (!map) return;

  const geojson = {
    type: "FeatureCollection" as const,
    features,
  };

  if (map.getSource("jobs")) {
    map.removeLayer("job-clusters");
    map.removeLayer("job-cluster-count");
    map.removeLayer("job-points");
    map.removeSource("jobs");
  }

  map.addSource("jobs", {
    type: "geojson",
    data: geojson,
    cluster: true,
    clusterMaxZoom: 12,
    clusterRadius: 50,
  });

  map.addLayer({
    id: "job-clusters",
    type: "circle",
    source: "jobs",
    filter: ["has", "point_count"],
    paint: {
      "circle-color": "#3b82f6",
      "circle-radius": ["step", ["get", "point_count"], 18, 5, 24, 20, 32],
      "circle-stroke-width": 2,
      "circle-stroke-color": "#1e3a5f",
    },
  });

  map.addLayer({
    id: "job-cluster-count",
    type: "symbol",
    source: "jobs",
    filter: ["has", "point_count"],
    layout: {
      "text-field": "{point_count_abbreviated}",
      "text-font": ["Open Sans Bold"],
      "text-size": 13,
    },
    paint: { "text-color": "#ffffff" },
  });

  map.addLayer({
    id: "job-points",
    type: "circle",
    source: "jobs",
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": [
        "match",
        ["get", "urgency"],
        "high",
        URGENCY_COLORS.high,
        "medium",
        URGENCY_COLORS.medium,
        "low",
        URGENCY_COLORS.low,
        "#22c55e",
      ],
      "circle-radius": 8,
      "circle-stroke-width": 2,
      "circle-stroke-color": [
        "match",
        ["get", "urgency"],
        "high",
        "#991b1b",
        "medium",
        "#9a3412",
        "#15803d",
      ],
    },
  });

  // Click to zoom into cluster
  map.on("click", "job-clusters", (e) => {
    const feature = e.features?.[0];
    if (!feature || feature.geometry.type !== "Point") return;
    const source = map!.getSource("jobs") as maplibregl.GeoJSONSource;
    source
      .getClusterExpansionZoom(feature.properties!.cluster_id as number)
      .then((zoom) => {
        map!.easeTo({
          center:
            feature.geometry.type === "Point"
              ? (feature.geometry.coordinates as [number, number])
              : [0, 0],
          zoom,
        });
      });
  });

  // Click individual point for popup
  map.on("click", "job-points", (e) => {
    const feature = e.features?.[0];
    if (!feature || feature.geometry.type !== "Point") return;
    const p = feature.properties!;
    const urgencyColor = URGENCY_COLORS[p.urgency] ?? URGENCY_COLORS.low;
    const urgencyBg =
      p.urgency === "high"
        ? "rgba(239,68,68,0.15)"
        : p.urgency === "medium"
          ? "rgba(249,115,22,0.15)"
          : "rgba(34,197,94,0.15)";

    const desc = typeof p.description === "string" ? p.description : "";
    const html = `
      <div class="popup">
        <div class="popup-title">${esc(p.title)}</div>
        <div class="popup-company">${esc(p.companyName)}</div>
        <div class="popup-detail">${esc(p.licenseType)} | ${esc(p.city || "Location TBD")}</div>
        ${p.payRange ? `<div class="popup-detail">${esc(p.payRange)}</div>` : ""}
        <div class="popup-detail" style="margin-top:4px;color:var(--card-fg)">${esc(desc.slice(0, 150))}${desc.length > 150 ? "..." : ""}</div>
        <span class="popup-urgency" style="background:${urgencyBg};color:${urgencyColor}">${esc(p.urgency ?? "low")} urgency</span>
        <a class="popup-cta" href="tel:+16168887760">Call (616) 888-7760 to apply</a>
      </div>
    `;

    new maplibregl.Popup({ offset: 12 })
      .setLngLat(feature.geometry.coordinates as [number, number])
      .setHTML(html)
      .addTo(map!);
  });

  map.on("mouseenter", "job-clusters", () => {
    map!.getCanvas().style.cursor = "pointer";
  });
  map.on("mouseleave", "job-clusters", () => {
    map!.getCanvas().style.cursor = "";
  });
  map.on("mouseenter", "job-points", () => {
    map!.getCanvas().style.cursor = "pointer";
  });
  map.on("mouseleave", "job-points", () => {
    map!.getCanvas().style.cursor = "";
  });
}

let activeFilter: string | null = null;

function toggleFilter(btn: HTMLButtonElement, type: string) {
  if (activeFilter === type) {
    activeFilter = null;
    btn.classList.remove("active");
  } else {
    document
      .querySelectorAll(".chip")
      .forEach((c) => c.classList.remove("active"));
    activeFilter = type;
    btn.classList.add("active");
  }

  if (!currentData) return;
  const filtered = activeFilter
    ? currentData.features.filter(
        (f: any) => f.properties.licenseType === activeFilter,
      )
    : currentData.features;

  addJobsLayer(filtered);

  const meta = document.getElementById("meta")!;
  meta.innerHTML = `<span><span class="stat">${filtered.length}</span> jobs</span>`;
}

const app = new App({ name: "greatlakesjobs-map", version });

app.ontoolresult = (result) => {
  if (result.structuredContent) {
    renderMap(result.structuredContent);
  }
};

await app.connect();
