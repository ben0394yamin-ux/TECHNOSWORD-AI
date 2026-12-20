import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("index.html", "utf8");
const config = readFileSync("config.js", "utf8");
const worker = readFileSync("backend/worker.js", "utf8");
const schema = readFileSync("backend/schema.sql", "utf8");

const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map((m) => m[1]);
const duplicates = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepEqual([...new Set(duplicates)], [], "HTML must not contain duplicate element IDs");

const idSet = new Set(ids);
const refs = [...html.matchAll(/getElementById\\(["']([^"']+)["']\\)/g)].map((m) => m[1]);
const missingRefs = [...new Set(refs.filter((id) => !idSet.has(id)))];
assert.deepEqual(missingRefs, [], "Every literal getElementById reference must exist in the page");

const anchors = [...html.matchAll(/href=["']#([^"']+)["']/g)].map((m) => m[1]);
const brokenAnchors = [...new Set(anchors.filter((id) => !idSet.has(id)))];
assert.deepEqual(brokenAnchors, [], "Every in-page navigation link must point to an existing element");

for (const id of [
  "lang", "startAI", "send", "prompt", "chatLog", "accountPreviewForm",
  "accountStatus", "generateImage", "imageStatus", "aparatPlayer"
]) {
  assert.ok(idSet.has(id), `Required UI element is missing: #${id}`);
}

assert.match(html, /role=["']status["']/, "User-facing operation status should be announced accessibly");
assert.match(html, /catch\\s*\\(err\\)/, "The frontend should handle failed operations");
assert.match(html, /finally\\s*\\{/, "Async UI operations should restore controls in finally blocks");
assert.match(html, /@huggingface\\/transformers@\\d+\\.\\d+\\.\\d+/, "The model runtime dependency must be version-pinned");
assert.match(config, /TECHNOSWORD_API_URL/, "The frontend API configuration key must exist");

for (const route of ["/health", "/api/signup", "/api/login", "/api/logout", "/api/me", "/api/account", "/api/conversations", "/api/image"]) {
  assert.ok(worker.includes(route), `Expected backend route marker is missing: ${route}`);
}

for (const table of ["users", "sessions", "daily_usage", "conversations", "messages", "rate_limits"]) {
  assert.match(schema, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, "i"), `Database table is missing: ${table}`);
}

console.log(`Stability checks passed: ${ids.length} unique UI IDs, ${refs.length} DOM references, ${anchors.length} in-page links, backend route markers, and database tables.`);
