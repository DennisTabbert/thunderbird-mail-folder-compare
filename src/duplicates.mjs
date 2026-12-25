// SPDX-License-Identifier: MPL-2.0
import { metadata } from "./compare.mjs";
import { filename, header, row } from "./csv.mjs";
import { isMailFolder, messagePages } from "./index.mjs";
import { batchSizes, defaultBatchSize, defaultMaxRetries, retryOptions } from "./sync.mjs";

export { batchSizes, defaultBatchSize, defaultMaxRetries, retryOptions };
export const tiers = ["identical", "probable", "uncertain"];

export function findTrashFolder(accounts, folderId) {
  function visit(folder, path, account, out) {
    const parts = [...path, folder.name];
    if (isMailFolder(folder)) {
      const isTrash = Boolean(folder.specialUse?.includes("trash") || folder.type === "trash");
      out.push({ id: folder.id, account, path: parts.join(" / "), isTrash });
    }
    for (const child of folder.subFolders ?? []) visit(child, parts, account, out);
  }
  for (const account of accounts ?? []) {
    const folders = [];
    for (const rootChild of account.rootFolder?.subFolders ?? []) {
      visit(rootChild, [], account.name, folders);
    }
    if (!folders.some(f => f.id === folderId)) continue;
    const trash = folders.find(f => f.isTrash);
    if (!trash) return { folder: null, isSourceTrash: false };
    return {
      folder: { id: trash.id, account: trash.account, path: trash.path },
      isSourceTrash: trash.id === folderId,
    };
  }
  return { folder: null, isSourceTrash: false };
}

const encoder = new TextEncoder();

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function isEncryptedType(contentType) {
  const lower = (contentType ?? "").toLowerCase();
  return lower.startsWith("multipart/encrypted") || lower.startsWith("application/pkcs7-mime");
}

function collectTextParts(part, out) {
  if (!part) return true;
  const type = (part.contentType ?? "").toLowerCase();
  if (type === "text/x-moz-deleted") return true;
  if (isEncryptedType(type) || part.decryptionStatus === "fail") return false;
  if (typeof part.body === "string") {
    out.push([type, part.body.replace(/\r\n/g, "\n")]);
  }
  for (const child of part.parts ?? []) {
    if (!collectTextParts(child, out)) return false;
  }
  return true;
}

// Compute a deterministic SHA-256 fingerprint of decoded text bodies and attachment bytes.
// Returns null if content cannot be fully verified (headers-only, encrypted, or read error).
export async function fingerprintMessage(messages, localId, headersOnly = false) {
  if (!Number.isInteger(localId) || headersOnly) return null;
  try {
    const full = await messages.getFull(localId, { decrypt: false });
    if (!full || full.decryptionStatus === "fail") return null;
    const textParts = [];
    if (!collectTextParts(full, textParts)) return null;

    const rawAttachments = (await messages.listAttachments?.(localId)) ?? [];
    const activeAttachments = rawAttachments
      .filter(att => (att.contentType ?? "").toLowerCase() !== "text/x-moz-deleted")
      .sort((a, b) =>
        (a.name ?? "").localeCompare(b.name ?? "") ||
        (a.contentType ?? "").localeCompare(b.contentType ?? "") ||
        (a.size ?? 0) - (b.size ?? 0) ||
        (a.partName ?? "").localeCompare(b.partName ?? ""),
      );

    const attachments = [];
    for (const att of activeAttachments) {
      if (!messages.getAttachmentFile) return null;
      const file = await messages.getAttachmentFile(localId, att.partName);
      if (!file) return null;
      const bytes = new Uint8Array(await file.arrayBuffer());
      attachments.push([att.name ?? "", (att.contentType ?? "").toLowerCase(), bytes.byteLength, await sha256Hex(bytes)]);
    }

    if (!textParts.length && !attachments.length) return null;
    return await sha256Hex(encoder.encode(JSON.stringify({ textParts, attachments })));
  } catch {
    return null;
  }
}

