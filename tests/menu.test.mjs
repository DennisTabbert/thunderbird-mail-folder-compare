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
    let install, click, receive;
    const browser = {
      runtime: {
        onMessage: { addListener(fn) { receive = fn; } },
        onInstalled: { addListener(fn) { install = fn; } },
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
  });
}
