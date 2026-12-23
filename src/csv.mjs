// SPDX-License-Identifier: MPL-2.0

const columns = [
  "account", "folder", "message_id", "subject", "from", "to", "cc",
  "date_utc", "size_bytes", "read", "flagged", "has_attachments",
];

function quote(value) {
  let text = String(value ?? "");
  // Quoting alone does not stop spreadsheets from evaluating formulas.
  if (/^[\s\p{Cc}\p{Cf}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text)) {
    text = "'" + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

export function row(values, delimiter) {
  return values.map(quote).join(delimiter) + "\r\n";
}

export function header(delimiter, fields = columns) {
  if (![";", ",", "\t"].includes(delimiter)) throw new Error("Invalid delimiter");
  return "\uFEFF" + row(fields, delimiter);
}

export function messageRow(account, folder, message, attachments, delimiter) {
  const date = message.date;
  return row([
    account, folder, message.headerMessageId, message.subject, message.author,
    message.recipients?.join(", "), message.ccList?.join(", "),
    Number.isFinite(date?.getTime()) ? date.toISOString() : "",
    message.size, message.read, message.flagged, attachments ?? "unknown",
  ], delimiter);
}

function safePart(name) {
  const cleaned = name.replace(/[<>:"/\\|?*%\p{Cc}\p{Cf}]/gu, "_")
    .trim().replace(/^[. ]+|[. ]+$/g, "");
  // Keep the entire filename below common filesystem byte limits.
  let part = "";
  let bytes = 0;
  const encoder = new TextEncoder();
  for (const char of cleaned) {
    bytes += encoder.encode(char).length;
    if (bytes > 105) break;
    part += char;
  }
  return part || "_";
}

export function filename(account, folder, now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  const day = now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
  const time = pad(now.getHours()) + pad(now.getMinutes());
  return safePart(account) + "_" + safePart(folder) + "_" + day + "-" + time + ".csv";
}
