// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { resolveObjectURL } from "node:buffer";
import { existsSync, readdirSync, readFileSync } from "node:fs";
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
  if (node.type === "checkbox") acc.push(node);
  for (const child of node.children) findCheckboxes(child, acc);
  return acc;
}

function collectText(node) {
  return [node.textContent ?? "", ...node.children.map(collectText)].join(" ");
}

test("manifest 1.1.0 metadata, icons, optional permissions and CSS hidden guard", () => {
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.version, "1.1.0");
  assert.equal(manifest.browser_specific_settings.gecko.id, "mailfolder-compare@tabbert.dev");
  assert.equal(manifest.homepage_url, "https://github.com/DennisTabbert/thunderbird-mail-folder-compare");
  assert.deepEqual(manifest.developer, { name: "Dennis Tabbert", url: "https://tabbert.dev" });
  assert.deepEqual(manifest.permissions, ["menus", "accountsRead", "messagesRead", "downloads"]);
  assert.deepEqual(manifest.optional_permissions, ["messagesMove"]);
  assert.match(read("compare.css"), /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
  assert.match(read("compare.css"), /\.group\s*>\s*\.hint\s*\{\s*display:\s*block;\s*\}/);

  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const [size, relPath] of Object.entries(manifest.icons)) {
    const fileUrl = new URL("../src/" + relPath, import.meta.url);
    assert.ok(existsSync(fileUrl), `Missing icon for ${size}: ${relPath}`);
    assert.deepEqual(readFileSync(fileUrl).subarray(0, 8), pngMagic, `Invalid PNG header: ${relPath}`);
  }
});

