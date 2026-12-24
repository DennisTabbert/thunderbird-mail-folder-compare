// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");
const manifest = JSON.parse(read("manifest.json"));

for (const locale of ["de", "en"]) {
  test(`folder menu and one-time selection (${locale})`, async () => {
    assert.deepEqual(manifest.permissions, ["menus", "accountsRead", "messagesRead", "downloads"]);
    const messages = JSON.parse(read(`_locales/${locale}/messages.json`));
    const items = new Map();
    const tabs = [];
    let install, startup, click, shown, receive;
    const browser = {
      runtime: {
        onMessage: { addListener(fn) { receive = fn; } },
        onInstalled: { addListener(fn) { install = fn; } },
        onStartup: { addListener(fn) { startup = fn; } },
        getManifest: () => manifest,
        getURL: (path) => "moz-extension://test/" + path,
      },
      menus: {
        removeAll: async () => items.clear(),
        create(item) {
          assert.ok(!items.has(item.id));
          assert.deepEqual([...item.contexts], ["folder_pane"]);
          items.set(item.id, item);
        },
        update: async (id, props) => {
          const item = items.get(id);
          if (!item) throw new Error("Missing menu item");
          Object.assign(item, props);
        },
        refresh: async () => {},
        onShown: { addListener(fn) { shown = fn; } },
        onClicked: { addListener(fn) { click = fn; } },
      },
      tabs: { create: ({ url }) => tabs.push(url) },
      i18n: { getMessage: (key) => messages[key].message, getUILanguage: () => locale },
    };

    runInNewContext(read(manifest.background.scripts[0]), { browser, crypto, setTimeout: () => {} });
    await install();
    await install();
    assert.equal(items.size, 4);
    const [root, compare, action, duplicates] = items.values();
    assert.equal(root.title, "MailFolder Compare");
    assert.equal(compare.parentId, root.id);
    assert.equal(compare.title, locale === "de" ? "Ordner vergleichen" : "Compare folders");
    assert.equal(action.parentId, root.id);
    assert.equal(action.title, locale === "de" ? "Nachrichtenindex exportieren" : "Export message index");
    assert.equal(duplicates.parentId, root.id);
    assert.equal(duplicates.title, locale === "de" ? "Duplikate suchen" : "Find duplicates");
    await click({ menuItemId: root.id });
    const selected = { id: "synthetic/folder" };
    await click({ menuItemId: action.id, selectedFolders: [selected] });
    await click({ menuItemId: action.id, selectedFolders: [selected, selected] });
    assert.equal(tabs.length, 2);
    const tokens = tabs.map(url => {
      assert.match(url, /^moz-extension:\/\/test\/export\.html#[a-f0-9-]+$/);
      return url.split("#")[1];
    });
    assert.equal((await receive({ token: tokens[1] })).folderId, null);
    assert.equal((await receive({ token: tokens[0] })).folderId, selected.id);
    assert.equal(await receive({ token: tokens[0] }), undefined);
    await click({ menuItemId: compare.id, selectedFolders: [selected] });
    assert.match(tabs[2], /^moz-extension:\/\/test\/compare\.html#[a-f0-9-]+$/);
    assert.equal((await receive({ token: tabs[2].split("#")[1] })).folderId, selected.id);
    await click({ menuItemId: duplicates.id, selectedFolders: [selected] });
    assert.match(tabs[3], /^moz-extension:\/\/test\/duplicates\.html#[a-f0-9-]+$/);
    assert.equal((await receive({ token: tabs[3].split("#")[1] })).folderId, selected.id);
    for (const [, key] of (read("export.html") + read("compare.html") + read("duplicates.html")).matchAll(/data-i18n(?:-placeholder)?="(\w+)"/g)) {
      assert.ok(messages[key]?.message, `Missing ${locale} key: ${key}`);
    }
    assert.equal(typeof startup, "function");
    assert.equal(typeof shown, "function");
  });
}

test("context menu titles update on startup and live language change", async () => {
  const locales = {
    de: JSON.parse(read("_locales/de/messages.json")),
    en: JSON.parse(read("_locales/en/messages.json")),
  };
  let lang = "de";
  const items = new Map();
  let install, startup, shown;
  let refreshCount = 0;
  const browser = {
    runtime: {
      onMessage: { addListener() {} },
      onInstalled: { addListener(fn) { install = fn; } },
      onStartup: { addListener(fn) { startup = fn; } },
      getManifest: () => manifest,
      getURL: (path) => "moz-extension://test/" + path,
    },
    menus: {
      removeAll: async () => items.clear(),
      create(item) { items.set(item.id, { ...item }); },
      update: async (id, props) => { Object.assign(items.get(id), props); },
      refresh: async () => { refreshCount++; },
      onShown: { addListener(fn) { shown = fn; } },
      onClicked: { addListener() {} },
    },
    tabs: { create() {} },
    i18n: {
      getMessage: (key) => locales[lang][key].message,
      getUILanguage: () => lang,
    },
  };

  runInNewContext(read(manifest.background.scripts[0]), { browser, crypto, setTimeout: () => {} });
  await install();
  assert.equal(items.get("compare-folders").title, "Ordner vergleichen");
  assert.equal(items.get("export-index").title, "Nachrichtenindex exportieren");
  assert.equal(items.get("find-duplicates").title, "Duplikate suchen");

  // Switching UI language and firing onStartup rebuilds menu titles.
  lang = "en";
  await startup();
  assert.equal(items.get("compare-folders").title, "Compare folders");
  assert.equal(items.get("export-index").title, "Export message index");
  assert.equal(items.get("find-duplicates").title, "Find duplicates");

  // Switching back to German triggers live update + refresh once on onShown.
  lang = "de";
  shown({ contexts: ["folder_pane"] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(items.get("compare-folders").title, "Ordner vergleichen");
  assert.equal(items.get("export-index").title, "Nachrichtenindex exportieren");
  assert.equal(items.get("find-duplicates").title, "Duplikate suchen");
  assert.equal(refreshCount, 1);

  // Opening the menu again in the same language must not trigger another refresh.
  shown({ contexts: ["folder_pane"] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(refreshCount, 1);
});
