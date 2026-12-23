// SPDX-License-Identifier: MPL-2.0
import { compareFolders, folderChoices } from "./compare.mjs";
import { saveIndex } from "./index.mjs";
import {
  categories, distribution, reportCsv, reportFilename,
  reportRows, sectionItems, selectRows,
} from "./report.mjs";
import { copyMessages, createCopyPlan, defaultBatchSize, defaultMaxRetries } from "./sync.mjs";

const get = selector => document.querySelector(selector);
const t = (key, ...values) => browser.i18n.getMessage(key, values.map(String));
const form = get("form");
const source = get("#source");
const target = get("#target");
const submit = get("#compare");
const cancel = get("#cancel");
const status = get("#status");
const results = get("#results");
const counts = get("#counts");
const timeline = get("#timeline");
const query = get("#query");
const category = get("#category");
const year = get("#year");
const sort = get("#sort");
const visibleCount = get("#visibleCount");
const delimiter = get("#delimiter");
const exportCsv = get("#exportCsv");
const exportStatus = get("#exportStatus");
const syncBar = get("#syncBar");
const syncSourceRow = get("#syncSourceRow");
const syncTargetRow = get("#syncTargetRow");
const selectedSourceCount = get("#selectedSourceCount");
const selectedTargetCount = get("#selectedTargetCount");
const selectVisibleSource = get("#selectVisibleSource");
const clearSourceSelection = get("#clearSourceSelection");
const previewSourceToTarget = get("#previewSourceToTarget");
const selectVisibleTarget = get("#selectVisibleTarget");
const clearTargetSelection = get("#clearTargetSelection");
const previewTargetToSource = get("#previewTargetToSource");
const syncPreview = get("#syncPreview");
const syncDirection = get("#syncDirection");
const syncUnverifiedWarning = get("#syncUnverifiedWarning");
const batchSize = get("#batchSize");
const maxRetries = get("#maxRetries");
const syncPreviewList = get("#syncPreviewList");
const confirmCopy = get("#confirmCopy");
const startCopy = get("#startCopy");
const closePreviewBtn = get("#closePreview");
const syncProgressSection = get("#syncProgressSection");
const syncProgress = get("#syncProgress");
const syncStatus = get("#syncStatus");
const cancelCopy = get("#cancelCopy");
const syncSummarySection = get("#syncSummarySection");
const syncSummary = get("#syncSummary");
const syncFailures = get("#syncFailures");
const groups = get("#groups");
const language = browser.i18n.getUILanguage();
const dateFormat = new Intl.DateTimeFormat(language, {
  dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
});
const choiceById = new Map();
const selectedSource = new Set();
const selectedTarget = new Set();
let current = null;
let activePlan = null;
let copying = false;

document.documentElement.lang = language;
for (const node of document.querySelectorAll("[data-i18n]")) {
  node.textContent = t(node.dataset.i18n);
}
for (const node of document.querySelectorAll("[data-i18n-placeholder]")) {
  node.placeholder = t(node.dataset.i18nPlaceholder);
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function show(text, error = false) {
  status.classList.toggle("error", error);
  status.textContent = text;
}

function showExport(text, error = false) {
  exportStatus.classList.toggle("error", error);
  exportStatus.textContent = text;
}

function yearLabel(value) {
  return value === "unknown" ? t("yearUnknown") : value;
}

function messageContent(item) {
  const subject = element("strong", item.subject || t("noSubject"));
  subject.dir = "auto";
  const date = item.sent === null ? "—" : dateFormat.format(item.sent) + " UTC";
  const size = item.size == null ? "—" : item.size.toLocaleString(language) + " B";
  return [
    subject,
    element("span", item.author || "—"),
    element("small", date + " · " + size),
    element("small", "Message-ID: " + (item.messageId || "—")),
  ];
}

function renderMessage(item) {
  const article = element("article");
  article.append(...messageContent(item));
  return article;
}

function renderSelectableMessage(item, selectedSet) {
  const article = element("article");
  article.className = "select-article";
  const checkbox = element("input");
  checkbox.type = "checkbox";
  checkbox.checked = selectedSet.has(item);
  checkbox.disabled = copying;
  checkbox.setAttribute?.("aria-label", t("selectMessage"));
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) selectedSet.add(item);
    else selectedSet.delete(item);
    closePreview();
    updateSyncBar();
  });
  const body = element("div");
  body.append(...messageContent(item));
  article.append(checkbox, body);
  return article;
}

