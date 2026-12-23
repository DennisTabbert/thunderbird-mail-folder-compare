// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { compare, metadata } from "../src/compare.mjs";
import {
  copyMessages, createCopyPlan, eligibleItems, filterSelected,
} from "../src/sync.mjs";

const make = (id, overrides = {}) => metadata({
  id,
  headerMessageId: `${id}@example.invalid`,
  subject: `Message ${id}`,
  author: "alice@example.invalid",
  date: new Date("2026-01-01T12:00:00Z"),
  size: 100 + id,
  ...overrides,
});

function sampleSetup() {
  const shared = make(1);
  const extra = make(2, { headerMessageId: "1@example.invalid", subject: "Message 1", size: 150 });
  const onlySrc = make(3);
  const onlyTgt = make(4);
  const uncSrc = make(5, { headerMessageId: "u@example.invalid", subject: "Uncertain" });
  const uncTgt = make(6, { headerMessageId: "u@example.invalid", subject: "Uncertain", author: "bob@example.invalid" });
  const result = compare([shared, extra, onlySrc, uncSrc], [shared, onlyTgt, uncTgt]);
  const folders = {
    source: { id: "src", account: "Posteo", path: "Inbox" },
    target: { id: "tgt", account: "Gmail", path: "Inbox" },
  };
  const localIds = new WeakMap([
    [shared, 1], [extra, 2], [onlySrc, 3], [onlyTgt, 4], [uncSrc, 5], [uncTgt, 6],
  ]);
  return { result, folders, localIds, shared, extra, onlySrc, onlyTgt, uncSrc, uncTgt };
}

test("eligibleItems and filterSelected allow only missing items", () => {
  const { result, shared, extra, onlySrc, onlyTgt, uncSrc, uncTgt } = sampleSetup();
  assert.deepEqual(eligibleItems(result, "sourceToTarget"), [onlySrc]);
  assert.deepEqual(eligibleItems(result, "targetToSource"), [onlyTgt]);
  assert.throws(() => eligibleItems(result, "both"), /Invalid direction/);

  const selected = new Set([shared, extra, onlySrc, onlyTgt, uncSrc, uncTgt, {}]);
  assert.deepEqual(filterSelected(result, "sourceToTarget", selected), [onlySrc]);
  assert.deepEqual(filterSelected(result, "targetToSource", selected), [onlyTgt]);
});

test("createCopyPlan resolves both directions and rejects invalid folders", () => {
  const { result, folders, onlySrc, onlyTgt, uncSrc } = sampleSetup();
  const s2t = createCopyPlan(result, "sourceToTarget", new Set([onlySrc, uncSrc]), folders);
  assert.equal(s2t.destinationId, "tgt");
  assert.equal(s2t.from.id, "src");
  assert.deepEqual(s2t.items, [onlySrc]);

  const t2s = createCopyPlan(result, "targetToSource", new Set([onlyTgt]), folders);
  assert.equal(t2s.destinationId, "src");
  assert.equal(t2s.from.id, "tgt");
  assert.deepEqual(t2s.items, [onlyTgt]);

  assert.throws(
    () => createCopyPlan(result, "sourceToTarget", new Set([onlySrc]), { source: folders.source, target: folders.source }),
    /Invalid folders/,
  );
  assert.throws(
    () => createCopyPlan(result, "invalid", new Set([onlySrc]), folders),
    /Invalid direction/,
  );
});

test("copyMessages batches copy calls and never calls move or delete", async () => {
  const items = [1, 2, 3, 4, 5].map(id => make(id));
  const localIds = new WeakMap(items.map((item, i) => [item, 100 + i]));
  const calls = [];
  const progress = [];
  const api = {
    messages: {
      async copy(ids, dest) { calls.push({ ids, dest }); },
      async move() { throw new Error("move must never be called"); },
      async delete() { throw new Error("delete must never be called"); },
    },
  };
  const summary = await copyMessages(api, {
    items, localIds, destinationId: "tgt", sourceId: "src",
    batchSize: 2, maxRetries: 1, retryDelayMs: 0,
    onProgress: info => progress.push(info),
  });
  assert.deepEqual(calls, [
    { ids: [100, 101], dest: "tgt" },
    { ids: [102, 103], dest: "tgt" },
    { ids: [104], dest: "tgt" },
  ]);
  assert.deepEqual(summary, { total: 5, copied: 5, failed: [], skipped: 0, canceled: false, retriesUsed: 0 });
  assert.equal(progress.at(-1).processed, 5);
  assert.equal(progress.at(-1).batches, 3);
});

