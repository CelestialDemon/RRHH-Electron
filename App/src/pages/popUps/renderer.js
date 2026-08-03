import { loadTheme } from "../../functions/utilities/theme_utilities.js";

try {
  loadTheme();
} catch (err) {
  console.error(`Error loading popup theme: ${err?.message ?? "Unknown error"}`);
}

const titleEl = document.getElementById("popupTitle");
const messageEl = document.getElementById("popupMessage");
const formEl = document.getElementById("popupForm");
const cancelBtn = document.getElementById("popupCancelButton");

const inputIds = {
  dateFrom: "popupDateFrom",
  dateTo: "popupDateTo",
  qty: "popupQty",
  price: "popupPrice",
};

const getInput = (id) => document.getElementById(id);

const readValues = () => ({
  dateFrom: getInput(inputIds.dateFrom)?.value ?? "",
  dateTo: getInput(inputIds.dateTo)?.value ?? "",
  qty: getInput(inputIds.qty)?.value ?? "",
  price: getInput(inputIds.price)?.value ?? "",
});

const setValues = (values = {}) => {
  for (const [key, id] of Object.entries(inputIds)) {
    const input = getInput(id);
    if (!input) continue;
    const value = values[key];
    input.value = value == null ? "" : String(value);
  }
};

const clearValues = () => setValues({});

const setTitle = (title = "") => {
  if (!titleEl) return;
  titleEl.textContent = String(title ?? "").trim();
};

const setMessage = (message = "") => {
  if (!messageEl) return;
  messageEl.textContent = String(message ?? "");
};

const setLabels = (labels = {}) => {
  const map = {
    dateFrom: "popupDateFrom",
    dateTo: "popupDateTo",
    qty: "popupQty",
    price: "popupPrice",
  };

  for (const [key, id] of Object.entries(map)) {
    if (!(key in labels)) continue;
    const label = document.querySelector(`label[for=\"${id}\"]`);
    if (label) label.textContent = String(labels[key] ?? "");
  }
};

if (formEl) {
  formEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const detail = readValues();
    window.dispatchEvent(new CustomEvent("popup:submit", { detail }));
  });
}

if (cancelBtn) {
  cancelBtn.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("popup:cancel"));
  });
}

const params = new URLSearchParams(window.location.search);
if (params.has("title")) setTitle(params.get("title"));
if (params.has("message")) setMessage(params.get("message"));

window.popupWindow = {
  setTitle,
  setMessage,
  setLabels,
  setValues,
  clearValues,
  getValues: readValues,
};
