// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { compare, compareFolders, folderChoices, metadata } from "../src/compare.mjs";

const header = {
  id: 17, headerMessageId: "one@example.invalid", subject: "Re: Plan 🌲",
  author: '"Example, Sam" <sam@example.invalid>', date: new Date("2026-03-20T08:00:00+01:00"),
  size: 100, flagged: false, read: true,
};
const mail = overrides => metadata({ ...header, ...overrides });

test("folder choices preserve nested names and account identity, skip virtual folders", () => {
  const account = id => ({
    name: id, rootFolder: { subFolders: [
      { id: id + "1", name: "Team", accountId: id, subFolders: [
        { id: id + "2", name: "Inbox", accountId: id },
      ] },
      ...["isVirtual", "isUnified", "isTag", "isRoot"].map(flag =>
        ({ id: id + flag, name: flag, accountId: id, [flag]: true })),
    ] },
  });
  const choices = folderChoices([account("A"), account("B")]);
  assert.equal(choices.length, 4);
  assert.deepEqual(choices[3], { id: "B2", account: "B", path: "Team / Inbox" });
});

test("same instant, normalized ID and sender, different sizes, flags, local IDs and labels", () => {
  const target = mail({
    id: 999, headerMessageId: " <one@example.invalid> ", size: 777, read: false, flagged: true,
    author: "sam@example.invalid", date: new Date("2026-03-20T07:00:00Z"), tags: ["label"],
  });
  const result = compare([mail()], [target]);
  assert.equal(result.matched, 1);
  assert.equal(result.uncertain.length, 0);
  assert.equal(result.onlySource.length + result.onlyTarget.length, 0);
  assert.equal("id" in target, false);
});

test("3 vs 2 includes one extra occurrence and two duplicate groups", () => {
  const a = mail();
  const extra = mail({ size: 150 });
  const result = compare([extra, a, a], [a, a]);
  assert.equal(result.matched, 2);
  assert.deepEqual(result.extraSource, [extra]);
  assert.equal(result.onlySource.length, 0);
  assert.equal(result.duplicatesSource[0].length, 3);
  assert.equal(result.duplicatesTarget[0].length, 2);
  assert.equal(result.onlyTarget.length, 0);
});

test("reused IDs are paired by metadata, not order or size", () => {
  const a = mail();
  const b = mail({ subject: "Other" });
  const result = compare([a, b], [mail({ subject: "Other", size: 200 }), a]);
  assert.equal(result.matched, 2);
  assert.equal(result.duplicatesSource.length, 1);
  const conflict = compare([a, b], [mail({ author: "someone@example.invalid" })]);
  assert.equal(conflict.matched, 0);
  assert.equal(conflict.uncertain[0].reason, "checkId");
  assert.equal(conflict.uncertain[0].source.length, 2);
  assert.equal(conflict.uncertain[0].target.length, 1);
});

test("missing and different IDs only produce uncertain metadata matches", () => {
  const missing = mail({ headerMessageId: "" });
  const other = mail({ headerMessageId: "other@example.invalid" });
  const result = compare([missing, missing], [other]);
  assert.equal(result.matched, 0);
  assert.equal(result.uncertain[0].reason, "checkMetadata");
  assert.equal(result.uncertain[0].source.length, 2);
  assert.equal(result.duplicatesSource.length, 1);
  assert.equal(compare([mail()], [other]).uncertain.length, 1);
  assert.equal(compare([missing], [missing]).uncertain.length, 1);
});

test("a subject or local ID alone cannot establish identity", () => {
  const left = mail({ headerMessageId: "" });
  const right = mail({ headerMessageId: "", author: "other@example.invalid" });
  const result = compare([left], [right]);
  assert.deepEqual(result.onlySource, [left]);
  assert.deepEqual(result.onlyTarget, [right]);
  assert.equal(result.matched + result.uncertain.length, 0);
  const sparse = metadata({ id: 17, date: new Date(NaN) });
  assert.equal(compare([sparse], [sparse]).uncertain.length, 0);
  assert.equal(compare([mail()], [mail({ date: null })]).uncertain[0].reason, "checkId");
});

