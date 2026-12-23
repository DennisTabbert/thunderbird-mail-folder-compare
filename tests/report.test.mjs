// SPDX-License-Identifier: MPL-2.0
import assert from "node:assert/strict";
import test from "node:test";
import { compare, metadata } from "../src/compare.mjs";
import {
  categories, distribution, reportCsv, reportFilename,
  reportRows, sectionItems, selectRows,
} from "../src/report.mjs";

const base = {
  headerMessageId: "base@example.invalid",
  subject: "Café Plan",
  author: "Alice <alice@example.invalid>",
  date: new Date("2025-05-10T12:00:00Z"),
  size: 200,
};
const mail = overrides => metadata({ ...base, ...overrides });

function sampleResult() {
  const sharedA = mail({ headerMessageId: "m1@example.invalid", subject: "Alpha", author: "bob@example.invalid", date: new Date("2024-03-01T10:00:00Z"), size: 100 });
  const sharedCopy = mail({ headerMessageId: "m1@example.invalid", subject: "Alpha", author: "bob@example.invalid", date: new Date("2024-03-01T10:00:00Z"), size: 150 });
  const onlySrc = mail({ headerMessageId: "s1@example.invalid", subject: "=Formula", author: "carol@example.invalid", date: new Date("2026-01-15T08:00:00Z"), size: 500 });
  const onlyTgt = mail({ headerMessageId: "t1@example.invalid", subject: "Zebra", author: "alice@example.invalid", date: new Date(NaN), size: 50 });
  const uncSrc = mail({ headerMessageId: "u1@example.invalid", subject: "Cafe\u0301 Note", author: "dana@example.invalid", date: new Date("2025-07-20T09:00:00Z"), size: 300 });
  const uncTgt = mail({ headerMessageId: "u1@example.invalid", subject: "Café Note", author: "other@example.invalid", date: new Date("2025-07-20T09:00:00Z"), size: 300 });
  return compare([sharedA, sharedCopy, onlySrc, uncSrc], [sharedA, onlyTgt, uncTgt]);
}

test("reportRows assigns categories, 1-based groups, duplicate annotations and UTC years", () => {
  const result = sampleResult();
  const rows = reportRows(result);
  assert.equal(rows.length, result.sourceCount + result.targetCount);
  assert.deepEqual(categories, [
    "onlySource", "onlyTarget", "extraSource", "extraTarget",
    "uncertain", "duplicatesSource", "duplicatesTarget", "matched",
  ]);
  const matched = rows.filter(r => r.category === "matched");
  assert.equal(matched.length, 2);
  assert.deepEqual(matched.map(r => r.group), [1, 1]);
  const srcDup = rows.filter(r => r.side === "source" && r.duplicate);
  assert.equal(srcDup.length, 2);
  assert.deepEqual(srcDup.map(r => r.duplicate), [{ id: 1, total: 2 }, { id: 1, total: 2 }]);
  const unc = rows.filter(r => r.category === "uncertain");
  assert.equal(unc.length, 2);
  assert.deepEqual(unc.map(r => [r.group, r.reason]), [[1, "checkId"], [1, "checkId"]]);
  assert.equal(rows.find(r => r.category === "onlyTarget").year, "unknown");
  assert.equal(rows.find(r => r.category === "onlySource").year, "2026");
  assert.equal(rows.find(r => r.side === "source" && r.category === "matched").year, "2024");
});

test("distribution counts only deviations per side, retains zero-diff years and puts unknown last", () => {
  const rows = reportRows(sampleResult());
  assert.deepEqual(distribution(rows), [
    { year: "2026", source: 1, target: 0 },
    { year: "2025", source: 1, target: 1 },
    { year: "2024", source: 1, target: 0 },
    { year: "unknown", source: 0, target: 1 },
  ]);
  const matchedOnly = compare([mail()], [mail()]);
  assert.deepEqual(distribution(reportRows(matchedOnly)), [
    { year: "2025", source: 0, target: 0 },
  ]);
});

