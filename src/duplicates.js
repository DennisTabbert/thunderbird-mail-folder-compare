// SPDX-License-Identifier: MPL-2.0
import { folderChoices } from "./compare.mjs";
import {
  createMovePlan, defaultBatchSize, defaultMaxRetries,
  duplicateRows, duplicatesCsv, duplicatesFilename, findTrashFolder,
  groupSections, moveDuplicates, recommendedIdentical, recommendedUncertain, scanFolderDuplicates, tiers,
} from "./duplicates.mjs";
import { saveIndex } from "./index.mjs";
import { distribution, selectRows } from "./report.mjs";

const get = selector => document.querySelector(selector);
const t = (key, ...values) => browser.i18n.getMessage(key, values.map(String));
const form = get("form");
const folderSelect = get("#folder");
const scanBtn = get("#scan");
const cancelBtn = get("#cancel");
const status = get("#status");
const results = get("#results");
const counts = get("#counts");
const warning = get("#warning");
const timeline = get("#timeline");
const query = get("#query");
const tierSelect = get("#tier");
const yearSelect = get("#year");
const sortSelect = get("#sort");
const visibleCount = get("#visibleCount");
const delimiter = get("#delimiter");
const exportCsv = get("#exportCsv");
const exportStatus = get("#exportStatus");
const cleanupBar = get("#cleanupBar");
const trashTarget = get("#trashTarget");
const selectedCount = get("#selectedCount");
const selectIdenticalBtn = get("#selectIdentical");
const selectUncertainBtn = get("#selectUncertain");
const clearSelectionBtn = get("#clearSelection");
const previewMoveBtn = get("#previewMove");
const cleanupPreview = get("#cleanupPreview");
const moveDirection = get("#moveDirection");
const moveUnverifiedWarning = get("#moveUnverifiedWarning");
const moveUncertainWarning = get("#moveUncertainWarning");
const batchSize = get("#batchSize");
const maxRetries = get("#maxRetries");
const cleanupPreviewList = get("#cleanupPreviewList");
const confirmMove = get("#confirmMove");
const confirmMoveLabel = get("#confirmMoveLabel");
const startMove = get("#startMove");
const closePreviewBtn = get("#closePreview");
const moveProgressSection = get("#moveProgressSection");
const moveProgress = get("#moveProgress");
const moveStatus = get("#moveStatus");
const cancelMove = get("#cancelMove");
const moveSummarySection = get("#moveSummarySection");
const moveSummary = get("#moveSummary");
const moveFailures = get("#moveFailures");
const groups = get("#groups");

const language = browser.i18n.getUILanguage();
const dateFormat = new Intl.DateTimeFormat(language, {
  dateStyle: "medium", timeStyle: "medium", timeZone: "UTC",
});
const tierLabelKey = {
  identical: "tierIdentical",
  probable: "tierProbable",
  uncertain: "tierUncertain",
};

let allAccounts = [];
let allChoices = [];
const choiceById = new Map();
const selected = new Set();
const renderedGuards = new Map();
let current = null;
let activePlan = null;
let moving = false;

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

function canMoveToTrash() {
  return Boolean(current?.trash?.folder && !current.trash.isSourceTrash);
}

function refreshGroupGuard(group) {
  const entries = renderedGuards.get(group.id);
  if (!entries) return;
  const chosenCount = group.members.filter(item => selected.has(item)).length;
  const mustKeep = chosenCount >= group.members.length - 1;
  for (const { item, checkbox, badge } of entries) {
    const isChecked = selected.has(item);
    checkbox.checked = isChecked;
    checkbox.disabled = moving || (!isChecked && mustKeep);
    badge.hidden = isChecked;
  }
}

