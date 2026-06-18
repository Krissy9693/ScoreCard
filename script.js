const GOOGLE_SHEET_WEB_APP_URL = "PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE";
const STORAGE_KEY = "lead-scoreboard-submissions";

const form = document.querySelector("#scoreboard-form");
const statusCopy = document.querySelector("#formStatus");
const leadInput = document.querySelector("#leadCount");
const dealInput = document.querySelector("#dealCount");
const ownerCountInput = document.querySelector("#ownerCount");
const companyNameInput = document.querySelector("#companyName");
const downloadCsvButton = document.querySelector("#downloadCsv");
const refreshBoardButton = document.querySelector("#refreshBoard");

const conversionRate = document.querySelector("#conversionRate");
const dealsPerOwner = document.querySelector("#dealsPerOwner");
const leadsPerOwner = document.querySelector("#leadsPerOwner");
const conversionRateValue = document.querySelector("#conversionRateValue");
const dealsPerOwnerValue = document.querySelector("#dealsPerOwnerValue");
const leadsPerOwnerValue = document.querySelector("#leadsPerOwnerValue");
const previewCompany = document.querySelector("#previewCompany");
const previewMeta = document.querySelector("#previewMeta");
const previewRate = document.querySelector("#previewRate");
const reportMonthInput = document.querySelector("#reportMonth");
const rankList = document.querySelector("#rankList");
const boardStatus = document.querySelector("#boardStatus");

function previousMonthValue() {
  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
}

function numberValue(input, fallback = 0) {
  const value = Number(input.value);
  return Number.isFinite(value) ? value : fallback;
}

function calculateMetrics() {
  const leads = Math.max(0, numberValue(leadInput));
  const deals = Math.max(0, numberValue(dealInput));
  const owners = Math.max(1, numberValue(ownerCountInput, 1));
  const rate = leads > 0 ? deals / leads : 0;
  const dealAverage = deals / owners;
  const leadAverage = leads / owners;

  conversionRate.textContent = `${(rate * 100).toFixed(1)}%`;
  dealsPerOwner.textContent = dealAverage.toFixed(1);
  leadsPerOwner.textContent = leadAverage.toFixed(1);

  conversionRateValue.value = (rate * 100).toFixed(2);
  dealsPerOwnerValue.value = dealAverage.toFixed(2);
  leadsPerOwnerValue.value = leadAverage.toFixed(2);

  previewCompany.textContent = companyNameInput.value.trim() || "Company Name";
  previewMeta.textContent = `${leads} leads | ${deals} closed | ${owners} owner${owners === 1 ? "" : "s"}`;
  previewRate.textContent = `${(rate * 100).toFixed(1)}%`;
}

function setStatus(message, type = "") {
  statusCopy.textContent = message;
  statusCopy.className = `status-copy ${type}`.trim();
}

function getSavedSubmissions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveSubmission(payload) {
  const submissions = getSavedSubmissions();
  submissions.push(payload);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(submissions));
}

function formPayload() {
  const data = new FormData(form);
  const payload = Object.fromEntries(data.entries());
  payload.submittedAt = new Date().toISOString();
  return payload;
}

function sheetEndpointIsConfigured() {
  return GOOGLE_SHEET_WEB_APP_URL.startsWith("https://script.google.com/");
}

async function sendToGoogleSheet(payload) {
  const body = new URLSearchParams(payload);
  await fetch(GOOGLE_SHEET_WEB_APP_URL, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body,
  });
}

function normalizeEntry(entry) {
  const leads = Number(entry.leadCount || entry.leads || 0);
  const deals = Number(entry.dealCount || entry.closedDeals || entry.deals || 0);
  const owners = Number(entry.ownerCount || entry.owners || 1);
  const name = String(entry.companyName || entry.ownerName || entry.name || entry.submitterName || "Unnamed").trim() || "Unnamed";
  const conversion = leads > 0 ? (deals / leads) * 100 : Number(entry.conversionRate || 0);

  return {
    name,
    leads,
    deals,
    owners: Math.max(1, owners),
    conversion,
    submittedAt: entry.submittedAt || "",
  };
}