// Only create DOM nodes for the rows the user opens.
function appendBatch(container, items, render) {
  let index = 0;
  const more = element("button", t("showMore"));
  more.type = "button";
  function next() {
    more.remove();
    const end = Math.min(index + 50, items.length);
    while (index < end) container.append(render(items[index++]));
    if (index < items.length) container.append(more);
  }
  more.onclick = next;
  next();
}

function renderDuplicateGroup(group) {
  const box = element("div");
  box.className = "group";
  const first = group.entries[0];
  let heading = t(first.item.messageId ? "reusedId" : "reusedMetadata", first.duplicate.total);
  if (group.entries.length < first.duplicate.total) {
    heading += " (" + group.entries.length + "/" + first.duplicate.total + ")";
  }
  box.append(element("h3", heading));
  appendBatch(box, group.entries, entry => renderMessage(entry.item));
  return box;
}

function renderPairGroup(group, showReason) {
  const box = element("div");
  box.className = "group";
  if (showReason) box.append(element("strong", t(group.entries[0].reason)));
  const pair = element("div");
  pair.className = "pair";
  for (const side of ["source", "target"]) {
    const column = element("div");
    const items = group.entries.filter(entry => entry.side === side).map(entry => entry.item);
    column.append(element("h3", t(side) + " (" + items.length + ")"));
    appendBatch(column, items, renderMessage);
    pair.append(column);
  }
  box.append(pair);
  return box;
}

function renderSummary(result) {
  counts.replaceChildren();
  const metrics = [
    ["sourceCount", result.sourceCount],
    ["targetCount", result.targetCount],
    ["matched", result.matched],
    ["onlySource", result.onlySource.length],
    ["onlyTarget", result.onlyTarget.length],
    ["uncertain", result.uncertain.length],
    ["duplicatesSource", result.duplicatesSource.length],
    ["duplicatesTarget", result.duplicatesTarget.length],
  ];
  if (result.extraSource.length) metrics.push(["extraSource", result.extraSource.length]);
  if (result.extraTarget.length) metrics.push(["extraTarget", result.extraTarget.length]);
  for (const [key, value] of metrics) {
    const cell = element("div");
    cell.append(element("strong", value.toLocaleString(language)), element("span", t(key)));
    counts.append(cell);
  }
}

function renderYearOptions(years) {
  year.replaceChildren();
  year.add(new Option(t("allYears"), ""));
  for (const entry of years) {
    year.add(new Option(yearLabel(entry.year), entry.year));
  }
}

function renderTimeline(years) {
  const diffs = years.filter(entry => entry.source + entry.target > 0);
  timeline.replaceChildren();
  if (!diffs.length) {
    const line = element("p", t("noDifferences"));
    line.className = "zero";
    timeline.append(line);
    return;
  }
  const max = Math.max(...diffs.map(entry => entry.source + entry.target));
  for (const entry of diffs) {
    const button = element("button");
    button.type = "button";
    button.className = "year-row";
    button.setAttribute?.("aria-pressed", String(year.value === entry.year));
    const bar = element("span");
    bar.className = "bar";
    const fill = element("span");
    fill.className = "bar-fill";
    if (fill.style) fill.style.width = Math.round(((entry.source + entry.target) / max) * 100) + "%";
    bar.append(fill);
    button.append(
      element("strong", yearLabel(entry.year)),
      element("span", t("yearDiffSummary",
        entry.source.toLocaleString(language), entry.target.toLocaleString(language))),
      bar,
    );
    button.onclick = () => {
      year.value = year.value === entry.year ? "" : entry.year;
      renderView();
    };
    timeline.append(button);
  }
}

function visibleMissing(key) {
  return current ? sectionItems(current.visible, key).map(entry => entry.item) : [];
}