function groupBy(items, keyOf) {
  const map = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

function partitionCandidates(items) {
  const byId = groupBy(items, item => item.messageId);
  const idBuckets = [];
  const remaining = [];
  for (const bucket of byId.values()) {
    if (bucket.length > 1) idBuckets.push(bucket);
    else remaining.push(bucket[0]);
  }
  for (const item of items) {
    if (!item.messageId) remaining.push(item);
  }
  const byKey = groupBy(remaining, item => item.key);
  const metadataBuckets = [...byKey.values()].filter(bucket => bucket.length > 1);
  return { idBuckets, metadataBuckets };
}

function orderMembers(members) {
  // Keep the largest known copy (or earliest on tie) as recommended original.
  return [...members].sort((a, b) => {
    const sizeA = Number.isSafeInteger(a.size) && a.size > 0 ? a.size : -1;
    const sizeB = Number.isSafeInteger(b.size) && b.size > 0 ? b.size : -1;
    return sizeB - sizeA;
  });
}

function classifySubgroup(sub, contentHashes) {
  const hashes = sub.map(item => contentHashes?.get(item) ?? null);
  const uniqueHashes = new Set(hashes.filter(Boolean));
  if (uniqueHashes.size > 1) {
    return { tier: "uncertain", reason: "dupContentMismatch", members: orderMembers(sub), contentHash: null };
  }
  if (uniqueHashes.size === 1 && hashes.every(Boolean)) {
    return { tier: "identical", reason: "dupIdentical", members: orderMembers(sub), contentHash: [...uniqueHashes][0] };
  }
  return { tier: "probable", reason: "dupProbable", members: orderMembers(sub), contentHash: null };
}

export function classifyDuplicates(items, contentHashes = null) {
  const { idBuckets, metadataBuckets } = partitionCandidates(items);
  const rawGroups = [];

  for (const bucket of idBuckets) {
    const byKey = new Map();
    for (const item of bucket) {
      const k = item.key ?? "";
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(item);
    }
    const leftovers = [];
    let formedValid = false;
    for (const [key, sub] of byKey) {
      if (key && sub.length > 1) {
        rawGroups.push(classifySubgroup(sub, contentHashes));
        formedValid = true;
      } else {
        leftovers.push(...sub);
      }
    }
    if (leftovers.length > 1) {
      rawGroups.push({ tier: "uncertain", reason: "dupMetadataMismatch", members: orderMembers(leftovers), contentHash: null });
    } else if (leftovers.length === 1 && !formedValid) {
      rawGroups.push({ tier: "uncertain", reason: "dupMetadataMismatch", members: orderMembers(bucket), contentHash: null });
    }
  }

  for (const bucket of metadataBuckets) {
    const hashes = bucket.map(item => contentHashes?.get(item) ?? null);
    const uniqueHashes = new Set(hashes.filter(Boolean));
    const sameContent = uniqueHashes.size === 1 && hashes.every(Boolean);
    rawGroups.push({
      tier: "uncertain",
      reason: sameContent ? "dupMissingIdSameContent" : "dupMissingId",
      members: orderMembers(bucket),
      contentHash: sameContent ? [...uniqueHashes][0] : null,
    });
  }

  const tierRank = new Map(tiers.map((tier, index) => [tier, index]));
  rawGroups.sort((a, b) => tierRank.get(a.tier) - tierRank.get(b.tier));
  const groups = rawGroups.map((group, index) => ({ id: index + 1, ...group }));

  const identicalGroups = groups.filter(g => g.tier === "identical");
  const probableGroups = groups.filter(g => g.tier === "probable");
  const uncertainGroups = groups.filter(g => g.tier === "uncertain");
  const removableIdentical = identicalGroups.reduce((sum, g) => sum + g.members.length - 1, 0);
  const removableProbable = probableGroups.reduce((sum, g) => sum + g.members.length - 1, 0);
  const removableUncertain = uncertainGroups.reduce((sum, g) => sum + g.members.length - 1, 0);

  return {
    totalMessages: items.length,
    groups,
    identicalGroups: identicalGroups.length,
    probableGroups: probableGroups.length,
    uncertainGroups: uncertainGroups.length,
    removableIdentical,
    removableProbable,
    removableUncertain,
  };
}

async function folderCount(folders, id) {
  const { totalMessageCount } = await folders.getFolderInfo(id);
  return Number.isInteger(totalMessageCount) && totalMessageCount >= 0 ? totalMessageCount : null;
}

export async function scanFolderDuplicates(api, folderId, signal, progress) {
  if (!folderId) throw new Error("Invalid selection");
  const before = await folderCount(api.folders, folderId);
  const items = [];
  const localIds = new WeakMap();
  const headersOnly = new WeakMap();
  for await (const page of messagePages(api.messages, folderId, signal)) {
    for (const msg of page) {
      const item = metadata(msg);
      if (Number.isInteger(msg?.id)) localIds.set(item, msg.id);
      if (msg?.headersOnly) headersOnly.set(item, true);
      items.push(item);
    }
    progress?.("reading", items.length, 0);
  }
  const after = await folderCount(api.folders, folderId);
  signal.throwIfAborted();
  const changed = [before, after].some(value => value !== null && value !== items.length);
  if (changed) return { changed: true };

  // Hash content and attachments only for duplicate candidates, never unique messages.
  const { idBuckets, metadataBuckets } = partitionCandidates(items);
  const candidates = [...idBuckets, ...metadataBuckets].flat();
  const contentHashes = new WeakMap();
  for (let i = 0; i < candidates.length; i++) {
    signal.throwIfAborted();
    const item = candidates[i];
    const hash = await fingerprintMessage(api.messages, localIds.get(item), Boolean(headersOnly.get(item)));
    signal.throwIfAborted();
    contentHashes.set(item, hash);
    progress?.("hashing", i + 1, candidates.length);
  }

  return {
    ...classifyDuplicates(items, contentHashes),
    unverified: before === null || after === null,
    localIds,
  };
}

// Adapter compatible with distribution() and selectRows() from report.mjs.
export function duplicateRows(result) {
  const rows = [];
  for (const group of result.groups) {
    group.members.forEach((item, indexInGroup) => {
      const year = item.sent === null ? "unknown" : String(new Date(item.sent).getUTCFullYear());
      rows.push({
        item,
        side: "source",
        category: group.tier,
        group: group.id,
        reason: group.reason,
        year,
        duplicate: { id: group.id, total: group.members.length },
        indexInGroup,
        keep: indexInGroup === 0,
      });
    });
  }
  return rows;
}

export function groupSections(rows, tier) {
  const map = new Map();
  for (const entry of rows) {
    if (entry.category !== tier) continue;
    if (!map.has(entry.group)) {
      map.set(entry.group, {
        id: entry.group,
        tier: entry.category,
        reason: entry.reason,
        total: entry.duplicate.total,
        entries: [],
      });
    }
    map.get(entry.group).entries.push(entry);
  }
  return [...map.values()];
}

const csvColumns = [
  "tier", "reason", "group_id", "group_size", "recommended_action",
  "account", "folder", "message_id", "subject", "from",
  "date_utc", "size_bytes", "counts_verified",
];

export function duplicatesCsv(entries, folder, delimiter, unverified) {
  const chunks = [header(delimiter, csvColumns)];
  let lines = [];
  for (const { category, reason, group, duplicate, keep, item } of entries) {
    const action = category === "uncertain" ? "review" : (keep ? "keep" : "duplicate");
    lines.push(row([
      category, reason, group, duplicate.total, action,
      folder.account, folder.path, item.messageId, item.subject, item.author,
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

export function duplicatesFilename(folder, now = new Date()) {
  return filename("duplicates_" + folder.account, folder.path.replaceAll(" / ", "_"), now);
}

export function eligibleDuplicateItems(result, allowedTiers = ["identical", "probable"]) {
  const allowed = new Set(allowedTiers);
  const set = new Set();
  for (const group of result.groups) {
    if (!allowed.has(group.tier)) continue;
    for (const item of group.members) set.add(item);
  }
  return set;
}

function recommendedByTier(result, tier) {
  const items = [];
  for (const group of result.groups) {
    if (group.tier === tier) items.push(...group.members.slice(1));
  }
  return items;
}

export function recommendedIdentical(result) {
  return recommendedByTier(result, "identical");
}

export function recommendedUncertain(result) {
  return recommendedByTier(result, "uncertain");
}

// Build a validated move plan for moving selected duplicates to Trash.
// Uncertain groups are excluded by default unless options.allowUncertain is true.
// At least one copy per group MUST always remain in source.
export function createMovePlan(result, selectedSet, sourceFolder, backupFolder, options = {}) {
  if (!sourceFolder?.id || !backupFolder?.id || sourceFolder.id === backupFolder.id) {
    throw new Error("Invalid folders");
  }
  const allowUncertain = Boolean(options.allowUncertain);
  const items = [];
  let keptOriginals = 0;
  let groupsAffected = 0;
  let uncertainCount = 0;
  for (const group of result.groups) {
    if (group.tier === "uncertain" && !allowUncertain) continue;
    const chosen = group.members.filter(item => selectedSet.has(item));
    if (!chosen.length) continue;
    if (chosen.length >= group.members.length) {
      throw new Error("At least one copy per group must remain");
    }
    items.push(...chosen);
    keptOriginals += group.members.length - chosen.length;
    groupsAffected++;
    if (group.tier === "uncertain") uncertainCount += chosen.length;
  }
  return {
    items,
    keptOriginals,
    groupsAffected,
    uncertainCount,
    from: sourceFolder,
    to: backupFolder,
    destinationId: backupFolder.id,
    unverified: Boolean(result.unverified),
  };
}

function wait(ms, signal) {
  if (signal?.aborted || ms <= 0) return Promise.resolve();
  return new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
}

// Move-only batch executor for moving selected duplicate copies to a backup folder.
// Never invokes messages.delete.
export async function moveDuplicates(api, {
  items, localIds, destinationId, sourceId,
  batchSize = defaultBatchSize, maxRetries = defaultMaxRetries,
  retryDelayMs = 800, signal, onProgress,
}) {
  if (typeof destinationId !== "string" || !destinationId.length || destinationId === sourceId) {
    throw new Error("Invalid destination");
  }
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 100) {
    throw new Error("Invalid batch size");
  }
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 5) {
    throw new Error("Invalid retry count");
  }
  if (!Array.isArray(items)) throw new Error("Invalid items");

  const queue = [];
  const failed = [];
  for (const item of items) {
    const id = localIds?.get(item);
    if (Number.isInteger(id)) queue.push({ item, id });
    else failed.push({ item, error: "missingId" });
  }

  const chunks = [];
  for (let i = 0; i < queue.length; i += batchSize) {
    chunks.push(queue.slice(i, i + batchSize));
  }

  const total = items.length;
  let moved = 0;
  let processed = failed.length;
  let canceled = false;
  let retriesUsed = 0;

  const report = (batch, retrying = false, attempt = 0) => {
    onProgress?.({
      processed, moved, failed: failed.length, total,
      batch, batches: chunks.length, retrying, attempt,
    });
  };
  report(0);

  for (let i = 0; i < chunks.length; i++) {
    if (signal?.aborted) {
      canceled = true;
      break;
    }
    const chunk = chunks[i];
    const batch = i + 1;
    let ok = false;
    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (attempt > 0) {
        retriesUsed++;
        report(batch, true, attempt);
        await wait(retryDelayMs * attempt, signal);
        if (signal?.aborted) {
          canceled = true;
          break;
        }
      }
      try {
        await api.messages.move(chunk.map(entry => entry.id), destinationId);
        ok = true;
        break;
      } catch (error) {
        lastError = error;
        if (signal?.aborted) {
          canceled = true;
          break;
        }
      }
    }

    if (canceled) break;

    if (ok) {
      moved += chunk.length;
      processed += chunk.length;
      report(batch);
      continue;
    }

    if (chunk.length === 1) {
      failed.push({ item: chunk[0].item, error: lastError?.message || "moveFailed" });
      processed += 1;
      report(batch);
      continue;
    }

    for (const entry of chunk) {
      if (signal?.aborted) {
        canceled = true;
        break;
      }
      try {
        await api.messages.move([entry.id], destinationId);
        moved += 1;
      } catch (error) {
        failed.push({ item: entry.item, error: error?.message || "moveFailed" });
      }
      processed += 1;
      report(batch);
    }
    if (canceled) break;
  }

  const skipped = total - moved - failed.length;
  return { total, moved, failed, skipped, canceled, retriesUsed };
}