function rankedEntries(entries) {
  const totals = new Map();

  entries.map(normalizeEntry).forEach((entry) => {
    const key = entry.name.toLowerCase();
    const existing = totals.get(key) || {
      name: entry.name,
      leads: 0,
      deals: 0,
      owners: 0,
      submittedAt: "",
    };

    existing.leads += entry.leads;
    existing.deals += entry.deals;
    existing.owners += entry.owners;
    existing.submittedAt = entry.submittedAt || existing.submittedAt;
    totals.set(key, existing);
  });

  return [...totals.values()]
    .map((entry) => ({
      ...entry,
      conversion: entry.leads > 0 ? (entry.deals / entry.leads) * 100 : 0,
    }))
    .sort((a, b) => {
      if (b.deals !== a.deals) {
        return b.deals - a.deals;
      }

      return b.conversion - a.conversion;
    });
}

function renderScoreboard(entries) {
  const ranked = rankedEntries(entries);

  rankList.innerHTML = ranked
    .map((entry, index) => {
      const detail = `${entry.leads} leads | ${entry.conversion.toFixed(1)}% conversion`;

      return `
        <li class="rank-row">
          <span class="rank-number">${index + 1}</span>
          <div>
            <p class="rank-name">${escapeHtml(entry.name)}</p>
            <p class="rank-detail">${detail}</p>
          </div>
          <strong class="rank-deals">${entry.deals} deal${entry.deals === 1 ? "" : "s"}</strong>
        </li>
      `;
    })
    .join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function fetchSheetEntries() {
  if (!sheetEndpointIsConfigured()) {
    return null;
  }

  const response = await fetch(`${GOOGLE_SHEET_WEB_APP_URL}?action=scoreboard`, {
    method: "GET",
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Sheet scoreboard request failed.");
  }

  const result = await response.json();
  return Array.isArray(result.entries) ? result.entries : [];
}

async function refreshScoreboard() {
  const localEntries = getSavedSubmissions();
  renderScoreboard(localEntries);

  if (!sheetEndpointIsConfigured()) {
    boardStatus.textContent = localEntries.length
      ? "Showing results saved in this browser."
      : "Connect Google Sheets to show shared live results.";
    return;
  }

  boardStatus.textContent = "Refreshing live results...";

  try {
    const sheetEntries = await fetchSheetEntries();
    renderScoreboard(sheetEntries);
    boardStatus.textContent = "Showing live results from Google Sheets.";
  } catch (error) {
    renderScoreboard(localEntries);
    boardStatus.textContent = "Showing local results. Sheet refresh was not available.";
  }
}

function csvEscape(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function downloadCsv() {
  const submissions = getSavedSubmissions();
  if (!submissions.length) {
    setStatus("No local submissions yet.", "error");
    return;
  }

  const columns = [
    "submittedAt",
    "reportMonth",
    "submitterName",
    "roleInCompany",
    "companyName",
    "leadCount",
    "dealCount",
    "ownerCount",
    "conversionRate",
    "dealsPerOwner",
    "leadsPerOwner",
  ];
  const rows = [
    columns.join(","),
    ...submissions.map((item) => columns.map((column) => csvEscape(item[column])).join(",")),
  ];

  const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "lead-scoreboard-submissions.csv";
  link.click();
  URL.revokeObjectURL(url);
}

form.addEventListener("input", calculateMetrics);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  calculateMetrics();

  if (numberValue(dealInput) > numberValue(leadInput)) {
    setStatus("Closed deals cannot be higher than total leads.", "error");
    dealInput.focus();
    return;
  }

  const payload = formPayload();
  saveSubmission(payload);
  renderScoreboard(getSavedSubmissions());

  if (!sheetEndpointIsConfigured()) {
    setStatus("Saved locally. Add your Google Apps Script URL in script.js to send entries to the Sheet.", "success");
    form.reset();
    reportMonthInput.value = previousMonthValue();
    ownerCountInput.value = "1";
    calculateMetrics();
    refreshScoreboard();
    return;
  }

  setStatus("Sending entry to the scoreboard...", "");

  try {
    await sendToGoogleSheet(payload);
    setStatus("Added to the scoreboard.", "success");
    form.reset();
    reportMonthInput.value = previousMonthValue();
    ownerCountInput.value = "1";
    calculateMetrics();
    refreshScoreboard();
  } catch (error) {
    setStatus("Saved locally, but the Google Sheet submission did not complete.", "error");
    refreshScoreboard();
  }
});

downloadCsvButton.addEventListener("click", downloadCsv);
refreshBoardButton.addEventListener("click", refreshScoreboard);

reportMonthInput.value = previousMonthValue();
ownerCountInput.value = "1";
calculateMetrics();
refreshScoreboard();