test("selectRows filters by NFC query, category, year and sorts with nulls last", () => {
  const rows = reportRows(sampleResult());
  assert.equal(selectRows(rows, { query: "CAFÉ" }, "de").length, 2);
  assert.equal(selectRows(rows, { query: "carol@example.invalid" }, "en").length, 1);
  assert.equal(selectRows(rows, { query: "M1@EXAMPLE.INVALID" }, "en").length, 3);
  assert.equal(selectRows(rows, { category: "all" }, "en").length, 7);
  assert.equal(selectRows(rows, { category: "differences" }, "en").length, 5);
  assert.equal(selectRows(rows, { category: "onlySource" }, "en").length, 1);
  assert.equal(selectRows(rows, { category: "onlyTarget" }, "en").length, 1);
  assert.equal(selectRows(rows, { category: "extraSource" }, "en").length, 1);
  assert.equal(selectRows(rows, { category: "extraTarget" }, "en").length, 0);
  assert.equal(selectRows(rows, { category: "uncertain" }, "en").length, 2);
  assert.equal(selectRows(rows, { category: "duplicatesSource" }, "en").length, 2);
  assert.equal(selectRows(rows, { category: "duplicatesTarget" }, "en").length, 0);
  assert.equal(selectRows(rows, { category: "matched" }, "en").length, 2);
  assert.equal(selectRows(rows, { year: "unknown" }, "en").length, 1);
  assert.equal(selectRows(rows, { year: "2025" }, "en").length, 2);

  const newest = selectRows(rows, { sort: "newest" }, "en");
  assert.equal(newest[0].item.messageId, "s1@example.invalid");
  assert.equal(newest.at(-1).item.sent, null);

  const oldest = selectRows(rows, { sort: "oldest" }, "en");
  assert.equal(oldest[0].item.messageId, "m1@example.invalid");
  assert.equal(oldest.at(-1).item.sent, null);

  const largest = selectRows(rows, { sort: "largest" }, "en");
  assert.equal(largest[0].item.size, 500);
  assert.equal(largest.at(-1).item.size, 50);

  const withMissingSize = [...rows, { item: mail({ size: undefined, headerMessageId: "nosize" }), side: "source", category: "onlySource", group: null, reason: "", year: "2025" }];
  assert.equal(selectRows(withMissingSize, { sort: "largest" }, "en").at(-1).item.messageId, "nosize");

  const bySubject = selectRows(rows, { sort: "subject" }, "de");
  assert.equal(bySubject[0].item.subject, "=Formula");
  assert.equal(bySubject.at(-1).item.subject, "Zebra");

  const byAuthor = selectRows(rows, { sort: "author" }, "en");
  assert.equal(byAuthor[0].item.author, "alice@example.invalid");
  assert.equal(byAuthor.at(-1).item.author, "other@example.invalid");
});

test("sectionItems preserves flat lists for only/extra and groups for matched/uncertain/duplicates", () => {
  const rows = reportRows(sampleResult());
  assert.equal(sectionItems(rows, "onlySource").length, 1);
  assert.equal(sectionItems(rows, "extraSource").length, 1);
  const uncGroups = sectionItems(rows, "uncertain");
  assert.equal(uncGroups.length, 1);
  assert.equal(uncGroups[0].id, 1);
  assert.equal(uncGroups[0].entries.length, 2);
  const matchedGroups = sectionItems(rows, "matched");
  assert.equal(matchedGroups.length, 1);
  assert.equal(matchedGroups[0].id, 1);
  assert.equal(matchedGroups[0].entries.length, 2);
  const dupGroups = sectionItems(rows, "duplicatesSource");
  assert.equal(dupGroups.length, 1);
  assert.equal(dupGroups[0].entries.length, 2);
  const filteredDup = sectionItems(selectRows(rows, { category: "extraSource" }, "en"), "duplicatesSource");
  assert.equal(filteredDup.length, 1);
  assert.equal(filteredDup[0].entries.length, 1);
  assert.equal(filteredDup[0].entries[0].duplicate.total, 2);
});

test("reportCsv writes BOM, 15 columns, CRLF, formula protection and preserved group IDs", async () => {
  const rows = reportRows(sampleResult());
  const folders = {
    source: { account: "Posteo", path: "Inbox / Orders" },
    target: { account: "Gmail", path: "All Mail" },
  };
  for (const delim of [";", ",", "\t"]) {
    const filtered = selectRows(rows, { category: "onlySource" }, "en");
    const blob = reportCsv(filtered, folders, delim, true);
    const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
    assert.deepEqual([...bytes], [239, 187, 191]);
    const text = await blob.text();
    const lines = text.split("\r\n");
    assert.equal(lines.at(-1), "");
    assert.equal(lines.length, 3);
    assert.equal(lines[0].split(delim).length, 15);
    assert.equal(lines[1].split(delim).length, 15);
    assert.ok(lines[1].includes(`"'=Formula"`));
    assert.ok(lines[1].endsWith(`${delim}"false"`));
  }
  const uncOnly = selectRows(rows, { category: "uncertain" }, "en");
  const uncText = await reportCsv(uncOnly, folders, ";", false).text();
  const uncLine = uncText.split("\r\n")[1];
  assert.ok(uncLine.startsWith('"uncertain";"source";"Posteo";"Inbox / Orders";"";"1";"checkId";'));
  assert.ok(uncLine.endsWith(';"true"'));
});

test("reportFilename builds sanitized portable names under 255 UTF-8 bytes", () => {
  const now = new Date(2026, 11, 23, 16, 20);
  const name = reportFilename(
    { account: "Posteo", path: "Inbox / Orders" },
    { account: "Gmail", path: "Shopping" },
    now,
  );
  assert.equal(name, "compare_Posteo_Inbox_Orders_Gmail_Shopping_20261223-1620.csv");
  const long = reportFilename(
    { account: "A:B/C", path: "🌲".repeat(300) },
    { account: "X?Y*Z", path: "📁".repeat(300) },
    now,
  );
  assert.doesNotMatch(long, /[\\/:<>%*?"|\0]/);
  assert.ok(Buffer.byteLength(long) < 255);
  assert.match(long, /_20261223-1620\.csv$/);
});
