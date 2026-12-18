import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.FLOWPLAN_DATA_DIR = mkdtempSync(join(tmpdir(), "flowplan-responses-"));
import { responsesBody, responsesPieces } from "../lib/ai/responses";
import type { AiConfig, TokenUsage } from "../lib/ai/providers";
const config: AiConfig = { kind: "openai", baseUrl: "https://provider.example/v1", model: "gpt-6-luna", apiMode: "responses", reasoningEffort: "low", apiKey: "secret-test-abcdefgh", trusted: true };
async function* stream(frames: unknown[]) {
  const text = frames.map((x) => `data: ${JSON.stringify(x)}\n\n`).join("");
  for (let i = 0; i < text.length; i += 7) yield Buffer.from(text.slice(i, i + 7));
}
const done = { type: "response.completed", response: { status: "completed", usage: { input_tokens: 12, output_tokens: 4 } } };
test("Responses uses instructions, typed history/images and disables storage", () => {
  const body = responsesBody(config, { system: "system", messages: [{ role: "user", content: "hi", images: [{ mime: "image/png", data: "abc" }] }, { role: "assistant", content: "hello" }] }, 100);
  assert.equal(body.instructions, "system"); assert.equal(body.store, false); assert.equal(body.max_output_tokens, 100);
  assert.equal(body.input[0].content[0].type, "input_text"); assert.equal(body.input[1].content[0].type, "output_text"); assert.equal(body.input[0].content[1].type, "input_image");
  assert.deepEqual(body.reasoning, { effort: "low" }); assert.ok(!("temperature" in body));
  const plain = responsesBody({ ...config, reasoningEffort: "" }, { messages: [], temperature: 0.5 }, 50);assert.ok(!("instructions" in plain));assert.ok(!("reasoning" in plain));assert.equal(plain.temperature, 0.5);
});
test("fragmented Responses stream yields only visible text and terminal usage", async () => {
  const usage: TokenUsage = {};let text = "";
  for await (const part of responsesPieces(config, stream([{ type: "response.reasoning_summary_text.delta", delta: "private reasoning" }, { type: "response.output_text.delta", delta: "Hello" }, done]), usage)) text += part;
  assert.equal(text, "Hello");assert.deepEqual(usage, { input: 12, output: 4 });
});
test("failed, incomplete, malformed or truncated Responses streams fail without secret echoes", async () => {
  for (const type of ["error", "response.failed", "response.incomplete"]) {
    await assert.rejects(async () => {for await (const x of responsesPieces(config, stream([{ type, error: { message: `bad ${config.apiKey}` } }]))) void x;}, (e: Error) => !e.message.includes(config.apiKey!));
  }
  await assert.rejects(async () => {for await (const x of responsesPieces(config, stream([{ type: "response.output_text.delta", delta: "partial" }]))) void x;}, /before completion/);
  await assert.rejects(async () => {for await (const x of responsesPieces(config, (async function*(){yield Buffer.from("data: nope\n\n");})())) void x;}, /Invalid Responses/);
  await assert.rejects(async () => {for await (const x of responsesPieces(config, stream([{ type: "response.completed", response: { status: "incomplete" } }]))) void x;}, /did not complete/);
});
test("consumer cancellation closes the source stream", async () => {
  let closed = false;
  async function* source(){try{yield Buffer.from('data: {"type":"response.output_text.delta","delta":"one"}\n\n');yield Buffer.from('data: {"type":"response.output_text.delta","delta":"two"}\n\n');}finally{closed=true;}}
  for await (const part of responsesPieces(config, source())) {assert.equal(part,"one");break;}
  assert.equal(closed,true);
});
test("terminal usage ignores invalid token values",async()=>{
 const usage:TokenUsage={};for await(const x of responsesPieces(config,stream([{type:"response.completed",response:{usage:{input_tokens:-1,output_tokens:"bad"}}}]),usage))void x;assert.deepEqual(usage,{});
});

test("provider schema preserves backward default and explicit Responses configuration", async()=>{
 const {aiProviderSchema,instanceAiSettings}=await import("../lib/ai/settings");
 const input={kind:"openai",baseUrl:config.baseUrl,model:config.model};
 assert.equal(aiProviderSchema.parse(input).apiMode,undefined);assert.equal(aiProviderSchema.parse({...input,apiMode:"responses"}).apiMode,"responses");
 assert.equal(aiProviderSchema.safeParse({...input,apiMode:"invalid"}).success,false);
 process.env.FLOWPLAN_AI_PROVIDER="openai";process.env.FLOWPLAN_AI_API_MODE="responses";process.env.FLOWPLAN_AI_MODEL="gpt-6-luna";
 assert.equal((await instanceAiSettings()).provider?.apiMode,"responses");
 delete process.env.FLOWPLAN_AI_API_MODE;assert.equal((await instanceAiSettings()).provider?.apiMode,undefined);
});
