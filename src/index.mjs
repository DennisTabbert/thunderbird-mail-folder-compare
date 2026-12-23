// SPDX-License-Identifier: MPL-2.0
import { header, messageRow } from "./csv.mjs";

export function isMailFolder(folder) {
  return Boolean(folder?.accountId && folder.id && !folder.isRoot &&
    !folder.isVirtual && !folder.isUnified && !folder.isTag);
}

export function canInspect(accountType, online) {
  return accountType === "local" || accountType === "pop3" ||
    (accountType === "imap" && online === false);
}

async function attachmentStatus(messages, message) {
  if (message.headersOnly) return null;
  try {
    const attachments = await messages.listAttachments(message.id);
    return attachments.some(part => part.contentType !== "text/x-moz-deleted");
  } catch {
    // Incomplete or encrypted messages may be unreadable. Keep the row.
    return null;
  }
}

// Release the active Thunderbird list on cancellation or a page error.
export async function* messagePages(messages, folderId, signal) {
  let nextId;
  try {
    signal.throwIfAborted();
    let page = await messages.list(folderId);
    while (true) {
      nextId = page.id;
      signal.throwIfAborted();
      yield page.messages;
      signal.throwIfAborted();
      if (!nextId) break;
      page = await messages.continueList(nextId);
    }
  } finally {
    if (nextId) await messages.abortList(nextId).catch(() => {});
  }
}

export async function buildIndex(messages, {
  account, folder, delimiter, inspect, signal, progress,
}) {
  const chunks = [header(delimiter)];
  let count = 0;
  let unknown = 0;
  for await (const page of messagePages(messages, folder.id, signal)) {
    const rows = [];
    for (const message of page) {
      signal.throwIfAborted();
      const status = inspect() ? await attachmentStatus(messages, message) : null;
      if (status === null) unknown++;
      rows.push(messageRow(account.name, folder.name, message, status, delimiter));
      if (++count % 25 === 0) progress(count);
    }
    chunks.push(new Blob(rows));
  }
  return { blob: new Blob(chunks, { type: "text/csv;charset=utf-8" }), count, unknown };
}

// A download ID only means the save was started. Also check for a small file
// that finished before the event listener could be installed.
async function waitForSave(downloads, id) {
  const { promise, resolve } = Promise.withResolvers();
  function check(state) {
    if (state === "complete" || state === "interrupted") resolve(state);
  }
  function changed(delta) {
    if (delta.id === id) check(delta.state?.current);
  }
  downloads.onChanged.addListener(changed);
  try {
    const [item] = await downloads.search({ id });
    if (!item) throw new Error("Missing download");
    check(item.state);
    if (await promise === "interrupted") throw new Error("Download interrupted");
  } finally {
    downloads.onChanged.removeListener(changed);
  }
}

export async function saveIndex(downloads, blob, filename) {
  const url = URL.createObjectURL(blob);
  try {
    const id = await downloads.download({ url, filename, saveAs: true, conflictAction: "uniquify" });
    await waitForSave(downloads, id);
  } finally {
    URL.revokeObjectURL(url);
  }
}
