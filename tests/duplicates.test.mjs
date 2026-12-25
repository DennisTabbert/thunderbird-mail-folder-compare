// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { metadata } from "../src/compare.mjs";
import {
  classifyDuplicates, createMovePlan, duplicateRows, duplicatesCsv,
  duplicatesFilename, eligibleDuplicateItems, findTrashFolder, fingerprintMessage,
  groupSections, moveDuplicates, recommendedIdentical, recommendedUncertain, scanFolderDuplicates,
} from "../src/duplicates.mjs";
import { distribution, selectRows } from "../src/report.mjs";

const makeMsg = (id, overrides = {}) => ({
  id,
  headerMessageId: `${id}@example.invalid`,
  subject: `Subject ${id}`,
  author: "alice@example.invalid",
  date: new Date("2025-04-10T12:00:00Z"),
  size: 200,
  ...overrides,
});

const makeItem = (id, overrides = {}) => metadata(makeMsg(id, overrides));

function mockFile(text) {
  const data = new TextEncoder().encode(text);
  return { async arrayBuffer() { return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength); } };
}

test("fingerprintMessage hashes text and attachments and rejects encrypted or headers-only", async () => {
  const api = {
    async getFull(id) {
      if (id === 1) {
        return {
          contentType: "multipart/mixed",
          parts: [
            { contentType: "text/plain", body: "Hello\r\nWorld" },
            { contentType: "text/x-moz-deleted", body: "ignored" },
          ],
        };
      }
      if (id === 2) {
        return { contentType: "text/plain", body: "Hello\nWorld" };
      }
      if (id === 3) {
        return { contentType: "multipart/encrypted", parts: [] };
      }
      return { contentType: "text/plain", decryptionStatus: "fail", body: "cipher" };
    },
    async listAttachments(id) {
      if (id === 1 || id === 2) {
        return [{ partName: "1.2", name: "a.txt", contentType: "text/plain", size: 3 }];
      }
      return [];
    },
    async getAttachmentFile() {
      return mockFile("abc");
    },
  };
  const h1 = await fingerprintMessage(api, 1, false);
  const h2 = await fingerprintMessage(api, 2, false);
  assert.ok(h1);
  assert.equal(h1, h2);
  assert.equal(await fingerprintMessage(api, 1, true), null);
  assert.equal(await fingerprintMessage(api, 3, false), null);
  assert.equal(await fingerprintMessage(api, 4, false), null);
  assert.equal(await fingerprintMessage(api, undefined, false), null);
});

test("classifyDuplicates separates identical, probable and uncertain tiers accurately", () => {
  const idA1 = makeItem(1, { headerMessageId: "dup@example.invalid", subject: "Same", size: 100 });
  const idA2 = makeItem(2, { headerMessageId: "dup@example.invalid", subject: "Same", size: 120 });
  const prob1 = makeItem(3, { headerMessageId: "prob@example.invalid", subject: "Prob" });
  const prob2 = makeItem(4, { headerMessageId: "prob@example.invalid", subject: "Prob" });
  const diff1 = makeItem(5, { headerMessageId: "diff@example.invalid", subject: "Diff" });
  const diff2 = makeItem(6, { headerMessageId: "diff@example.invalid", subject: "Diff" });
  const meta1 = makeItem(7, { headerMessageId: "reused@example.invalid", subject: "One" });
  const meta2 = makeItem(8, { headerMessageId: "reused@example.invalid", subject: "Two" });
  const noId1 = makeItem(9, { headerMessageId: "", subject: "NoID", size: 50 });
  const noId2 = makeItem(10, { headerMessageId: "", subject: "NoID", size: 50 });
  const unique = makeItem(11, { headerMessageId: "unique@example.invalid", subject: "Unique" });

  const hashes = new WeakMap([
    [idA1, "aaa"], [idA2, "aaa"],
    [prob1, "bbb"], [prob2, null],
    [diff1, "ccc"], [diff2, "ddd"],
    [noId1, "eee"], [noId2, "eee"],
  ]);

  const result = classifyDuplicates(
    [idA1, idA2, prob1, prob2, diff1, diff2, meta1, meta2, noId1, noId2, unique],
    hashes,
  );
  assert.equal(result.totalMessages, 11);
  assert.equal(result.identicalGroups, 1);
  assert.equal(result.probableGroups, 1);
  assert.equal(result.uncertainGroups, 3);
  assert.equal(result.removableIdentical, 1);
  assert.equal(result.removableProbable, 1);
  assert.equal(result.removableUncertain, 3);

  const byReason = new Map(result.groups.map(g => [g.reason, g]));
  assert.equal(byReason.get("dupIdentical").tier, "identical");
  // Larger known size is ordered first as recommended original.
  assert.equal(byReason.get("dupIdentical").members[0], idA2);
  assert.equal(byReason.get("dupProbable").tier, "probable");
  assert.equal(byReason.get("dupContentMismatch").tier, "uncertain");
  assert.equal(byReason.get("dupMetadataMismatch").tier, "uncertain");
  assert.equal(byReason.get("dupMissingIdSameContent").tier, "uncertain");
});

