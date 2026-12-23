// SPDX-License-Identifier: MPL-2.0
import { filename } from "./csv.mjs";
import { buildIndex, canInspect, isMailFolder, saveIndex } from "./index.mjs";

const get = (selector) => document.querySelector(selector);
const translate = (key, values) => browser.i18n.getMessage(key, values);
const form = get("form");
const delimiter = get("#delimiter");
const save = get("#save");
const cancel = get("#cancel");
const status = get("#status");

document.documentElement.lang = browser.i18n.getUILanguage();
for (const node of document.querySelectorAll("[data-i18n]")) {
  node.textContent = translate(node.dataset.i18n);
}

function show(key, values, error = false) {
  status.classList.toggle("error", error);
  status.textContent = translate(key, values);
}

async function initialize() {
  const selection = await browser.runtime.sendMessage({ token: location.hash.slice(1) });
  if (!selection?.folderId) return show("selectFolder", [], true);
  const folder = await browser.folders.get(selection.folderId, false);
  if (!isMailFolder(folder)) return show("selectFolder", [], true);
  const account = await browser.accounts.get(folder.accountId, false);
  if (!account) throw new Error("Missing account");

  get("#source").textContent = account.name + " / " + folder.name;
  const inspect = () => canInspect(account.type, navigator.onLine);
  function updateNote() {
    const key = inspect() ? "localCheck" : account.type === "imap" ? "offlineHint" : "noCheck";
    get("#attachmentNote").textContent = translate(key);
  }
  updateNote();
  window.addEventListener("online", updateNote);
  window.addEventListener("offline", updateNote);
  form.hidden = false;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (save.disabled) return;
    const controller = new AbortController();
    const abort = () => controller.abort();
    cancel.onclick = abort;
    window.addEventListener("pagehide", abort);
    save.disabled = delimiter.disabled = true;
    cancel.hidden = false;
    const progress = count => show("processing", [String(count)]);
    progress(0);
    let saving = false;
    try {
      const { blob, count, unknown } = await buildIndex(browser.messages, {
        account, folder, inspect, progress, signal: controller.signal,
        delimiter: delimiter.value === "tab" ? "\t" : delimiter.value,
      });
      controller.signal.throwIfAborted();
      saving = true;
      cancel.hidden = true;
      show("saving");
      await saveIndex(browser.downloads, blob, filename(account.name, folder.name));
      show("saved", [String(count), String(unknown)]);
    } catch (error) {
      if (controller.signal.aborted || /cancell?ed by the user/i.test(error.message)) {
        show("canceled");
      } else {
        show(saving ? "saveFailed" : "readFailed", [], true);
      }
    } finally {
      window.removeEventListener("pagehide", abort);
      cancel.onclick = null;
      cancel.hidden = true;
      save.disabled = delimiter.disabled = false;
    }
  });
}

initialize().catch(() => show("selectFolder", [], true));
