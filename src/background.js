// SPDX-License-Identifier: MPL-2.0

const rootId = "mailfolder-compare";
const exportId = "export-index";
const compareId = "compare-folders";
const duplicatesId = "find-duplicates";
const menuItems = [
  [compareId, "compareFolders"],
  [exportId, "exportIndex"],
  [duplicatesId, "findDuplicates"],
];

let menuLanguage = null;
let pending = null;

// Thunderbird persists MV3 menus across restarts and language changes.
function runMenuTask(task) {
  const next = (pending ?? Promise.resolve()).then(task, task);
  pending = next.catch(() => {});
  return next;
}

function createMenus() {
  return runMenuTask(async () => {
    await browser.menus.removeAll();
    browser.menus.create({
      id: rootId,
      title: browser.runtime.getManifest().name,
      contexts: ["folder_pane"],
    });
    for (const [id, key] of menuItems) {
      browser.menus.create({
        id,
        parentId: rootId,
        title: browser.i18n.getMessage(key),
        contexts: ["folder_pane"],
      });
    }
    menuLanguage = browser.i18n.getUILanguage();
  });
}

function refreshMenuTitles() {
  const current = browser.i18n.getUILanguage();
  if (menuLanguage === current) return Promise.resolve();
  return runMenuTask(async () => {
    const active = browser.i18n.getUILanguage();
    if (menuLanguage === active) return;
    try {
      await Promise.all(menuItems.map(([id, key]) =>
        browser.menus.update(id, { title: browser.i18n.getMessage(key) }),
      ));
      menuLanguage = active;
    } catch {
      await browser.menus.removeAll();
      browser.menus.create({
        id: rootId,
        title: browser.runtime.getManifest().name,
        contexts: ["folder_pane"],
      });
      for (const [id, key] of menuItems) {
        browser.menus.create({
          id,
          parentId: rootId,
          title: browser.i18n.getMessage(key),
          contexts: ["folder_pane"],
        });
      }
      menuLanguage = active;
    }
    await browser.menus.refresh?.();
  });
}

browser.runtime.onInstalled.addListener(createMenus);
browser.runtime.onStartup?.addListener(createMenus);
browser.menus.onShown?.addListener(info => {
  if (info?.contexts?.includes("folder_pane")) refreshMenuTitles();
});

// Pass the selection once without putting account or folder names into URLs.
const selections = new Map();

browser.menus.onClicked.addListener(async ({ menuItemId, selectedFolders }) => {
  const pages = {
    [compareId]: "compare.html",
    [exportId]: "export.html",
    [duplicatesId]: "duplicates.html",
  };
  const page = pages[menuItemId];
  if (!page) return;

  const token = crypto.randomUUID();
  const folder = selectedFolders?.length === 1 ? selectedFolders[0] : null;
  selections.set(token, folder?.id ?? null);
  setTimeout(() => selections.delete(token), 60000);
  try {
    await browser.tabs.create({ url: browser.runtime.getURL(page + "#" + token) });
  } catch (error) {
    selections.delete(token);
    throw error;
  }
});

browser.runtime.onMessage.addListener(({ token }) => {
  if (!selections.has(token)) return;
  const folderId = selections.get(token);
  selections.delete(token);
  return Promise.resolve({ folderId });
});
