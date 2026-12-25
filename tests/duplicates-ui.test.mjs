// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = file => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");

class NodeStub extends EventTarget {
  children = [];
  style = {};
  attributes = new Map();
  classList = { toggle() {} };
  value = "";
  placeholder = "";
  checked = false;
  max = 0;
  disabled = false;
  hidden = false;
  type = "";
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  add(option) { this.append(option); }
  remove() {}
  setAttribute(name, value) { this.attributes.set(name, value); }
  getAttribute(name) { return this.attributes.get(name); }
  click() { this.onclick?.(); this.dispatchEvent(new Event("click")); }
  constructor(text, value = "") {
    super();
    this.textContent = text;
    this.value = value;
  }
}

function findCheckboxes(node, acc = []) {
  if (!node || typeof node === "string") return acc;
  if (node.type === "checkbox") acc.push(node);
  for (const child of node.children ?? []) findCheckboxes(child, acc);
  return acc;
}

for (const locale of ["de", "en"]) {
  test("duplicates.html i18n keys exist in " + locale, () => {
    const texts = JSON.parse(read("_locales/" + locale + "/messages.json"));
    const html = read("duplicates.html");
    for (const [, key] of html.matchAll(/data-i18n(?:-placeholder)?="(\w+)"/g)) {
      assert.ok(texts[key]?.message, `Missing ${locale} key: ${key}`);
    }
  });

  test("duplicates tab 0.5 scan, tiers, keeper guard, CSV export, move to Trash and rescan " + locale, async t => {
    const texts = JSON.parse(read("_locales/" + locale + "/messages.json"));
    const html = read("duplicates.html");
    const nodes = new Map([["form", new NodeStub()]]);
    for (const [, id] of html.matchAll(/id="(\w+)"/g)) nodes.set("#" + id, new NodeStub());
    const get = selector => nodes.get(selector);

    const dup1 = { id: 10, subject: "Invoice", author: "shop@example.invalid", date: new Date("2025-03-01T10:00:00Z"), headerMessageId: "inv@example.invalid", size: 500 };
    const dup2 = { ...dup1, id: 11, size: 500 };
    const unc1 = { id: 20, subject: "Note", author: "bob@example.invalid", date: new Date("2024-06-01T10:00:00Z"), headerMessageId: "", size: 100 };
    const unc2 = { ...unc1, id: 21 };
    const unique = { id: 30, subject: "Unique", author: "carol@example.invalid", date: new Date("2026-01-01T10:00:00Z"), headerMessageId: "uniq@example.invalid", size: 80 };

    const inbox = [dup1, dup2, unc1, unc2, unique];
    const movedCalls = [];
    const permissionRequests = [];
    let allowPermission = false;
    const saved = [];

    const api = {
      runtime: { sendMessage: async () => ({ folderId: "src" }) },
      accounts: {
        list: async nested => nested ? [
          { name: "Local", rootFolder: { subFolders: [
            { accountId: "a", id: "src", name: "Inbox" },
            { accountId: "a", id: "trash", name: "Trash", specialUse: ["trash"] },
          ] } },
        ] : [],
      },
      folders: { getFolderInfo: async () => ({ totalMessageCount: inbox.length }) },
      messages: {
        list: async () => ({ messages: [...inbox] }),
        async getFull(id) {
          return { contentType: "text/plain", body: id < 20 ? "Same invoice" : "Same note" };
        },
        async listAttachments() { return []; },
        async move(ids, dest) {
          movedCalls.push({ ids, dest });
          for (const id of ids) {
            const idx = inbox.findIndex(m => m.id === id);
            if (idx !== -1) inbox.splice(idx, 1);
          }
        },
        async delete() { throw new Error("delete must never be called"); },
      },
      permissions: {
        async request(req) {
          permissionRequests.push(req);
          return allowPermission;
        },
      },
      downloads: {
        async download(args) {
          assert.match(args.filename, /^duplicates_Local_Inbox_\d{8}-\d{4}\.csv$/);
          saved.push(args.url);
          return 9;
        },
        onChanged: { addListener() {}, removeListener() {} },
        async search() { return [{ state: "complete" }]; },
      },
      i18n: {
        getUILanguage: () => locale,
        getMessage: (key, values = []) => texts[key].message.replace(/\$(\d)/g, (_, i) => values[i - 1]),
      },
    };

    const document = {
      documentElement: {}, querySelector: get, querySelectorAll: () => [],
      createElement: () => new NodeStub(),
    };
    const globals = { browser: api, window: new EventTarget(), document, Option: NodeStub, location: { hash: "#dup" } };
    Object.assign(globalThis, globals);
    t.after(() => { for (const key of Object.keys(globals)) delete globalThis[key]; });
    await import("../src/duplicates.js?" + locale);
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(get("#folder").value, "src");
    assert.equal(get("#scan").disabled, false);
    get("form").dispatchEvent(new Event("submit"));
    await new Promise(resolve => setTimeout(resolve, 20));

    assert.equal(get("#results").hidden, false);
    // KPIs: total=5, groups=2, identical=1, probable=0, uncertain=1, removableIdentical=1
    assert.deepEqual(get("#counts").children.map(c => c.children[0].textContent),
      ["5", "2", "1", "0", "1", "1"]);
    // Trash folder is resolved automatically for the scanned account.
    assert.equal(get("#trashTarget").textContent, api.i18n.getMessage("trashTargetInfo", ["Local / Trash"]));

    // Expand identical and uncertain sections.
    const sections = get("#groups").children;
    sections[0].dispatchEvent(new Event("toggle"));
    sections[2].dispatchEvent(new Event("toggle"));
    const idBoxes = findCheckboxes(sections[0]);
    const uncBoxes = findCheckboxes(sections[2]);
    assert.equal(idBoxes.length, 2);
    assert.equal(uncBoxes.length, 2);

    // Select identical copies -> leaves keeper unchecked and disabled, and enables preview immediately!
    assert.equal(get("#previewMove").disabled, true);
    get("#selectIdentical").click();
    assert.equal(get("#previewMove").disabled, false);
    assert.equal(get("#selectUncertain").hidden, false);
    assert.equal(get("#selectUncertain").disabled, false);
    get("#groups").children[0].dispatchEvent(new Event("toggle"));
    const afterSelectBoxes = findCheckboxes(get("#groups").children[0]);
    assert.equal(afterSelectBoxes.filter(b => b.checked).length, 1);
    assert.equal(afterSelectBoxes.filter(b => !b.checked && b.disabled).length, 1);

    // CSV export works and cleans up blob URL.
    get("#exportCsv").click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(saved.length, 1);
    assert.equal(resolveObjectURL(saved[0]), undefined);

    // Open preview and verify confirmation guard (no uncertain warning when only identical selected).
    get("#previewMove").click();
    assert.equal(get("#cleanupPreview").hidden, false);
    assert.equal(get("#moveUncertainWarning").hidden, true);
    assert.equal(get("#confirmMoveLabel").textContent, texts.confirmMoveText.message);
    assert.equal(get("#startMove").disabled, true);

    get("#confirmMove").checked = true;
    get("#confirmMove").dispatchEvent(new Event("change"));
    assert.equal(get("#startMove").disabled, false);

    // Permission denied must not move.
    get("#startMove").click();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(permissionRequests, [{ permissions: ["messagesMove"] }]);
    assert.equal(movedCalls.length, 0);
    assert.equal(get("#moveSummary").textContent, texts.movePermissionDenied.message);

    // Permission granted moves the 1 duplicate copy to Trash and re-scans automatically.
    allowPermission = true;
    get("#startMove").click();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.deepEqual(movedCalls, [{ ids: [11], dest: "trash" }]);
    assert.deepEqual(get("#counts").children.map(c => c.children[0].textContent),
      ["4", "1", "0", "0", "1", "0"]);
    assert.equal(get("#status").textContent, texts.rescanDone.message);
    // Remaining uncertain group still allows opt-in cleanup!
    assert.equal(get("#cleanupBar").hidden, false);
    assert.equal(get("#selectIdentical").disabled, true);
    assert.equal(get("#selectUncertain").hidden, false);
    assert.equal(get("#selectUncertain").disabled, false);

    // Manual pick of first uncertain copy enforces keeper guard on second copy.
    const uncSection = get("#groups").children[2];
    uncSection.dispatchEvent(new Event("toggle"));
    const uncManualBoxes = findCheckboxes(uncSection);
    assert.equal(uncManualBoxes.length, 2);
    uncManualBoxes[0].checked = true;
    uncManualBoxes[0].dispatchEvent(new Event("change"));
    assert.equal(uncManualBoxes[0].checked, true);
    assert.equal(uncManualBoxes[1].disabled, true);

    // Bulk uncertain selection cleanly replaces manual choice without keeper conflict.
    get("#selectUncertain").click();
    assert.equal(get("#previewMove").disabled, false);
    get("#previewMove").click();
    assert.equal(get("#cleanupPreview").hidden, false);
    assert.equal(get("#moveUncertainWarning").hidden, false);
    assert.equal(get("#confirmMoveLabel").textContent, texts.confirmMoveUncertainText.message);
    get("#confirmMove").checked = true;
    get("#confirmMove").dispatchEvent(new Event("change"));
    get("#startMove").click();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.deepEqual(movedCalls, [{ ids: [11], dest: "trash" }, { ids: [21], dest: "trash" }]);
    assert.deepEqual(get("#counts").children.map(c => c.children[0].textContent),
      ["3", "0", "0", "0", "0", "0"]);
    assert.equal(get("#cleanupBar").hidden, true);

    // Scanning the Trash folder itself disables moving to Trash and hides checkboxes.
    inbox.push(unc2);
    get("#folder").value = "trash";
    get("#folder").dispatchEvent(new Event("change"));
    get("form").dispatchEvent(new Event("submit"));
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(get("#trashTarget").textContent, texts.sourceIsTrash.message);
    assert.equal(get("#selectIdentical").disabled, true);
    assert.equal(get("#selectUncertain").disabled, true);
    assert.equal(get("#previewMove").disabled, true);
    get("#groups").children[2].dispatchEvent(new Event("toggle"));
    assert.equal(findCheckboxes(get("#groups").children[2]).length, 0);
  });
}