test("every occurrence belongs to exactly one outcome per side", () => {
  const items = Array.from({ length: 60 }, (_, i) => mail({
    headerMessageId: i % 4 ? String(i % 5) : "", size: i % 3 ? i : undefined,
    subject: String(i % 7), author: i % 9 ? header.author : "",
  }));
  for (let i = 0; i <= items.length; i++) {
    const left = items.slice(0, i);
    const right = items.slice(i);
    const result = compare(left, right);
    for (const [side, only, length] of [["source", result.onlySource, left.length],
      ["target", result.onlyTarget, right.length]]) {
      const uncertain = result.uncertain.flatMap(group => group[side]);
      assert.equal(result.matched + only.length + uncertain.length +
        (side === "source" ? result.extraSource : result.extraTarget).length, length);
    }
    assert.equal(compare(right, left).matched, result.matched);
  }
});

function api() {
  const messages = {
    list: async id => id === "a" ? { id: "more", messages: [header] } : { messages: [header] },
    continueList: async id => {
      assert.equal(id, "more");
      return { messages: [{ ...header, headerMessageId: "extra", subject: "New" }] };
    },
  };
  const folders = { getFolderInfo: async id => ({ totalMessageCount: id === "a" ? 2 : 1 }) };
  return { messages, folders };
}
const run = (mock) => compareFolders(mock, "a", "b", new AbortController().signal, () => {});

test("all pages read without requesting contents or changing messages", async () => {
  const result = await run(api());
  assert.equal(result.matched, 1);
  assert.equal(result.onlySource.length, 1);
  assert.equal(result.unverified, false);
  assert.equal(result.localIds.get(result.onlySource[0]), 17);
  assert.equal("id" in result.onlySource[0], false);
  await assert.rejects(compareFolders(api(), "a", "a"), /Invalid selection/);
});

test("folder changes and incomplete lists cannot silently produce differences", async () => {
  const mock = api();
  let calls = 0;
  mock.folders.getFolderInfo = async () => ({ totalMessageCount: [2, 1, 3, 1][calls++] });
  assert.deepEqual(await run(mock), { changed: true });
  mock.folders.getFolderInfo = async () => ({ totalMessageCount: -1 });
  assert.equal((await run(mock)).unverified, true);
  mock.messages.continueList = async () => { throw new Error("offline"); };
  mock.messages.abortList = async () => {};
  await assert.rejects(run(mock), /offline/);
});

test("cancel releases the active list and does not start the next folder", async () => {
  const mock = api();
  const controller = new AbortController();
  const aborted = [];
  mock.messages.abortList = async id => aborted.push(id);
  await assert.rejects(compareFolders(mock, "a", "b", controller.signal, () => controller.abort()),
    { name: "AbortError" });
  assert.deepEqual(aborted, ["more"]);
});

test("empty subjects require corroborating size, sender, timestamp and ID", () => {
  const blank = mail({ subject: "" });
  assert.equal(compare([blank], [mail({ subject: "  " })]).matched, 1);
  for (const changes of [{ size: 101 }, { subject: "A" }, { author: "other@example.invalid" },
    { date: new Date(0) }, { headerMessageId: "" }]) {
    const result = compare([blank], [mail({ subject: "", ...changes })]);
    assert.equal(result.matched, 0);
    assert.equal(result.uncertain.length, 1);
  }
  for (const size of [undefined, null, 0, -1]) {
    const sparse = mail({ subject: "", size });
    assert.equal(compare([sparse], [sparse]).uncertain.length, 1);
  }
});

test("repeated IDs without a corresponding match do not establish extra copies", () => {
  const a = mail();
  const other = mail({ subject: "Different" });
  const result = compare([a], [a, other, other]);
  assert.equal(result.matched, 1);
  assert.equal(result.duplicatesTarget.length, 1);
  assert.equal(result.extraTarget.length, 0);
  assert.deepEqual(result.onlyTarget, [other, other]);
});

test("two subjectless pairs and 27 extra occurrences are counted independently", () => {
  const left = Array.from({ length: 196 }, (_, i) =>
    mail({ headerMessageId: i + "@example.invalid", subject: i < 2 ? "" : "Synthetic " + i }));
  const right = [...left, ...left.slice(0, 27)].reverse();
  const result = compare(left, right);
  assert.equal(result.matched, 196);
  assert.equal(result.extraTarget.length, 27);
  assert.equal(result.duplicatesTarget.length, 27);
  assert.equal(result.onlySource.length + result.onlyTarget.length + result.uncertain.length, 0);
  assert.equal(compare(right, left).extraSource.length, 27);
});