test("scanFolderDuplicates hashes only candidate duplicates and detects count changes", async () => {
  const hashedIds = [];
  const msgs = [
    makeMsg(1, { headerMessageId: "same@example.invalid", subject: "Dup" }),
    makeMsg(2, { headerMessageId: "same@example.invalid", subject: "Dup" }),
    makeMsg(3, { headerMessageId: "unique@example.invalid", subject: "OnlyOnce" }),
  ];
  const api = {
    folders: { getFolderInfo: async () => ({ totalMessageCount: 3 }) },
    messages: {
      list: async () => ({ messages: msgs }),
      async getFull(id) {
        hashedIds.push(id);
        return { contentType: "text/plain", body: "Same body" };
      },
      async listAttachments() { return []; },
    },
  };
  const stages = [];
  const result = await scanFolderDuplicates(api, "f1", new AbortController().signal, (stage, done, total) => {
    stages.push([stage, done, total]);
  });
  assert.deepEqual(hashedIds, [1, 2]);
  assert.equal(result.identicalGroups, 1);
  assert.equal(result.unverified, false);
  assert.ok(stages.some(([s, d, t]) => s === "hashing" && d === 2 && t === 2));

  // Changed folder count aborts result safely.
  let call = 0;
  api.folders.getFolderInfo = async () => ({ totalMessageCount: [3, 4][call++] });
  assert.deepEqual(await scanFolderDuplicates(api, "f1", new AbortController().signal), { changed: true });

  // Unknown folder count marks result unverified.
  api.folders.getFolderInfo = async () => ({ totalMessageCount: -1 });
  assert.equal((await scanFolderDuplicates(api, "f1", new AbortController().signal)).unverified, true);
});

test("createMovePlan enforces keeper rule, excludes uncertain and rejects same folder", () => {
  const i1 = makeItem(1, { headerMessageId: "x@example.invalid", subject: "X" });
  const i2 = makeItem(2, { headerMessageId: "x@example.invalid", subject: "X" });
  const u1 = makeItem(3, { headerMessageId: "", subject: "U" });
  const u2 = makeItem(4, { headerMessageId: "", subject: "U" });
  const result = classifyDuplicates([i1, i2, u1, u2], new WeakMap([[i1, "h1"], [i2, "h1"]]));
  const src = { id: "src", account: "A", path: "Inbox" };
  const bak = { id: "bak", account: "A", path: "Duplicates" };

  // Recommended selection leaves 1 copy behind and ignores uncertain by default.
  const rec = new Set([...recommendedIdentical(result), u1]);
  assert.equal(eligibleDuplicateItems(result).has(u1), false);
  assert.equal(eligibleDuplicateItems(result, ["identical", "probable", "uncertain"]).has(u1), true);
  assert.deepEqual(recommendedUncertain(result), [u2]);
  const plan = createMovePlan(result, rec, src, bak);
  assert.deepEqual(plan.items, [i2]);
  assert.equal(plan.keptOriginals, 1);
  assert.equal(plan.groupsAffected, 1);
  assert.equal(plan.uncertainCount, 0);

  // Explicit opt-in includes selected uncertain copies while enforcing keeper rule.
  const optInPlan = createMovePlan(result, rec, src, bak, { allowUncertain: true });
  assert.deepEqual(optInPlan.items, [i2, u1]);
  assert.equal(optInPlan.keptOriginals, 2);
  assert.equal(optInPlan.groupsAffected, 2);
  assert.equal(optInPlan.uncertainCount, 1);

  // Selecting every copy in an identical OR uncertain group must throw.
  assert.throws(
    () => createMovePlan(result, new Set([i1, i2]), src, bak),
    /At least one copy per group must remain/,
  );
  assert.throws(
    () => createMovePlan(result, new Set([u1, u2]), src, bak, { allowUncertain: true }),
    /At least one copy per group must remain/,
  );

  // Same source and backup folder must throw.
  assert.throws(() => createMovePlan(result, rec, src, src), /Invalid folders/);
});