function updateCleanupBar() {
  cleanupBar.hidden = !current || current.result.groups.length === 0;
  if (cleanupBar.hidden) {
    trashTarget.textContent = "";
    trashTarget.classList.toggle("error", false);
    selectedCount.textContent = "";
    selectIdenticalBtn.textContent = "";
    selectIdenticalBtn.disabled = true;
    selectUncertainBtn.textContent = "";
    selectUncertainBtn.disabled = true;
    selectUncertainBtn.hidden = true;
    clearSelectionBtn.disabled = true;
    previewMoveBtn.disabled = true;
    return;
  }
  const canTrash = canMoveToTrash();
  if (current.trash.isSourceTrash) {
    trashTarget.textContent = t("sourceIsTrash");
    trashTarget.classList.toggle("error", true);
  } else if (!current.trash.folder) {
    trashTarget.textContent = t("trashMissing");
    trashTarget.classList.toggle("error", true);
  } else {
    trashTarget.textContent = t("trashTargetInfo", current.trash.folder.account + " / " + current.trash.folder.path);
    trashTarget.classList.toggle("error", false);
  }
  const removable = current.result.removableIdentical;
  const removableUnc = current.result.removableUncertain;
  selectedCount.textContent = t("selectedDuplicatesSummary", selected.size.toLocaleString(language));
  selectIdenticalBtn.textContent = t("selectIdenticalDuplicates", removable.toLocaleString(language));
  selectIdenticalBtn.disabled = !removable || !canTrash || moving;
  selectUncertainBtn.hidden = removableUnc === 0;
  selectUncertainBtn.textContent = t("selectUncertainDuplicates", removableUnc.toLocaleString(language));
  selectUncertainBtn.disabled = !removableUnc || !canTrash || moving;
  clearSelectionBtn.disabled = !selected.size || moving;
  previewMoveBtn.disabled = !selected.size || !canTrash || moving;
}

function closePreview() {
  activePlan = null;
  cleanupPreview.hidden = true;
  moveUncertainWarning.hidden = true;
  moveUncertainWarning.textContent = "";
  confirmMoveLabel.textContent = t("confirmMoveText");
  confirmMove.checked = false;
  startMove.disabled = true;
  cleanupPreviewList.replaceChildren();
}

function renderPreviewMessage(item) {
  const article = element("article");
  const content = messageContent(item);
  if (current?.tierByItem?.get(item) === "uncertain") {
    const badge = element("span", t("tierUncertain"));
    badge.className = "tier-badge tier-uncertain";
    article.append(badge);
  }
  article.append(...content);
  return article;
}

function openPreview() {
  if (!current || moving || !canMoveToTrash() || !selected.size) return;
  let plan;
  try {
    plan = createMovePlan(current.result, selected, current.folder, current.trash.folder, { allowUncertain: true });
  } catch (error) {
    showMoveSummary(error.message, [], true);
    return;
  }
  if (!plan.items.length) return;
  activePlan = plan;
  const label = f => f.account + " / " + f.path;
  moveDirection.textContent = t("moveDirection",
    label(plan.from), label(plan.to),
    plan.items.length.toLocaleString(language),
    plan.keptOriginals.toLocaleString(language));
  moveUnverifiedWarning.hidden = !plan.unverified;
  if (plan.uncertainCount > 0) {
    moveUncertainWarning.textContent = t("moveUncertainWarning", plan.uncertainCount.toLocaleString(language));
    moveUncertainWarning.hidden = false;
    confirmMoveLabel.textContent = t("confirmMoveUncertainText");
  } else {
    moveUncertainWarning.hidden = true;
    moveUncertainWarning.textContent = "";
    confirmMoveLabel.textContent = t("confirmMoveText");
  }
  batchSize.value = String(defaultBatchSize);
  maxRetries.value = String(defaultMaxRetries);
  cleanupPreviewList.replaceChildren();
  appendBatch(cleanupPreviewList, plan.items, renderPreviewMessage);
  confirmMove.checked = false;
  startMove.disabled = true;
  cleanupPreview.hidden = false;
}

function renderSummary(result) {
  counts.replaceChildren();
  const metrics = [
    ["totalMessages", result.totalMessages],
    ["duplicateGroups", result.groups.length],
    ["tierIdentical", result.identicalGroups],
    ["tierProbable", result.probableGroups],
    ["tierUncertain", result.uncertainGroups],
    ["removableDuplicates", result.removableIdentical],
  ];
  for (const [key, value] of metrics) {
    const cell = element("div");
    cell.append(element("strong", value.toLocaleString(language)), element("span", t(key)));
    counts.append(cell);
  }
}

function renderYearOptions(years) {
  yearSelect.replaceChildren();
  yearSelect.add(new Option(t("allYears"), ""));
  for (const entry of years) {
    yearSelect.add(new Option(yearLabel(entry.year), entry.year));
  }
}

