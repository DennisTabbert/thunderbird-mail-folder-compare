// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = file => readFileSync(new URL("../src/" + file, import.meta.url), "utf8");

test("export tab opens the selected folder and saves only its metadata", async (t) => {
  const html = read("export.html");
  const nodes = new Map();
  const keys = [...html.matchAll(/data-i18n="(\w+)"/g)].map(([, i18n]) => ({ dataset: { i18n } }));
  const form = new EventTarget();
  let submit;
  form.addEventListener = (name, fn) => { if (name === "submit") submit = fn; };
  nodes.set("form", form);
  for (const [, id] of html.matchAll(/id="(\w+)"/g)) {
    nodes.set("#" + id, { classList: { toggle() {} } });
  }
  const texts = JSON.parse(read("_locales/de/messages.json"));
  const english = JSON.parse(read("_locales/en/messages.json"));
  assert.deepEqual(Object.keys(texts).sort(), Object.keys(english).sort());
  const htmlDocument = {
    documentElement: {},
    querySelector: key => nodes.get(key),
    querySelectorAll: () => keys,
  };
  let output;
  const api = {
    runtime: { sendMessage: async ({ token }) => ({ folderId: token === "test" ? "f" : null }) },
    folders: { get: async id => ({ id, accountId: "a", name: "Test" }) },
    accounts: { get: async () => ({ type: "local", name: "Example" }) },
    messages: {
      list: async id => ({ messages: [{ id: 1, subject: id, body: "private" }] }),
      listAttachments: async () => [],
    },
    downloads: {
      download: async ({ url }) => {
        output = await (await fetch(url)).text();
        return 1;
      },
      search: async () => [{ state: "complete" }],
      onChanged: { addListener() {}, removeListener() {} },
    },
    i18n: {
      getUILanguage: () => "de",
      getMessage: (key, values = []) => texts[key].message.replace(/\$(\d)/g, (_, i) => values[i - 1]),
    },
  };
  const globals = { browser: api, document: htmlDocument, window: new EventTarget(), location: { hash: "#test" } };
  Object.assign(globalThis, globals);
  t.after(() => { for (const key of Object.keys(globals)) delete globalThis[key]; });
  await import("../src/export.js");
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nodes.get("#source").textContent, "Example / Test");
  assert.match(html, /<option value=";"/);
  nodes.get("#delimiter").value = "tab";
  await submit(new Event("submit"));
  assert.ok(output.includes('"Example"\t"Test"\t""\t"f"'));
  assert.ok(!output.includes("private"));
  assert.match(nodes.get("#status").textContent, /CSV gespeichert.*1.*0/);
  assert.equal(nodes.get("#save").disabled, false);
});