function updateSyncBar() {
  const hasSource = Boolean(current && current.result.onlySource.length > 0);
  const hasTarget = Boolean(current && current.result.onlyTarget.length > 0);
  syncBar.hidden = !hasSource && !hasTarget;
  syncSourceRow.hidden = !hasSource;
  syncTargetRow.hidden = !hasTarget;
  if (hasSource) {
    const visible = visibleMissing("onlySource");
    selectedSourceCount.textContent = t("selectedSourceSummary", selectedSource.size.toLocaleString(language));
    selectVisibleSource.textContent = t("selectVisible", visible.length.toLocaleString(language));
    selectVisibleSource.disabled = !visible.length || copying;
    clearSourceSelection.disabled = !selectedSource.size || copying;
    previewSourceToTarget.disabled = !selectedSource.size || copying;
  } else {
    selectedSourceCount.textContent = "";
    selectVisibleSource.textContent = "";
    selectVisibleSource.disabled = true;
    clearSourceSelection.disabled = true;
    previewSourceToTarget.disabled = true;
  }
  if (hasTarget) {
    const visible = visibleMissing("onlyTarget");
    selectedTargetCount.textContent = t("selectedTargetSummary", selectedTarget.size.toLocaleString(language));
    selectVisibleTarget.textContent = t("selectVisible", visible.length.toLocaleString(language));
    selectVisibleTarget.disabled = !visible.length || copying;
    clearTargetSelection.disabled = !selectedTarget.size || copying;
    previewTargetToSource.disabled = !selectedTarget.size || copying;
  } else {
    selectedTargetCount.textContent = "";
    selectVisibleTarget.textContent = "";
    selectVisibleTarget.disabled = true;
    clearTargetSelection.disabled = true;
    previewTargetToSource.disabled = true;
  }
}

function closePreview() {
  activePlan = null;
  syncPreview.hidden = true;
  confirmCopy.checked = false;
  startCopy.disabled = true;
  syncPreviewList.replaceChildren();
}

function openPreview(direction) {
  if (!current || copying) return;
  const selected = direction === "sourceToTarget" ? selectedSource : selectedTarget;
  const plan = createCopyPlan(current.result, direction, selected, current.folders);
  if (!plan.items.length) return;
  activePlan = plan;
  const label = folder => folder.account + " / " + folder.path;
  syncDirection.textContent = t("syncDirection",
    label(plan.from), label(plan.to), plan.items.length.toLocaleString(language));
  syncUnverifiedWarning.hidden = !plan.unverified;
  batchSize.value = String(defaultBatchSize);
  maxRetries.value = String(defaultMaxRetries);
  syncPreviewList.replaceChildren();
  appendBatch(syncPreviewList, plan.items, renderMessage);
  confirmCopy.checked = false;
  startCopy.disabled = true;
  syncPreview.hidden = false;
}

function showSyncSummary(text, failed = [], error = false) {
  syncSummary.classList.toggle("error", error);
  syncSummary.textContent = text;
  syncFailures.replaceChildren();
  if (failed.length) {
    syncFailures.append(element("h3", t("failedListHeading", failed.length.toLocaleString(language))));
    appendBatch(syncFailures, failed, ({ item, error: reason }) => {
      const article = element("article");
      const subject = element("strong", item.subject || t("noSubject"));
      subject.dir = "auto";
      const detail = reason === "missingId" ? t("missingLocalId") : reason;
      article.append(
        subject,
        element("small", "Message-ID: " + (item.messageId || "—")),
        element("small", detail),
      );
      return article;
    });
  }
  syncSummarySection.hidden = false;
}

function setControlsDisabled(disabled) {
  source.disabled = target.disabled = submit.disabled = disabled;
  query.disabled = category.disabled = year.disabled = sort.disabled = disabled;
  delimiter.disabled = exportCsv.disabled = disabled;
  updateSyncBar();
}

function sectionRenderer(key) {
  if (key === "onlySource") return entry => renderSelectableMessage(entry.item, selectedSource);
  if (key === "onlyTarget") return entry => renderSelectableMessage(entry.item, selectedTarget);
  if (key.startsWith("extra")) return entry => renderMessage(entry.item);
  if (key.startsWith("duplicates")) return renderDuplicateGroup;
  return group => renderPairGroup(group, key === "uncertain");
}