test("static security hygiene: no unsafe DOM sinks, eval, network or delete calls", () => {
  const srcDir = new URL("../src/", import.meta.url);
  const files = readdirSync(srcDir).filter(name => /\.(js|mjs)$/.test(name));
  const forbidden = /\b(innerHTML|outerHTML|eval\s*\(|new\s+Function|XMLHttpRequest|fetch\s*\(|messages\.delete\b)/;
  assert.ok(files.length >= 7);
  for (const name of files) {
    const codeOnly = read(name).replace(/\/\/.*$/gm, "");
    assert.doesNotMatch(codeOnly, forbidden, `Forbidden pattern found in src/${name}`);
  }
});

for (const locale of ["de", "en"]) {
  test("compare.html i18n keys exist in " + locale, () => {
    const texts = JSON.parse(read("_locales/" + locale + "/messages.json"));
    const html = read("compare.html");
    for (const [, key] of html.matchAll(/data-i18n(?:-placeholder)?="(\w+)"/g)) {
      assert.ok(texts[key]?.message, `Missing ${locale} key: ${key}`);
    }
    if (locale === "de") {
      assert.ok(!texts.syncHint.message.includes("unten unter"));
    }
  });

  test("comparison tab 0.4 overview, filters, CSV export, copy sync, permission guard and reset " + locale, async t => {
    const texts = JSON.parse(read("_locales/" + locale + "/messages.json"));
    const html = read("compare.html");
    const nodes = new Map([["form", new NodeStub()]]);
    for (const [, id] of html.matchAll(/id="(\w+)"/g)) nodes.set("#" + id, new NodeStub());
    const get = selector => nodes.get(selector);
    const folder = (id, name) => ({
      name, rootFolder: { subFolders: [{ accountId: id, id, name: "Inbox" }] },
    });
    const shared = {
      id: 1, subject: "<example>", author: "alice@example.invalid",
      date: new Date("2024-06-01T10:00:00Z"), headerMessageId: "shared@example.invalid", size: 100,
    };
    const onlySrc = {
      id: 33, subject: "Only Source", author: "carol@example.invalid",
      date: new Date("2026-02-01T10:00:00Z"), headerMessageId: "only@example.invalid", size: 400,
    };
    const uncSrc = {
      id: 44, subject: "Uncertain", author: "bob@example.invalid",
      date: new Date("2025-05-01T10:00:00Z"), headerMessageId: "unc@example.invalid", size: 200,
    };
    const uncTgt = { ...uncSrc, id: 55, author: "other@example.invalid" };

    const saved = [];
    let cancelNext = false;
    const downloads = {
      async download(args) {
        if (cancelNext) throw new Error("Download canceled by the user");
        const blobUrl = args.url;
        assert.ok(blobUrl.startsWith("blob:"));
        assert.equal(args.saveAs, true);
        assert.equal(args.conflictAction, "uniquify");
        assert.match(args.filename, /^compare_Posteo_Inbox_Gmail_Inbox_\d{8}-\d{4}\.csv$/);
        saved.push({ url: blobUrl, filename: args.filename });
        return 7;
      },
      onChanged: { addListener() {}, removeListener() {} },
      async search() { return [{ state: "complete" }]; },
    };

    const sourceList = [shared, shared, onlySrc, uncSrc];
    const targetList = [shared, uncTgt];
    const copiedCalls = [];
    let allowPermission = false;
    const permissionRequests = [];

    const api = {
      runtime: { sendMessage: async () => ({ folderId: "a" }) },
      accounts: { list: async nested => nested ? [folder("a", "Posteo"), folder("b", "Gmail")] : [] },
      folders: { getFolderInfo: async id => ({ totalMessageCount: id === "a" ? sourceList.length : targetList.length }) },
      messages: {
        list: async id => ({ messages: id === "a" ? [...sourceList] : [...targetList] }),
        async copy(ids, dest) {
          copiedCalls.push({ ids, dest });
          if (dest === "b") targetList.push(onlySrc);
        },
        async move() { throw new Error("move must never be called"); },
        async delete() { throw new Error("delete must never be called"); },
      },
      permissions: {
        async request(req) {
          permissionRequests.push(req);
          return allowPermission;
        },
      },
      downloads,
      i18n: {
        getUILanguage: () => locale,
        getMessage: (key, values = []) => texts[key].message.replace(/\$(\d)/g, (_, i) => values[i - 1]),
      },
    };
    const document = {
      documentElement: {}, querySelector: get, querySelectorAll: () => [],
      createElement: () => new NodeStub(),
    };
    const globals = { browser: api, window: new EventTarget(), document, Option: NodeStub, location: { hash: "#test" } };
    Object.assign(globalThis, globals);
    t.after(() => { for (const key of Object.keys(globals)) delete globalThis[key]; });
    await import("../src/compare.js?" + locale);
    await new Promise(resolve => setImmediate(resolve));

    const target = get("#target");
    assert.equal(get("#source").value, "a");
    assert.equal(target.children.length, 3);
    target.value = "a";
    target.dispatchEvent(new Event("change"));
    assert.equal(get("#compare").disabled, true);
    target.value = "b";
    target.dispatchEvent(new Event("change"));
    assert.equal(get("#compare").disabled, false);

    get("form").dispatchEvent(new Event("submit"));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(get("#results").hidden, false);

    // Summary counts: source, target, matched, onlySource, onlyTarget, uncertain, dupSrc, dupTgt, extraSource
    assert.deepEqual(get("#counts").children.map(cell => cell.children[0].textContent),
      ["4", "2", "1", "1", "0", "1", "1", "0", "1"]);

    // Timeline has 2026, 2025, 2024 with deviations and clicking filters by year.
    const timelineButtons = get("#timeline").children;
    assert.equal(timelineButtons.length, 3);
    assert.equal(timelineButtons[0].children[0].textContent, "2026");
    assert.equal(timelineButtons[0].getAttribute("aria-pressed"), "false");
    timelineButtons[0].click();
    assert.equal(get("#year").value, "2026");
    assert.equal(get("#timeline").children[0].getAttribute("aria-pressed"), "true");
    assert.equal(get("#groups").children.length, 1);
    assert.equal(get("#groups").children[0].children[0].textContent, texts.onlySource.message + " (1)");
    // Click again to clear year filter.
    get("#timeline").children[0].click();
    assert.equal(get("#year").value, "");

    // Search filter narrows visible count.
    get("#query").value = "uncertain";
    get("#query").dispatchEvent(new Event("input"));
    assert.equal(get("#visibleCount").textContent,
      api.i18n.getMessage("visibleRows", ["2", "6"]));
    get("#query").value = "";
    get("#query").dispatchEvent(new Event("input"));

    // Category "differences" excludes duplicate sections.
    get("#category").value = "differences";
    get("#category").dispatchEvent(new Event("change"));
    assert.deepEqual(
      get("#groups").children.map(n => n.textContent || n.children[0].textContent),
      [
        texts.onlySource.message + " (1)",
        texts.onlyTarget.message + " (0)",
        texts.extraSource.message + " (1)",
        texts.extraTarget.message + " (0)",
        texts.uncertain.message + " (1)",
      ],
    );

    // Category "matched" lazily renders pair columns.
    get("#category").value = "matched";
    get("#category").dispatchEvent(new Event("change"));
    const matchedSection = get("#groups").children[0];
    assert.equal(matchedSection.children.length, 1);
    matchedSection.dispatchEvent(new Event("toggle"));
    assert.equal(matchedSection.children.length, 2);
    assert.ok(collectText(matchedSection.children[1]).includes("<example>"));

    // Sort selector triggers re-render.
    get("#sort").value = "largest";
    get("#sort").dispatchEvent(new Event("change"));
    assert.equal(get("#groups").children.length, 1);

    // Back to "all" and lazily expand extraSource, uncertain, duplicatesSource.
    get("#category").value = "all";
    get("#category").dispatchEvent(new Event("change"));
    const groups = get("#groups").children;
    assert.equal(groups[0].children[0].textContent, texts.onlySource.message + " (1)");
    assert.equal(groups[2].children[0].textContent, texts.extraSource.message + " (1)");
    for (const i of [0, 2, 3, 4, 6]) {
      assert.equal(groups[i].children.length, 1);
      groups[i].dispatchEvent(new Event("toggle"));
      assert.equal(groups[i].children.length, 2);
    }
    // Only missing section has checkboxes; extra/uncertain/matched must not.
    assert.equal(findCheckboxes(groups[0]).length, 1);
    assert.equal(findCheckboxes(groups[2]).length, 0);
    assert.equal(findCheckboxes(groups[3]).length, 0);
    assert.equal(findCheckboxes(groups[6]).length, 0);
    assert.equal(groups[2].children[1].children[0].textContent, "<example>");

    // CSV export success and blob URL cleanup.
    get("#delimiter").value = ";";
    get("#exportCsv").click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(saved.length, 1);
    assert.equal(resolveObjectURL(saved[0].url), undefined);
    assert.equal(get("#exportStatus").textContent,
      api.i18n.getMessage("reportSaved", ["6"]));

    // CSV export user cancel.
    cancelNext = true;
    get("#exportCsv").click();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(get("#exportStatus").textContent, texts.exportCanceled.message);

    // Sync bar is visible with onlySource row active and preview disabled until selected.
    assert.equal(get("#syncBar").hidden, false);
    assert.equal(get("#syncSourceRow").hidden, false);
    assert.equal(get("#syncTargetRow").hidden, true);
    assert.equal(get("#previewSourceToTarget").disabled, true);

    // Select visible missing source message and open preview.
    get("#selectVisibleSource").click();
    assert.equal(get("#previewSourceToTarget").disabled, false);
    get("#previewSourceToTarget").click();
    assert.equal(get("#syncPreview").hidden, false);
    assert.equal(get("#startCopy").disabled, true);
    assert.ok(get("#syncDirection").textContent.includes("Posteo / Inbox"));
    assert.ok(get("#syncDirection").textContent.includes("Gmail / Inbox"));

    // Confirm checkbox enables Copy button.
    get("#confirmCopy").checked = true;
    get("#confirmCopy").dispatchEvent(new Event("change"));
    assert.equal(get("#startCopy").disabled, false);

    // Permission denied must not copy.
    get("#startCopy").click();
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(permissionRequests, [{ permissions: ["messagesMove"] }]);
    assert.equal(copiedCalls.length, 0);
    assert.equal(get("#syncSummary").textContent, texts.permissionDenied.message);

    // Permission granted copies selected ID and automatically re-compares.
    allowPermission = true;
    get("#startCopy").click();
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(copiedCalls, [{ ids: [33], dest: "b" }]);
    assert.deepEqual(get("#counts").children.map(cell => cell.children[0].textContent),
      ["4", "3", "2", "0", "0", "1", "1", "0", "1"]);
    assert.equal(get("#status").textContent, texts.recompareDone.message);
    assert.ok(get("#syncSummary").textContent.includes(texts.recompareDone.message));
    assert.equal(get("#syncSourceRow").hidden, true);
    assert.equal(get("#selectedSourceCount").textContent, "");
    assert.equal(get("#syncBar").hidden, true);

    // Changing folder resets controls, results and groups.
    target.value = "";
    target.dispatchEvent(new Event("change"));
    assert.equal(get("#results").hidden, true);
    assert.equal(get("#groups").children.length, 0);
    assert.equal(get("#query").value, "");
    assert.equal(get("#category").value, "all");
    assert.equal(get("#year").value, "");
    assert.equal(get("#sort").value, "newest");
    assert.equal(get("#exportStatus").textContent, "");
    assert.equal(get("#syncSummarySection").hidden, true);
  });
}
