// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { filename, header, messageRow } from "../src/csv.mjs";
import { buildIndex, canInspect, isMailFolder, saveIndex } from "../src/index.mjs";

const message = {
  id: 1, headerMessageId: "test@example.invalid", subject: 'Grüße; "世界"\r\n🌱',
  author: "A", recipients: ["B", "C"], ccList: ["D"],
  date: new Date("2026-12-22T07:31:00+01:00"), size: 123, read: false, flagged: true,
  bccList: ["private"], body: "secret",
};
const options = {
  account: { name: "Test" }, folder: { id: "f", accountId: "a", name: "Inbox" },
  delimiter: ";", inspect: () => true, signal: new AbortController().signal, progress() {},
};

test("12 quoted fields, full subject, UTC and no Bcc or body", () => {
  assert.equal(header(";").split(";").length, 12);
  assert.equal(messageRow("Test", "Inbox", message, false, ";"),
    '"Test";"Inbox";"test@example.invalid";"Grüße; ""世界""\r\n🌱";"A";"B, C";"D";"2026-12-22T06:31:00.000Z";"123";"false";"true";"false"\r\n');
  const long = "x".repeat(50000);
  assert.ok(messageRow("", "", { subject: long }, null, ",").includes(long));
  assert.match(header("\t"), /^\uFEFF"account"\t"folder"/);
  assert.throws(() => header("|"));
});

test("dangerous prefixes are neutralized even after invisible characters", () => {
  for (const value of ["=1", "+1", "-1", "@test", "\ttext", "\rtext", "\ntext", " \u200b=1", "＝1"]) {
    assert.ok(messageRow(value, "", {}, null, ",").startsWith(`"'${value}",`));
  }
});

test("local timestamp and a single portable filename", () => {
  const now = new Date(2026, 11, 22, 7, 31);
  assert.equal(filename("Posteo", "Einkaufen", now), "Posteo_Einkaufen_20261222-0731.csv");
  const name = filename("../A\\B:\u0000", 'x/<>%*?"|' + "🌱".repeat(500), now);
  assert.doesNotMatch(name, /[\\/:<>%*?"|\0]|^\./);
  assert.ok(Buffer.byteLength(name) < 255);
  assert.match(name, /_20261222-0731\.csv$/);
});

test("only individual mail folders and offline-safe attachment checks", () => {
  assert.ok(isMailFolder(options.folder));
  for (const flag of ["isRoot", "isUnified", "isVirtual", "isTag"]) {
    assert.ok(!isMailFolder({ ...options.folder, [flag]: true }));
  }
  assert.ok(!isMailFolder(null));
  assert.ok(!canInspect("imap", true));
  assert.ok(!canInspect("imap", undefined));
  assert.ok(canInspect("imap", false));
  assert.ok(canInspect("local", true));
  assert.ok(!canInspect("ews", true));
});

test("pagination preserves duplicate IDs, missing IDs and unavailable attachments", async () => {
  const api = {
    async list(id) {
      assert.equal(id, "f");
      return { id: "more", messages: [message, { ...message, id: 2 }] };
    },
    async continueList(id) {
      assert.equal(id, "more");
      return { id: null, messages: [{ id: 3, headersOnly: true }, { id: 4 }] };
    },
    async listAttachments(id) {
      if (id === 4) throw new Error("unavailable");
      return id === 1 ? [{ name: "not-exported" }] : [];
    },
  };
  const { count, unknown, blob } = await buildIndex(api, options);
  assert.equal(count, 4);
  assert.equal(unknown, 2);
  assert.deepEqual([...new Uint8Array(await blob.slice(0, 3).arrayBuffer())], [239, 187, 191]);
  const text = await blob.text();
  assert.equal(text.match(/test@example.invalid/g).length, 2);
  assert.ok(!text.includes("not-exported"));
  assert.deepEqual(text.match(/"(true|false|unknown)"\r\n/g),
    ['"true"\r\n', '"false"\r\n', '"unknown"\r\n', '"unknown"\r\n']);
});

test("empty folders produce headers, online IMAP skips attachment API", async () => {
  const api = { list: async () => ({ messages: [] }) };
  const empty = await buildIndex(api, options);
  assert.equal(empty.count, 0);
  assert.equal(await empty.blob.text(), header(";").slice(1));
  let calls = 0;
  api.list = async () => ({ messages: [message] });
  api.listAttachments = async () => { calls++; return []; };
  const result = await buildIndex(api, { ...options, inspect: () => false });
  assert.equal(result.unknown, 1);
  assert.equal(calls, 0);
});

test("aborts and failed pages discard partial results and release the list", async () => {
  const released = [];
  const api = {
    list: async () => ({ id: "more", messages: [message] }),
    continueList: async () => { throw new Error("page error"); },
    abortList: async id => released.push(id),
  };
  await assert.rejects(buildIndex(api, { ...options, inspect: () => false }), /page error/);
  const controller = new AbortController();
  api.listAttachments = async () => { controller.abort(); return []; };
  await assert.rejects(buildIndex(api, { ...options, signal: controller.signal }), { name: "AbortError" });
  assert.deepEqual(released, ["more", "more"]);
});

test("save dialog, collision policy, completion, interruption and URL cleanup", async () => {
  for (const state of ["complete", "interrupted", "in_progress", "canceled"]) {
    let url, listener;
    const downloads = {
      async download(args) {
        url = args.url;
        assert.ok(url.startsWith("blob:"));
        assert.equal(args.saveAs, true);
        assert.equal(args.filename, "test.csv");
        assert.equal(args.conflictAction, "uniquify");
        if (state === "canceled") throw new Error("canceled");
        return 12;
      },
      onChanged: {
        addListener(fn) { listener = fn; },
        removeListener(fn) { assert.equal(listener, fn); listener = undefined; },
      },
      async search({ id }) {
        assert.equal(id, 12);
        if (state === "in_progress") {
          listener({ id: 15, state: { current: "interrupted" } });
          listener({ id, state: { current: "complete" } });
        }
        return [{ state }];
      },
    };
    const saved = saveIndex(downloads, new Blob(["data"]), "test.csv");
    if (state === "interrupted" || state === "canceled") await assert.rejects(saved, /interrupted|canceled/);
    else await saved;
    assert.equal(listener, undefined);
    assert.equal((await import("node:buffer")).resolveObjectURL(url), undefined);
  }
});
