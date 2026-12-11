// Shared helpers for every page: navigation, footer, crowd bands, chart defaults.
(function () {
  const PAGES = [
    ["index.html", "About"],
    ["data.html", "Dataset"],
    ["code.html", "Code"],
    ["parks.html", "Parks & Findings"],
    ["planner.html", "Trip Planner"],
  ];
  const here = location.pathname.split("/").pop() || "index.html";

  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.innerHTML = `<div class="nav-inner">
      <a class="brand" href="index.html"><span class="star">✦</span> Less Crowded Disney</a>
      <div class="nav-links">${PAGES.map(([href, name]) =>
        `<a href="${href}" class="${href === here ? "active" : ""}">${name}</a>`).join("")}</div>
    </div>`;
  document.body.prepend(nav);

  const footer = document.createElement("footer");
  footer.innerHTML = `<div class="wrap">
      <div><strong style="color:#fff">Planning a Less Crowded Disney World Trip with Python</strong> · Chris Liu · M20P Final Project, UCLA, Fall 2026</div>
      <div style="margin-top:6px">Data: <a href="https://www.kaggle.com/datasets/chadwambles/walt-disney-world-wait-times/data" target="_blank" rel="noopener">Walt Disney World Wait Times and Crowd Calendar</a> (chadwambles, Kaggle).
      Code: <a href="https://github.com/Chris516-create/M20P_DisneyTripPlan" target="_blank" rel="noopener">GitHub repository</a>.</div>
      <div style="margin-top:6px">Independent student project, not affiliated with or endorsed by Disney. Recommendations are historical estimates, not forecasts.</div>
    </div>`;
  document.body.append(footer);
})();

const D = window.SITE_DATA;

function crowdBand(score) {
  if (score == null) return "";
  if (score <= D.bands.lowMax) return "Low";
  if (score <= D.bands.moderateMax) return "Moderate";
  return "High";
}
function bandColor(score) {
  return { Low: "#2e9e5b", Moderate: "#e39b2d", High: "#d24a43" }[crowdBand(score)] || "#ccc";
}
function bandBadge(score) {
  const b = crowdBand(score);
  return `<span class="band ${b}">${b}</span>`;
}

// Heat colour on a 0-100 scale (light yellow -> red), used by the heatmaps
function heatColor(v) {
  if (v == null) return "#f3f0ea";
  const stops = [[0, [255, 247, 204]], [30, [253, 210, 120]], [55, [246, 150, 70]], [75, [226, 74, 51]], [100, [140, 16, 38]]];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i];
      const t = (v - a) / (b - a);
      const c = ca.map((x, k) => Math.round(x + (cb[k] - x) * t));
      return `rgb(${c.join(",")})`;
    }
  }
  return "rgb(140,16,38)";
}
function heatText(v) { return v != null && v > 62 ? "#fff" : "#1b2340"; }

if (window.Chart) {
  Chart.defaults.font.family = "Inter, system-ui, sans-serif";
  Chart.defaults.font.size = 14;
  Chart.defaults.color = "#55607f";
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.maintainAspectRatio = false;
}
