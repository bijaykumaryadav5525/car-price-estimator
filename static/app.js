const form = document.querySelector("#prediction-form");
const button = form.querySelector("button[type='submit']");
const resultContent = document.querySelector("#result-content");
const mileageInput = document.querySelector("#mileage");
const mileageSlider = document.querySelector("#mileage-slider");
const themeToggle = document.querySelector("#theme-toggle");
const themeLabel = themeToggle.querySelector("span");
const resultFootnote = document.querySelector("#result-footnote");
const currency = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});
const miles = new Intl.NumberFormat("en-GB");

function setOptions(select, values) {
  select.replaceChildren();
  for (const value of values) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    select.append(option);
  }
}

function updateMileageTrack() {
  const minimum = Number(mileageSlider.min);
  const maximum = Number(mileageSlider.max);
  const current = Number(mileageSlider.value);
  const progress = ((current - minimum) / (maximum - minimum)) * 100;
  mileageSlider.style.setProperty("--range-progress", `${progress}%`);
}

function updateMileageFromInput() {
  if (mileageInput.value === "") return;
  mileageSlider.value = mileageInput.value;
  updateMileageTrack();
}

async function loadSummary() {
  const response = await fetch("/api/summary");
  if (!response.ok) throw new Error("Could not load the Ford dataset.");
  const summary = await response.json();

  setOptions(document.querySelector("#model"), summary.categories.model);
  setOptions(document.querySelector("#fuelType"), summary.categories.fuelType);
  setOptions(document.querySelector("#transmission"), summary.categories.transmission);

  for (const [name, values] of Object.entries(summary.ranges)) {
    const input = document.querySelector(`#${name}`);
    input.min = values.min;
    input.max = values.max;
    if (name === "mileage") {
      mileageSlider.min = values.min;
      mileageSlider.max = values.max;
      continue;
    }
    input.value = name === "year" || name === "tax"
      ? Math.round(values.default)
      : Number(values.default.toFixed(1));
  }
  mileageInput.value = Math.round(summary.ranges.mileage.default);
  mileageSlider.value = mileageInput.value;
  updateMileageTrack();

  document.querySelector("#dataset-detail").textContent =
    `Trained on ${miles.format(summary.vehicle_count)} Ford listings · R² ${(summary.metrics.r2 * 100).toFixed(1)}% · average error ${currency.format(summary.metrics.mae)}.`;
}

function renderError(message) {
  resultContent.replaceChildren();
  resultFootnote.textContent = "";
  const title = document.createElement("span");
  title.className = "result-kicker";
  title.textContent = "WE COULDN'T MAKE AN ESTIMATE";
  const messageNode = document.createElement("p");
  messageNode.className = "result-message error-message";
  messageNode.textContent = message;
  resultContent.append(title, messageNode);
}

mileageSlider.addEventListener("input", () => {
  mileageInput.value = mileageSlider.value;
  updateMileageTrack();
});
mileageInput.addEventListener("input", updateMileageFromInput);

themeToggle.addEventListener("click", () => {
  const darkMode = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  themeLabel.textContent = darkMode ? "Light mode" : "Dark mode";
  themeToggle.setAttribute("aria-pressed", String(darkMode));
  themeToggle.setAttribute("aria-label", `Switch to ${darkMode ? "light" : "dark"} mode`);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  const payload = Object.fromEntries(new FormData(form).entries());
  for (const name of ["year", "mileage", "tax", "mpg", "engineSize"]) {
    payload[name] = Number(payload[name]);
  }

  button.disabled = true;
  button.querySelector("span").textContent = "Predicting…";
  try {
    const response = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "The prediction failed.");

    const title = document.createElement("span");
    title.className = "result-kicker";
    title.textContent = `${result.model.toUpperCase()} · ESTIMATED VALUE`;
    const price = document.createElement("div");
    price.className = "price-placeholder is-ready";
    price.textContent = currency.format(result.price);
    resultContent.replaceChildren(title, price);
    resultFootnote.replaceChildren();
    const range = document.createElement("div");
    range.className = "result-range";
    const rangeCopy = document.createElement("div");
    const rangeLabel = document.createElement("span");
    rangeLabel.className = "result-range-label";
    rangeLabel.textContent = "Likely estimate range";
    const rangeValue = document.createElement("span");
    rangeValue.className = "result-range-value";
    rangeValue.textContent = `${currency.format(result.estimated_range[0])} – ${currency.format(result.estimated_range[1])}`;
    rangeCopy.append(rangeLabel, rangeValue);
    const rangeInfo = document.createElement("span");
    rangeInfo.className = "range-info";
    rangeInfo.textContent = "based on model error";
    range.append(rangeCopy, rangeInfo);
    resultFootnote.append(range);
  } catch (error) {
    renderError(error.message);
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Get my estimate";
  }
});

loadSummary().catch((error) => {
  document.querySelector("#dataset-detail").textContent = "Dataset could not be loaded.";
  renderError(error.message);
});