function renderTimeline(years) {
  const diffs = years.filter(entry => entry.source > 0);
  timeline.replaceChildren();
  if (!diffs.length) {
    const line = element("p", t("noDuplicatesFound"));
    line.className = "zero";
    timeline.append(line);
    return;
  }
  const max = Math.max(...diffs.map(entry => entry.source));
  for (const entry of diffs) {
    const button = element("button");
    button.type = "button";
    button.className = "year-row";
    button.setAttribute?.("aria-pressed", String(yearSelect.value === entry.year));
    const bar = element("span");
    bar.className = "bar";
    const fill = element("span");
    fill.className = "bar-fill";
    if (fill.style) fill.style.width = Math.round((entry.source / max) * 100) + "%";
    bar.append(fill);
    button.append(
      element("strong", yearLabel(entry.year)),
      element("span", entry.source.toLocaleString(language)),
      bar,
    );
    button.onclick = () => {
      yearSelect.value = yearSelect.value === entry.year ? "" : entry.year;
      renderView();
    };
    timeline.append(button);
  }
}

function renderGroupCard(section) {
  const box = element("div");
  box.className = "group";
  const badge = element("span", t(tierLabelKey[section.tier]));
  badge.className = "tier-badge tier-" + section.tier;
  const heading = element("strong");
  heading.append(badge, t(section.reason));
  box.append(heading);
  const group = current.groupById.get(section.id);
  const canSelect = canMoveToTrash();
  if (canSelect) {
    const hint = element("small", t("keepGuardHint"));
    hint.className = "hint";
    box.append(hint);
  }
  const guardList = [];
  if (canSelect) renderedGuards.set(section.id, guardList);

  appendBatch(box, section.entries, entry => {
    if (!canSelect) return renderMessage(entry.item);
    const article = element("article");
    article.className = "select-article";
    const checkbox = element("input");
    checkbox.type = "checkbox";
    checkbox.checked = selected.has(entry.item);
    checkbox.setAttribute?.("aria-label", t("selectDuplicate"));
    const keepBadge = element("span", t("keepOriginalBadge"));
    keepBadge.className = "keep-badge";
    keepBadge.hidden = checkbox.checked;
    checkbox.addEventListener("change", () => {
      const chosenCount = group.members.filter(item => selected.has(item)).length;
      if (checkbox.checked) {
        if (chosenCount >= group.members.length - 1) {
          checkbox.checked = false;
          return;
        }
        selected.add(entry.item);
      } else {
        selected.delete(entry.item);
      }
      closePreview();
      refreshGroupGuard(group);
      updateCleanupBar();
    });
    const body = element("div");
    body.append(...messageContent(entry.item), keepBadge);
    article.append(checkbox, body);
    guardList.push({ item: entry.item, checkbox, badge: keepBadge });
    return article;
  });

  if (canSelect) refreshGroupGuard(group);
  return box;
}

function renderView() {
  if (!current) return;
  const filters = {
    query: query.value,
    category: tierSelect.value || "all",
    year: yearSelect.value,
    sort: sortSelect.value || "newest",
  };
  current.visible = selectRows(current.rows, filters, language);
  visibleCount.textContent = t("visibleRows",
    current.visible.length.toLocaleString(language), current.rows.length.toLocaleString(language));
  renderTimeline(current.years);
  renderedGuards.clear();
  groups.replaceChildren();
  showExport("");

  const activeTiers = filters.category === "all" ? tiers : [filters.category];
  const filtered = Boolean(filters.query.trim() || filters.year);
  for (const tier of activeTiers) {
    const sections = groupSections(current.visible, tier);
    if (!sections.length && filtered && filters.category === "all") continue;
    const title = t(tierLabelKey[tier]) + " (" + sections.length.toLocaleString(language) + ")";
    if (!sections.length) {
      const line = element("p", title);
      line.className = "zero";
      groups.append(line);
      continue;
    }
    const details = element("details");
    details.append(element("summary", title));
    details.addEventListener("toggle", () => {
      appendBatch(details, sections, renderGroupCard);
    }, { once: true });
    groups.append(details);
  }
  if (!groups.children.length) {
    const line = element("p", t(current.rows.length ? "noMatches" : "noDuplicatesFound"));
    line.className = "zero";
    groups.append(line);
  }
  updateCleanupBar();
}

