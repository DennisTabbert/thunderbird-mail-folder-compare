// SPDX-License-Identifier: MPL-2.0

const rootId = "mailfolder-compare";
const exportId = "export-index";
const compareId = "compare-folders";
const duplicatesId = "find-duplicates";

// Thunderbird persists MV3 menus across background page restarts.
browser.runtime.onInstalled.addListener(async () => {
  await browser.menus.removeAll();
  browser.menus.create({
    id: rootId,
    title: browser.runtime.getManifest().name,
    contexts: ["folder_pane"],
  });
  browser.menus.create({
    id: compareId,
    parentId: rootId,
    title: browser.i18n.getMessage("compareFolders"),
    contexts: ["folder_pane"],
  });
  browser.menus.create({
    id: exportId,
    parentId: rootId,
    title: browser.i18n.getMessage("exportIndex"),
    contexts: ["folder_pane"],
  });
  browser.menus.create({
    id: duplicatesId,
    parentId: rootId,
    title: browser.i18n.getMessage("findDuplicates"),
    contexts: ["folder_pane"],
  });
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