test("copyMessages retries transient errors and reports retrying progress", async () => {
  const items = [make(1), make(2)];
  const localIds = new WeakMap([[items[0], 10], [items[1], 20]]);
  let attempts = 0;
  const retries = [];
  const api = {
    messages: {
      async copy() {
        if (++attempts === 1) throw new Error("temporary failure");
      },
    },
  };
  const summary = await copyMessages(api, {
    items, localIds, destinationId: "tgt", sourceId: "src",
    batchSize: 10, maxRetries: 2, retryDelayMs: 0,
    onProgress: info => { if (info.retrying) retries.push(info.attempt); },
  });
  assert.equal(attempts, 2);
  assert.deepEqual(retries, [1]);
  assert.deepEqual(summary, { total: 2, copied: 2, failed: [], skipped: 0, canceled: false, retriesUsed: 1 });
});

test("copyMessages isolates a failing batch so healthy messages still copy", async () => {
  const items = [make(1), make(2), make(3)];
  const localIds = new WeakMap([[items[0], 10], [items[1], 20], [items[2], 30]]);
  const copiedIds = [];
  const api = {
    messages: {
      async copy(ids) {
        if (ids.includes(20)) throw new Error("corrupt message");
        copiedIds.push(...ids);
      },
    },
  };
  const summary = await copyMessages(api, {
    items, localIds, destinationId: "tgt", sourceId: "src",
    batchSize: 3, maxRetries: 1, retryDelayMs: 0,
  });
  assert.deepEqual(copiedIds, [10, 30]);
  assert.equal(summary.copied, 2);
  assert.equal(summary.failed.length, 1);
  assert.equal(summary.failed[0].item, items[1]);
  assert.equal(summary.failed[0].error, "corrupt message");
  assert.equal(summary.copied + summary.failed.length + summary.skipped, summary.total);
  assert.equal(summary.retriesUsed, 1);
});

test("copyMessages reports missing local IDs without invoking messages.copy", async () => {
  const present = make(1);
  const missing = make(2);
  const localIds = new WeakMap([[present, 42]]);
  const calls = [];
  const api = { messages: { async copy(ids, dest) { calls.push({ ids, dest }); } } };
  const summary = await copyMessages(api, {
    items: [present, missing], localIds, destinationId: "tgt", sourceId: "src", retryDelayMs: 0,
  });
  assert.deepEqual(calls, [{ ids: [42], dest: "tgt" }]);
  assert.equal(summary.copied, 1);
  assert.equal(summary.failed.length, 1);
  assert.equal(summary.failed[0].item, missing);
  assert.equal(summary.failed[0].error, "missingId");
  assert.equal(summary.skipped, 0);
});

test("copyMessages cancels promptly during execution and retry delay", async () => {
  const items = [make(1), make(2), make(3)];
  const localIds = new WeakMap(items.map((item, i) => [item, i + 1]));
  const controller = new AbortController();
  const api = {
    messages: {
      async copy() { controller.abort(); },
    },
  };
  const midRun = await copyMessages(api, {
    items, localIds, destinationId: "tgt", sourceId: "src",
    batchSize: 1, maxRetries: 0, retryDelayMs: 0, signal: controller.signal,
  });
  assert.equal(midRun.canceled, true);
  assert.equal(midRun.copied, 1);
  assert.equal(midRun.skipped, 2);

  const retryItems = [make(1), make(2)];
  const retryCtrl = new AbortController();
  const start = Date.now();
  const duringWait = await copyMessages({
    messages: { async copy() { throw new Error("offline"); } },
  }, {
    items: retryItems, localIds: new WeakMap([[retryItems[0], 1], [retryItems[1], 2]]), destinationId: "tgt", sourceId: "src",
    batchSize: 1, maxRetries: 2, retryDelayMs: 5000, signal: retryCtrl.signal,
    onProgress: info => { if (info.retrying) setTimeout(() => retryCtrl.abort(), 10); },
  });
  assert.equal(duringWait.canceled, true);
  assert.ok(Date.now() - start < 2000);
});

test("copyMessages validates destination, batchSize and maxRetries", async () => {
  const api = { messages: { async copy() {} } };
  await assert.rejects(
    copyMessages(api, { items: [], destinationId: "same", sourceId: "same" }),
    /Invalid destination/,
  );
  await assert.rejects(
    copyMessages(api, { items: [], destinationId: "tgt", sourceId: "src", batchSize: 0 }),
    /Invalid batch size/,
  );
  await assert.rejects(
    copyMessages(api, { items: [], destinationId: "tgt", sourceId: "src", maxRetries: -1 }),
    /Invalid retry count/,
  );
});