function applyScan(result) {
  selected.clear();
  closePreview();
  const rows = duplicateRows(result);
  const years = distribution(rows);
  const groupById = new Map(result.groups.map(g => [g.id, g]));
  const tierByItem = new WeakMap();
  for (const group of result.groups) {
    for (const item of group.members) tierByItem.set(item, group.tier);
  }
  current = {
    result,
    rows,
    years,
    groupById,
    tierByItem,
    folder: choiceById.get(folderSelect.value),
    trash: findTrashFolder(allAccounts, folderSelect.value),
    visible: [],
  };
  renderSummary(result);
  renderYearOptions(years);
  warning.hidden = !result.unverified;
  renderView();
  results.hidden = false;
}

function showMoveSummary(text, failed = [], error = false) {
  moveSummary.classList.toggle("error", error);
  moveSummary.textContent = text;
  moveFailures.replaceChildren();
  if (failed.length) {
    moveFailures.append(element("h3", t("failedListHeading", failed.length.toLocaleString(language))));
    appendBatch(moveFailures, failed, ({ item, error: reason }) => {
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
  moveSummarySection.hidden = false;
}

function setControlsDisabled(disabled) {
  folderSelect.disabled = scanBtn.disabled = disabled;
  query.disabled = tierSelect.disabled = yearSelect.disabled = sortSelect.disabled = disabled;
  delimiter.disabled = exportCsv.disabled = disabled;
  updateCleanupBar();
}

async function exportReport() {
  if (!current || exportCsv.disabled) return;
  exportCsv.disabled = delimiter.disabled = true;
  const sep = delimiter.value === "tab" ? "\t" : (delimiter.value || ";");
  showExport(t("saving"));
  try {
    const blob = duplicatesCsv(current.visible, current.folder, sep, current.result.unverified);
    await saveIndex(browser.downloads, blob, duplicatesFilename(current.folder));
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

async function runMove() {
  if (!current || !activePlan || !confirmMove.checked || moving) return;
  // Request optional permission as the very first async call to preserve user input context.
  const granted = browser.permissions?.request
    ? await browser.permissions.request({ permissions: ["messagesMove"] })
    : true;
  if (!granted) {
    showMoveSummary(t("movePermissionDenied"), [], true);
    return;
  }
  const plan = activePlan;
  const size = Number(batchSize.value) || defaultBatchSize;
  const rawRetries = maxRetries.value === "" ? defaultMaxRetries : Number(maxRetries.value);
  const retries = Number.isInteger(rawRetries) ? rawRetries : defaultMaxRetries;
  closePreview();
  moveSummarySection.hidden = true;
  moveFailures.replaceChildren();
  moving = true;
  setControlsDisabled(true);
  moveProgressSection.hidden = false;
  moveProgress.max = Math.max(1, plan.items.length);
  moveProgress.value = 0;

  const controller = new AbortController();
  const abort = () => controller.abort();
  cancelMove.onclick = abort;
  window.addEventListener("pagehide", abort);

  try {
    const summary = await moveDuplicates(browser, {
      items: plan.items,
      localIds: current.result.localIds,
      destinationId: plan.destinationId,
      sourceId: plan.from.id,
      batchSize: size,
      maxRetries: retries,
      signal: controller.signal,
      onProgress(info) {
        moveProgress.value = info.processed;
        moveStatus.textContent = info.retrying
          ? t("movingRetry", info.attempt, info.batch, info.batches)
          : t("movingProgress", info.batch, info.batches, info.processed, info.total, info.moved, info.failed);
      },
    });
    const summaryText = summary.canceled
      ? t("moveCanceled", summary.moved, summary.failed.length, summary.skipped)
      : summary.failed.length
        ? t("movePartial", summary.moved, summary.total, summary.failed.length)
        : t("moveDone", summary.moved, summary.total);
    moveProgressSection.hidden = true;
    if (summary.moved > 0) {
      show(t("rescanning"));
      const progress = (stage, done, total) => show(
        stage === "hashing"
          ? t("scanningContent", done, total)
          : t("reading", t("scanFolder"), done),
      );
      try {
        const fresh = await scanFolderDuplicates(browser, folderSelect.value, new AbortController().signal, progress);
        if (fresh.changed) {
          showMoveSummary(summaryText + " " + t("rescanDeferred"), summary.failed, true);
        } else {
          applyScan(fresh);
          show(t("rescanDone"));
          showMoveSummary(summaryText + " " + t("rescanDone"), summary.failed, summary.failed.length > 0);
        }
      } catch {
        showMoveSummary(summaryText + " " + t("rescanDeferred"), summary.failed, true);
      }
    } else {
      showMoveSummary(summaryText, summary.failed, summary.failed.length > 0);
    }
  } finally {
    window.removeEventListener("pagehide", abort);
    cancelMove.onclick = null;
    moving = false;
    moveProgressSection.hidden = true;
    setControlsDisabled(false);
  }
}

function reset() {
  current = null;
  selected.clear();
  renderedGuards.clear();
  closePreview();
  cleanupBar.hidden = true;
  moveProgressSection.hidden = true;
  moveSummarySection.hidden = true;
  moveFailures.replaceChildren();
  moveStatus.textContent = "";
  query.value = "";
  tierSelect.value = "all";
  yearSelect.value = "";
  sortSelect.value = "newest";
  counts.replaceChildren();
  timeline.replaceChildren();
  groups.replaceChildren();
  visibleCount.textContent = "";
  showExport("");
  results.hidden = true;
  scanBtn.disabled = !folderSelect.value;
  show("");
}

async function start(event) {
  event.preventDefault();
  if (scanBtn.disabled) return;
  reset();
  const controller = new AbortController();
  const abort = () => controller.abort();
  cancelBtn.onclick = abort;
  window.addEventListener("pagehide", abort);
  folderSelect.disabled = scanBtn.disabled = true;
  cancelBtn.hidden = false;
  const progress = (stage, done, total) => show(
    stage === "hashing"
      ? t("scanningContent", done, total)
      : t("reading", t("scanFolder"), done),
  );
  progress("reading", 0, 0);
  try {
    const result = await scanFolderDuplicates(browser, folderSelect.value, controller.signal, progress);
    if (result.changed) return show(t("folderChanged"), true);
    applyScan(result);
    show(t("scanDone"));
  } catch {
    show(t(controller.signal.aborted ? "scanCanceled" : "scanFailed"), !controller.signal.aborted);
  } finally {
    window.removeEventListener("pagehide", abort);
    cancelBtn.onclick = null;
    cancelBtn.hidden = true;
    folderSelect.disabled = scanBtn.disabled = false;
  }
}

async function initialize() {
  const selection = await browser.runtime.sendMessage({ token: location.hash.slice(1) });
  allAccounts = await browser.accounts.list(true);
  allChoices = folderChoices(allAccounts);
  if (!allChoices.length) return show(t("needFolders"), true);
  choiceById.clear();
  folderSelect.add(new Option(t("chooseFolder"), ""));
  for (const choice of allChoices) {
    choiceById.set(choice.id, choice);
    folderSelect.add(new Option(choice.account + " / " + choice.path, choice.id));
  }
  if (selection?.folderId) folderSelect.value = selection.folderId;
  if (!folderSelect.value) folderSelect.value = "";
  folderSelect.addEventListener("change", reset);
  query.addEventListener("input", renderView);
  tierSelect.addEventListener("change", renderView);
  yearSelect.addEventListener("change", renderView);
  sortSelect.addEventListener("change", renderView);
  exportCsv.addEventListener("click", exportReport);
  const selectTierCopies = tier => {
    if (!current || !canMoveToTrash()) return;
    // Clear any prior manual choices within this tier first so keeper rule is never violated.
    for (const group of current.result.groups) {
      if (group.tier !== tier) continue;
      for (const item of group.members) selected.delete(item);
    }
    const items = tier === "uncertain"
      ? recommendedUncertain(current.result)
      : recommendedIdentical(current.result);
    for (const item of items) selected.add(item);
    closePreview();
    renderView();
  };
  selectIdenticalBtn.addEventListener("click", () => selectTierCopies("identical"));
  selectUncertainBtn.addEventListener("click", () => selectTierCopies("uncertain"));
  clearSelectionBtn.addEventListener("click", () => {
    selected.clear();
    closePreview();
    renderView();
  });
  previewMoveBtn.addEventListener("click", openPreview);
  confirmMove.addEventListener("change", () => {
    startMove.disabled = !confirmMove.checked || moving;
  });
  closePreviewBtn.addEventListener("click", closePreview);
  startMove.addEventListener("click", runMove);
  form.addEventListener("submit", start);
  form.hidden = false;
  reset();
}

initialize().catch(() => show(t("foldersFailed"), true));