function renderView() {
  if (!current) return;
  const filters = {
    query: query.value,
    category: category.value || "all",
    year: year.value,
    sort: sort.value || "newest",
  };
  current.visible = selectRows(current.rows, filters, language);
  visibleCount.textContent = t("visibleRows",
    current.visible.length.toLocaleString(language), current.rows.length.toLocaleString(language));
  renderTimeline(current.years);
  const keys = filters.category === "all"
    ? categories
    : filters.category === "differences"
      ? ["onlySource", "onlyTarget", "extraSource", "extraTarget", "uncertain"]
      : [filters.category];
  groups.replaceChildren();
  showExport("");
  const filtered = Boolean(filters.query.trim() || filters.year);
  for (const key of keys) {
    const items = sectionItems(current.visible, key);
    if (!items.length && key.startsWith("extra") && !filtered && filters.category === "all") continue;
    if (!items.length && filtered && (filters.category === "all" || filters.category === "differences")) continue;
    const title = t(key) + " (" + items.length.toLocaleString(language) + ")";
    if (!items.length) {
      const line = element("p", title);
      line.className = "zero";
      groups.append(line);
      continue;
    }
    const details = element("details");
    details.append(element("summary", title));
    const renderer = sectionRenderer(key);
    details.addEventListener("toggle", () => {
      appendBatch(details, items, renderer);
    }, { once: true });
    groups.append(details);
  }
  if (!groups.children.length) {
    const line = element("p", t("noMatches"));
    line.className = "zero";
    groups.append(line);
  }
  updateSyncBar();
}

function applyComparison(result) {
  selectedSource.clear();
  selectedTarget.clear();
  closePreview();
  const rows = reportRows(result);
  const years = distribution(rows);
  current = {
    result,
    rows,
    years,
    folders: { source: choiceById.get(source.value), target: choiceById.get(target.value) },
    visible: [],
  };
  renderSummary(result);
  renderYearOptions(years);
  get("#warning").hidden = !result.unverified;
  renderView();
  results.hidden = false;
}

async function runCopy() {
  if (!current || !activePlan || !confirmCopy.checked || copying) return;
  // Request optional permission as the very first async call to preserve user input context.
  const granted = browser.permissions?.request
    ? await browser.permissions.request({ permissions: ["messagesMove"] })
    : true;
  if (!granted) {
    showSyncSummary(t("permissionDenied"), [], true);
    return;
  }
  const plan = activePlan;
  const size = Number(batchSize.value) || defaultBatchSize;
  const rawRetries = maxRetries.value === "" ? defaultMaxRetries : Number(maxRetries.value);
  const retries = Number.isInteger(rawRetries) ? rawRetries : defaultMaxRetries;
  closePreview();
  syncSummarySection.hidden = true;
  syncFailures.replaceChildren();
  copying = true;
  setControlsDisabled(true);
  syncProgressSection.hidden = false;
  syncProgress.max = Math.max(1, plan.items.length);
  syncProgress.value = 0;

  const controller = new AbortController();
  const abort = () => controller.abort();
  cancelCopy.onclick = abort;
  window.addEventListener("pagehide", abort);

  try {
    const summary = await copyMessages(browser, {
      items: plan.items,
      localIds: current.result.localIds,
      destinationId: plan.destinationId,
      sourceId: plan.from.id,
      batchSize: size,
      maxRetries: retries,
      signal: controller.signal,
      onProgress(info) {
        syncProgress.value = info.processed;
        syncStatus.textContent = info.retrying
          ? t("copyingRetry", info.attempt, info.batch, info.batches)
          : t("copyingProgress", info.batch, info.batches, info.processed, info.total, info.copied, info.failed);
      },
    });
    const summaryText = summary.canceled
      ? t("copyCanceled", summary.copied, summary.failed.length, summary.skipped)
      : summary.failed.length
        ? t("copyPartial", summary.copied, summary.total, summary.failed.length)
        : t("copyDone", summary.copied, summary.total);
    syncProgressSection.hidden = true;
    if (summary.copied > 0) {
      show(t("recomparing"));
      const progress = (side, count) => show(t("reading", t(side), count));
      try {
        const fresh = await compareFolders(browser, source.value, target.value, new AbortController().signal, progress);
        if (fresh.changed) {
          showSyncSummary(summaryText + " " + t("recompareDeferred"), summary.failed, true);
        } else {
          applyComparison(fresh);
          show(t("recompareDone"));
          showSyncSummary(summaryText + " " + t("recompareDone"), summary.failed, summary.failed.length > 0);
        }
      } catch {
        showSyncSummary(summaryText + " " + t("recompareDeferred"), summary.failed, true);
      }
    } else {
      showSyncSummary(summaryText, summary.failed, summary.failed.length > 0);
    }
  } finally {
    window.removeEventListener("pagehide", abort);
    cancelCopy.onclick = null;
    copying = false;
    syncProgressSection.hidden = true;
    setControlsDisabled(false);
  }
}

