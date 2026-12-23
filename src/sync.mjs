// SPDX-License-Identifier: MPL-2.0

export const defaultBatchSize = 10;
export const defaultMaxRetries = 2;
export const batchSizes = [1, 5, 10, 25, 50];
export const retryOptions = [0, 1, 2, 3];

// Only clearly missing messages are eligible for copying.
// Uncertain, matched, extra and duplicate items are never transferred.
export function eligibleItems(result, direction) {
  if (direction === "sourceToTarget") return result.onlySource;
  if (direction === "targetToSource") return result.onlyTarget;
  throw new Error("Invalid direction");
}

export function filterSelected(result, direction, selectedSet) {
  return eligibleItems(result, direction).filter(item => selectedSet.has(item));
}

export function createCopyPlan(result, direction, selectedSet, folders) {
  const source = folders?.source;
  const target = folders?.target;
  if (!source?.id || !target?.id || source.id === target.id) {
    throw new Error("Invalid folders");
  }
  const items = filterSelected(result, direction, selectedSet);
  const from = direction === "sourceToTarget" ? source : target;
  const to = direction === "sourceToTarget" ? target : source;
  return { direction, items, from, to, destinationId: to.id, unverified: Boolean(result.unverified) };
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

// Copy-only batch executor with retries and single-message isolation fallback.
// Never invokes messages.move or messages.delete.
export async function copyMessages(api, {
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
  let copied = 0;
  let processed = failed.length;
  let canceled = false;
  let retriesUsed = 0;

  const report = (batch, retrying = false, attempt = 0) => {
    onProgress?.({
      processed, copied, failed: failed.length, total,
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
        await api.messages.copy(chunk.map(entry => entry.id), destinationId);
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
      copied += chunk.length;
      processed += chunk.length;
      report(batch);
      continue;
    }

    if (chunk.length === 1) {
      failed.push({ item: chunk[0].item, error: lastError?.message || "copyFailed" });
      processed += 1;
      report(batch);
      continue;
    }

    // Isolate a failing batch one message at a time so healthy entries still copy.
    for (const entry of chunk) {
      if (signal?.aborted) {
        canceled = true;
        break;
      }
      try {
        await api.messages.copy([entry.id], destinationId);
        copied += 1;
      } catch (error) {
        failed.push({ item: entry.item, error: error?.message || "copyFailed" });
      }
      processed += 1;
      report(batch);
    }
    if (canceled) break;
  }

  const skipped = total - copied - failed.length;
  return { total, copied, failed, skipped, canceled, retriesUsed };
}
