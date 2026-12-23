// SPDX-License-Identifier: MPL-2.0
import { filename, header, row } from "./csv.mjs";

export const categories = [
  "onlySource", "onlyTarget", "extraSource", "extraTarget",
  "uncertain", "duplicatesSource", "duplicatesTarget", "matched",
];

const sides = ["source", "target"];
const duplicateKey = side => side === "source" ? "duplicatesSource" : "duplicatesTarget";

// One row per occurrence. Duplicate membership is a secondary annotation.
// Group numbers are assigned before filtering so exports remain comparable.
export function reportRows(result) {
  const rows = [];
  for (const side of sides) {
    const duplicates = new Map();
    result[duplicateKey(side)].forEach((group, index) => {
      const info = { id: index + 1, total: group.length };
      for (const item of group) duplicates.set(item, info);
    });
    function add(item, category, group = null, reason = "") {
      const year = item.sent === null ? "unknown" : String(new Date(item.sent).getUTCFullYear());
      rows.push({ item, side, category, group, reason, year, duplicate: duplicates.get(item) });
    }
    const suffix = side === "source" ? "Source" : "Target";
    for (const key of ["only" + suffix, "extra" + suffix]) {
      for (const item of result[key]) add(item, key);
    }
    result.uncertain.forEach((group, i) => {
      for (const item of group[side]) add(item, "uncertain", i + 1, group.reason);
    });
    result.pairs.forEach((pair, i) => add(pair[side], "matched", i + 1));
  }
  return rows;
}

export function distribution(rows) {
  const byYear = new Map();
  for (const { year, side, category } of rows) {
    if (!byYear.has(year)) byYear.set(year, { year, source: 0, target: 0 });
    if (category !== "matched") byYear.get(year)[side]++;
  }
  return [...byYear.values()].sort((a, b) => {
    if (a.year === b.year) return 0;
    if (a.year === "unknown") return 1;
    if (b.year === "unknown") return -1;
    return Number(b.year) - Number(a.year);
  });
}

function inCategory(entry, filter) {
  if (filter === "all") return true;
  if (filter === "differences") return entry.category !== "matched";
  if (filter === duplicateKey(entry.side)) return Boolean(entry.duplicate);
  return entry.category === filter;
}

export function selectRows(rows, { query = "", category = "all", year = "", sort = "newest" }, language) {
  const normalize = value => value.normalize("NFC").toLowerCase();
  const needle = normalize(query.trim());
  const selected = rows.filter(entry => {
    if (year && year !== entry.year) return false;
    if (!inCategory(entry, category)) return false;
    const { subject, author, messageId } = entry.item;
    return !needle || [subject, author, messageId].some(value => normalize(value).includes(needle));
  });
  const collator = new Intl.Collator(language, { sensitivity: "base", numeric: true });
  const field = sort === "largest" ? "size" : "sent";
  return selected.sort(({ item: a }, { item: b }) => {
    if (sort === "subject" || sort === "author") return collator.compare(a[sort], b[sort]);
    if (a[field] == null || b[field] == null) return Number(a[field] == null) - Number(b[field] == null);
    return sort === "oldest" ? a.sent - b.sent : b[field] - a[field];
  });
}

// Preserve the order of the first matching member of each group.
export function sectionItems(rows, key) {
  const members = rows.filter(entry => inCategory(entry, key));
  if (key.startsWith("only") || key.startsWith("extra")) return members;
  const duplicate = key.startsWith("duplicates");
  const groups = new Map();
  for (const entry of members) {
    const id = duplicate ? entry.duplicate.id : entry.group;
    if (!groups.has(id)) groups.set(id, { id, entries: [] });
    groups.get(id).entries.push(entry);
  }
  return [...groups.values()];
}

const columns = ["result", "side", "account", "folder", "pair_id", "uncertain_group",
  "reason", "duplicate_group", "duplicate_count", "message_id", "subject", "from",
  "date_utc", "size_bytes", "counts_verified"];

export function reportCsv(entries, folders, delimiter, unverified) {
  const chunks = [header(delimiter, columns)];
  let lines = [];
  for (const { category, side, item, group, reason, duplicate } of entries) {
    const folder = folders[side];
    lines.push(row([
      category, side, folder.account, folder.path,
      category === "matched" ? group : "", category === "uncertain" ? group : "",
      reason, duplicate?.id, duplicate?.total, item.messageId, item.subject, item.author,
      item.sent === null ? "" : new Date(item.sent).toISOString(), item.size, !unverified,
    ], delimiter));
    if (lines.length === 1000) {
      chunks.push(lines.join(""));
      lines = [];
    }
  }
  chunks.push(lines.join(""));
  return new Blob(chunks, { type: "text/csv;charset=utf-8" });
}

export function reportFilename(source, target, now = new Date()) {
  const label = ({ account, path }) => account + "_" + path.replaceAll(" / ", "_");
  return filename("compare_" + label(source), label(target), now);
}