async function exportReport() {
  if (!current || exportCsv.disabled) return;
  exportCsv.disabled = delimiter.disabled = true;
  const sep = delimiter.value === "tab" ? "\t" : (delimiter.value || ";");
  showExport(t("saving"));
  try {
    const blob = reportCsv(current.visible, current.folders, sep, current.result.unverified);
    await saveIndex(browser.downloads, blob, reportFilename(current.folders.source, current.folders.target));
    showExport(t("reportSaved", current.visible.length.toLocaleString(language)));
  } catch (error) {
    if (/cancell?ed by the user/i.test(error?.message ?? "")) {
      showExport(t("exportCanceled"));
    } else {
      showExport(t("saveFailed"), true);
    }
  } finally {
    exportCsv.disabled = delimiter.disabled = false;
  }
}

function reset() {
  current = null;
  selectedSource.clear();
  selectedTarget.clear();
  closePreview();
  syncBar.hidden = true;
  syncProgressSection.hidden = true;
  syncSummarySection.hidden = true;
  syncFailures.replaceChildren();
  syncStatus.textContent = "";
  query.value = "";
  category.value = "all";
  year.value = "";
  sort.value = "newest";
  counts.replaceChildren();
  timeline.replaceChildren();
  groups.replaceChildren();
  visibleCount.textContent = "";
  showExport("");
  results.hidden = true;
  const same = source.value && source.value === target.value;
  submit.disabled = !source.value || !target.value || Boolean(same);
  show(same ? t("differentFolders") : "", Boolean(same));
}

async function start(event) {
  event.preventDefault();
  if (submit.disabled) return;
  reset();
  const controller = new AbortController();
  const abort = () => controller.abort();
  cancel.onclick = abort;
  window.addEventListener("pagehide", abort);
  source.disabled = target.disabled = submit.disabled = true;
  cancel.hidden = false;
  const progress = (side, count) => show(t("reading", t(side), count));
  progress("source", 0);
  try {
    const result = await compareFolders(browser, source.value, target.value, controller.signal, progress);
    if (result.changed) return show(t("folderChanged"), true);
    applyComparison(result);
    show(t("compareDone"));
  } catch {
    show(t(controller.signal.aborted ? "compareCanceled" : "compareFailed"), !controller.signal.aborted);
  } finally {
    window.removeEventListener("pagehide", abort);
    cancel.onclick = null;
    cancel.hidden = true;
    source.disabled = target.disabled = submit.disabled = false;
  }
}

async function initialize() {
  const selection = await browser.runtime.sendMessage({ token: location.hash.slice(1) });
  const choices = folderChoices(await browser.accounts.list(true));
  if (choices.length < 2) return show(t("needFolders"), true);
  choiceById.clear();
  for (const choice of choices) choiceById.set(choice.id, choice);
  for (const select of [source, target]) {
    select.add(new Option(t("chooseFolder"), ""));
    for (const { id, account, path } of choices) {
      select.add(new Option(account + " / " + path, id));
    }
    select.addEventListener("change", reset);
  }
  if (selection?.folderId) source.value = selection.folderId;
  if (!source.value) source.value = "";
  query.addEventListener("input", renderView);
  category.addEventListener("change", renderView);
  year.addEventListener("change", renderView);
  sort.addEventListener("change", renderView);
  exportCsv.addEventListener("click", exportReport);
  selectVisibleSource.addEventListener("click", () => {
    for (const item of visibleMissing("onlySource")) selectedSource.add(item);
    closePreview();
    renderView();
  });
  clearSourceSelection.addEventListener("click", () => {
    selectedSource.clear();
    closePreview();
    renderView();
  });
  previewSourceToTarget.addEventListener("click", () => openPreview("sourceToTarget"));
  selectVisibleTarget.addEventListener("click", () => {
    for (const item of visibleMissing("onlyTarget")) selectedTarget.add(item);
    closePreview();
    renderView();
  });
  clearTargetSelection.addEventListener("click", () => {
    selectedTarget.clear();
    closePreview();
    renderView();
  });
  previewTargetToSource.addEventListener("click", () => openPreview("targetToSource"));
  confirmCopy.addEventListener("change", () => {
    startCopy.disabled = !confirmCopy.checked || copying;
  });
  closePreviewBtn.addEventListener("click", closePreview);
  startCopy.addEventListener("click", runCopy);
  form.addEventListener("submit", start);
  form.hidden = false;
  reset();
}

initialize().catch(() => show(t("foldersFailed"), true));
