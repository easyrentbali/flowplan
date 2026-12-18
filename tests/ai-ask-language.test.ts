import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.FLOWPLAN_DATA_DIR = mkdtempSync(join(tmpdir(), "flowplan-ask-language-"));
process.env.APP_URL = "https://flowplan.example.test";
delete process.env.FLOWPLAN_AI;
const { run, one, id } = await import("../lib/db");
const { createWorkspace, createPage } = await import("../lib/seed");
const { command } = await import("../lib/api");
const { askSystem, prepareAsk } = await import("../lib/ai/ask");
const { withContentLocale, withRequestLocale } = await import("../lib/content-locale");
import type { User } from "../lib/types";

const uid = id();
await run("INSERT INTO users(id,subject,name,email) VALUES(?,?,?,?)", uid, uid, "Language QA", "language@example.test");
const user = { ...(await one<User>("SELECT * FROM users WHERE id=?", uid))!, groups: [], isAdmin: true };
const workspaceId = await createWorkspace(uid, "Language QA");
const space = (await one<{ id: string }>("SELECT id FROM spaces WHERE workspace_id=?", workspaceId))!.id;
const pageId = await createPage(workspaceId, space, uid, "Wartung");
await run("UPDATE documents SET html=? WHERE page_id=?", "<p>Die Wartung beginnt um neun Uhr. Verantwortlich ist Anna.</p>", pageId);
// Prompt preparation only, no model call and no local HTTP server.
await command(user, { action: "admin.ai", settings: { enabled: true, semanticSearch: false, provider: { kind: "ollama", baseUrl: "http://127.0.0.1:1", model: "unused", embeddingModel: "" } } });

test("the prompt has explicit request/question/UI precedence and keeps sources and assistant history out of language choice", () => {
  const system = askSystem(new Date("2026-12-18T00:00:00Z"), "en");
  assert.match(system, /explicit request.*takes priority/i);
  assert.match(system, /Otherwise use the language of the latest question/);
  assert.match(system, /short or mixed-language question.*use the interface language/);
  assert.match(system, /not from the sources.*earlier assistant answers/);
  assert.match(system, /conflicting language requests/);
  assert.match(system, /including.*Indonesian/);
  assert.match(system, /name, identifier, number or other language-neutral fragment.*MUST reply in English/);
  assert.match(system, /Today is 2026-12-18/);
});

test("UI fallback follows regional and script locale semantics", () => {
  for (const [locale, expected] of [["en-US", "English"], ["de", "German"], ["fr", "French"], ["zh-Hant", "English"]] as const)
    assert.match(askSystem(new Date(), locale), new RegExp(`Interface language fallback: ${expected}\\.`));
});

test("an English UI request keeps its language fallback with a German page and previous German answer", async () => {
  const handle = withRequestLocale(async () => await prepareAsk(user, {
    workspaceId,
    question: "Summarize",
    scope: { kind: "page", pageId },
    page: { pageId },
    history: [{ role: "user", content: "Wann ist die Wartung?" }, { role: "assistant", content: "Die Wartung beginnt um neun Uhr. [1]" }],
  }));
  const prepared = await handle(new Request("https://flowplan.example.test/api/ai/ask", { headers: { cookie: "flowplan-lang=en", "accept-language": "de" } }));
  assert.equal(prepared.nothing, false);
  assert.match(prepared.system, /Interface language fallback: English/);
  assert.equal(prepared.sources[0].pageId, pageId);
  assert.match(prepared.messages.at(-1)!.content, /Die Wartung beginnt um neun Uhr/);
  assert.match(prepared.messages[1].content, /Die Wartung/);
  assert.match(prepared.messages.at(-1)!.content, /Current question: Summarize/);
  assert.match(prepared.messages.at(-1)!.content, /language-neutral fragment, answer in English/);
});

test("a current explicit Indonesian request survives prompt preparation unchanged despite a German UI/source", async () => {
  const question = "Summarize the Wartung page in Bahasa Indonesia.";
  const prepared = await withContentLocale("de", () => prepareAsk(user, { workspaceId, question, page: { pageId } }));
  assert.match(prepared.system, /Interface language fallback: German/);
  assert.match(prepared.system, /explicit request.*takes priority/i);
  assert.ok(prepared.messages.at(-1)!.content.includes("Current question: " + question));
});

test("empty retrieval uses the same request-language policy", async () => {
  const prepared = await withContentLocale("en", () => prepareAsk(user, { workspaceId, question: "zzqxvkpnonexistent", scope: { kind: "page", pageId } }));
  assert.equal(prepared.nothing, true);
  assert.match(prepared.system, /Interface language fallback: English/);
});

// Lazy route chunks must receive the parsed request locale explicitly rather
// than relying on ambient context surviving module boundaries.
test("an explicitly supplied request locale survives a different ambient content locale", async () => {
  const prepared = await withContentLocale("de", () => prepareAsk(user, { workspaceId, question: "Anna?", page: { pageId } }, undefined, "en"));
  assert.match(prepared.system, /MUST reply in English/);
  assert.doesNotMatch(prepared.system, /Interface language fallback: German/);
});
