// SPDX-License-Identifier: MPL-2.0
import { isMailFolder, messagePages } from "./index.mjs";

export function folderChoices(accounts) {
  const choices = [];
  function visit(folder, path, account) {
    const parts = [...path, folder.name];
    if (isMailFolder(folder)) {
      choices.push({ id: folder.id, account, path: parts.join(" / ") });
    }
    for (const child of folder.subFolders ?? []) visit(child, parts, account);
  }
  for (const account of accounts) {
    for (const folder of account.rootFolder?.subFolders ?? []) visit(folder, [], account.name);
  }
  return choices;
}

// Keep only the metadata needed to match or display one occurrence.
// Never use a local message ID, folder UID, read flag or label for identity.
export function metadata(message) {
  const messageId = (message.headerMessageId ?? "").trim().replace(/^<([^<>]+)>$/, "$1").trim();
  const author = message.author ?? "";
  const mailbox = (author.match(/<([^<>]+)>\s*$/)?.[1] ?? author).trim();
  const subject = message.subject ?? "";
  const time = message.date?.getTime();
  const sent = Number.isFinite(time) ? time : null;
  // Two empty subjects provide no evidence. Require equal, known sizes instead.
  const title = subject.normalize("NFC").trim();
  const knownSize = Number.isSafeInteger(message.size) && message.size > 0;
  const key = sent !== null && mailbox.includes("@") && (title || knownSize)
    ? JSON.stringify([mailbox.toLowerCase(), title, Math.floor(sent / 1000), title ? null : message.size])
    : null;
  return { messageId, author, subject, sent, size: message.size, key };
}

function groupBy(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function repeats(items) {
  // A reused ID can denote different messages. Flag it for inspection only.
  const groups = groupBy(items, item => item.messageId ? "id:" + item.messageId : item.key);
  return [...groups.values()].filter(group => group.length > 1);
}

export function compare(source, target) {
  const pairs = [];
  const uncertain = [];
  const pairedKeys = new Set();
  const strong = item => item.messageId && item.key && JSON.stringify([item.messageId, item.key]);
  let left = source;
  let right = target;

  // Match occurrences, not distinct keys. Prefer identical sizes for repeated
  // copies, but never require equal byte counts across different mail servers.
  function match(keyOf) {
    const available = new Map();
    const used = new Set();
    right.forEach((item, index) => {
      const key = keyOf(item);
      if (!key) return;
      if (!available.has(key)) available.set(key, []);
      available.get(key).push(index);
    });
    left = left.filter(item => {
      const index = available.get(keyOf(item))?.pop();
      if (index === undefined) return true;
      used.add(index);
      pairs.push({ source: item, target: right[index] });
      pairedKeys.add(strong(item));
      return false;
    });
    right = right.filter((_, index) => !used.has(index));
  }
  match(item => item.size != null && item.messageId && item.key &&
    JSON.stringify([item.messageId, item.key, item.size]));
  match(strong);

  // Keep ambiguous groups intact instead of constructing arbitrary pairs.
  function collect(keyOf, reason) {
    const first = groupBy(left, keyOf);
    const second = groupBy(right, keyOf);
    for (const [key, a] of first) {
      const b = second.get(key);
      if (b) uncertain.push({ reason, source: a, target: b });
    }
    left = left.filter(item => !second.has(keyOf(item)));
    right = right.filter(item => !first.has(keyOf(item)));
  }
  collect(item => item.messageId, "checkId");
  collect(item => item.key, "checkMetadata");

  // A repeated ID alone cannot establish that the other folder has this mail.
  function split(items) {
    const only = [];
    const extra = [];
    for (const item of items) {
      if (pairedKeys.has(strong(item))) extra.push(item);
      else only.push(item);
    }
    return { only, extra };
  }
  const a = split(left);
  const b = split(right);
  return {
    matched: pairs.length, pairs, uncertain,
    onlySource: a.only, onlyTarget: b.only,
    extraSource: a.extra, extraTarget: b.extra,
    duplicatesSource: repeats(source), duplicatesTarget: repeats(target),
    sourceCount: source.length, targetCount: target.length,
  };
}

async function folderCount(folders, id) {
  const { totalMessageCount } = await folders.getFolderInfo(id);
  return Number.isInteger(totalMessageCount) && totalMessageCount >= 0 ? totalMessageCount : null;
}

export async function compareFolders(api, sourceId, targetId, signal, progress) {
  if (!sourceId || !targetId || sourceId === targetId) throw new Error("Invalid selection");
  const counts = () => Promise.all([sourceId, targetId].map(id => folderCount(api.folders, id)));
  const before = await counts();
  const localIds = new WeakMap();
  async function read(id, side) {
    const items = [];
    for await (const page of messagePages(api.messages, id, signal)) {
      for (const header of page) {
        const item = metadata(header);
        if (Number.isInteger(header?.id)) localIds.set(item, header.id);
        items.push(item);
      }
      progress(side, items.length);
    }
    return items;
  }
  const source = await read(sourceId, "source");
  const target = await read(targetId, "target");
  const after = await counts();
  signal.throwIfAborted();
  const changed = [source.length, target.length].some((total, i) =>
    [before[i], after[i]].some(value => value !== null && value !== total));
  if (changed) return { changed: true };
  return { ...compare(source, target), unverified: [...before, ...after].includes(null), localIds };
}
