const form = document.getElementById("query-form");
const apiBaseInput = document.getElementById("api-base");
const orgIdInput = document.getElementById("org-id");
const apiKeyInput = document.getElementById("api-key");

const statusText = document.getElementById("status-text");
const generatedAt = document.getElementById("generated-at");

const kpiActual = document.getElementById("kpi-actual");
const kpiPrevented = document.getElementById("kpi-prevented");
const kpiSavings = document.getElementById("kpi-savings");
const kpiBlocked = document.getElementById("kpi-blocked");

const tenantRows = document.getElementById("tenant-rows");
const modelRows = document.getElementById("model-rows");
const reasonsList = document.getElementById("reasons-list");
const eventsList = document.getElementById("events-list");

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void load();
});

void load();

async function load() {
  const apiBase = apiBaseInput.value.trim().replace(/\/$/, "");
  const orgId = orgIdInput.value.trim() || "default";
  const apiKey = apiKeyInput.value.trim();

  setStatus("Loading latest summary...", "ok");

  try {
    const summary = await fetchJSON(`${apiBase}/api/v1/summary?orgId=${encodeURIComponent(orgId)}`, apiKey);
    renderSummary(summary);
    setStatus("Live data refreshed", "ok");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load dashboard data.";
    setStatus(message, "error");
  }
}

async function fetchJSON(url, apiKey) {
  const headers = {};
  if (apiKey) {
    headers.authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(url, {
    headers
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`HTTP ${response.status}: ${text || "Request failed"}`);
  }

  return response.json();
}

function renderSummary(summary) {
  const totals = summary.totals ?? {};
  kpiActual.textContent = usd(totals.actualSpendUsd ?? 0);
  kpiPrevented.textContent = usd(totals.preventedSpendUsd ?? 0);
  kpiSavings.textContent = `${num(totals.savingsPercent ?? 0)}%`;
  kpiBlocked.textContent = String(totals.blockedCalls ?? 0);

  renderRows(tenantRows, summary.topTenants, [
    (item) => safe(item.tenantId),
    (item) => usd(item.actualSpendUsd),
    (item) => usd(item.preventedSpendUsd),
    (item) => `${num(item.savingsPercent)}%`
  ]);

  renderRows(modelRows, summary.topModels, [
    (item) => safe(item.model),
    (item) => usd(item.actualSpendUsd),
    (item) => usd(item.preventedSpendUsd),
    (item) => `${num(item.savingsPercent)}%`
  ]);

  renderSimpleList(
    reasonsList,
    summary.blockedReasons,
    (item) => `${safe(item.reason)} - ${safe(item.count)}`,
    "No blocked reasons yet"
  );

  renderEventList(summary.recentEvents);
  generatedAt.textContent = `Generated at ${new Date(summary.generatedAt).toLocaleString()}`;
}

function renderRows(container, rows, renderers) {
  if (!Array.isArray(rows) || rows.length === 0) {
    container.innerHTML = '<tr><td colspan="4" class="empty">No data yet</td></tr>';
    return;
  }

  container.innerHTML = rows
    .map((row) => {
      const cells = renderers.map((render) => `<td>${render(row)}</td>`).join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
}

function renderSimpleList(container, items, render, emptyText) {
  if (!Array.isArray(items) || items.length === 0) {
    container.innerHTML = `<li class="empty">${emptyText}</li>`;
    return;
  }

  container.innerHTML = items
    .slice(0, 20)
    .map((item) => `<li>${render(item)}</li>`)
    .join("");
}

function renderEventList(events) {
  if (!Array.isArray(events) || events.length === 0) {
    eventsList.innerHTML = '<li class="empty">No recent events yet</li>';
    return;
  }

  eventsList.innerHTML = events
    .slice(0, 25)
    .map((event) => {
      const when = new Date(event.at).toLocaleString();
      return `
        <li>
          <div class="event-head">
            <span class="event-type">${safe(event.type)}</span>
            <span class="event-meta">${when}</span>
          </div>
          <div>${safe(event.provider)} / ${safe(event.model)}</div>
          <div class="event-meta">Tenant: ${safe(event.tenantId ?? "-")}</div>
        </li>
      `;
    })
    .join("");
}

function setStatus(text, tone) {
  statusText.textContent = text;
  statusText.classList.remove("ok", "error");
  if (tone) {
    statusText.classList.add(tone);
  }
}

function usd(value) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4
  }).format(Number(value) || 0);
}

function num(value) {
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function safe(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