test("moveDuplicates batches, retries, isolates failures, cancels and never calls delete", async () => {
  const items = [makeItem(1), makeItem(2), makeItem(3)];
  const localIds = new WeakMap([[items[0], 11], [items[1], 22], [items[2], 33]]);
  const calls = [];
  let failedOnce = false;
  const api = {
    messages: {
      async move(ids, dest) {
        calls.push({ ids, dest });
        if (!failedOnce && ids.length === 3) {
          failedOnce = true;
          throw new Error("temporary");
        }
        if (ids.includes(22)) throw new Error("stuck");
      },
      async delete() { throw new Error("delete must never be called"); },
    },
  };
  const summary = await moveDuplicates(api, {
    items, localIds, destinationId: "bak", sourceId: "src",
    batchSize: 3, maxRetries: 1, retryDelayMs: 0,
  });
  assert.equal(summary.moved, 2);
  assert.equal(summary.failed.length, 1);
  assert.equal(summary.failed[0].item, items[1]);
  assert.equal(summary.skipped, 0);
  assert.equal(summary.retriesUsed, 1);

  // Cancel during retry wait exits promptly.
  const ctrl = new AbortController();
  const t0 = Date.now();
  const canceled = await moveDuplicates({
    messages: { async move() { throw new Error("offline"); } },
  }, {
    items: [items[0], items[1]], localIds, destinationId: "bak", sourceId: "src",
    batchSize: 1, maxRetries: 2, retryDelayMs: 5000, signal: ctrl.signal,
    onProgress: info => { if (info.retrying) setTimeout(() => ctrl.abort(), 10); },
  });
  assert.equal(canceled.canceled, true);
  assert.equal(canceled.skipped, 2);
  assert.ok(Date.now() - t0 < 2000);
});

test("duplicateRows reuses report.mjs distribution/selectRows and exports safe CSV", async () => {
  const i1 = makeItem(1, { headerMessageId: "a@example.invalid", subject: "=Formula", date: new Date("2024-02-01T10:00:00Z") });
  const i2 = makeItem(2, { headerMessageId: "a@example.invalid", subject: "=Formula", date: new Date("2024-02-01T10:00:00Z") });
  const result = classifyDuplicates([i1, i2], new WeakMap([[i1, "h"], [i2, "h"]]));
  const rows = duplicateRows(result);
  assert.deepEqual(distribution(rows), [{ year: "2024", source: 2, target: 0 }]);
  const filtered = selectRows(rows, { category: "identical", query: "formula" }, "de");
  assert.equal(filtered.length, 2);
  assert.equal(groupSections(filtered, "identical").length, 1);

  const folder = { account: "Local", path: "Archive / 2024" };
  const csv = await duplicatesCsv(filtered, folder, ";", false).text();
  const lines = csv.split("\r\n");
  assert.equal(lines[0].split(";").length, 13);
  assert.ok(lines[1].includes(`"'=Formula"`));
  assert.ok(lines[1].includes('"keep"'));
  assert.ok(lines[2].includes('"duplicate"'));
  assert.match(duplicatesFilename(folder, new Date(2026, 11, 23, 20, 30)), /^duplicates_Local_Archive_2024_20261223-2030\.csv$/);
});

test("findTrashFolder locates top-level and nested trash folders per account", () => {
  const accounts = [
    {
      name: "Posteo",
      rootFolder: { subFolders: [
        { accountId: "a", id: "a-in", name: "Inbox" },
        { accountId: "a", id: "a-tr", name: "Trash", specialUse: ["trash"] },
      ] },
    },
    {
      name: "Gmail",
      rootFolder: { subFolders: [
        { accountId: "b", id: "b-in", name: "Inbox" },
        { accountId: "b", id: "b-g", name: "[Gmail]", subFolders: [
          { accountId: "b", id: "b-tr", name: "Bin", specialUse: ["trash"] },
        ] },
      ] },
    },
    {
      name: "NoTrash",
      rootFolder: { subFolders: [
        { accountId: "c", id: "c-in", name: "Inbox" },
      ] },
    },
  ];
  assert.deepEqual(findTrashFolder(accounts, "a-in"), {
    folder: { id: "a-tr", account: "Posteo", path: "Trash" },
    isSourceTrash: false,
  });
  assert.deepEqual(findTrashFolder(accounts, "b-in"), {
    folder: { id: "b-tr", account: "Gmail", path: "[Gmail] / Bin" },
    isSourceTrash: false,
  });
  assert.deepEqual(findTrashFolder(accounts, "a-tr"), {
    folder: { id: "a-tr", account: "Posteo", path: "Trash" },
    isSourceTrash: true,
  });
  assert.deepEqual(findTrashFolder(accounts, "c-in"), {
    folder: null,
    isSourceTrash: false,
  });
  assert.deepEqual(findTrashFolder(accounts, "missing"), {
    folder: null,
    isSourceTrash: false,
  });
});
