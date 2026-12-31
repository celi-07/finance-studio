import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { handleKeepAlive } from "../app/lib/keep-alive-server.ts";

const env = {
  SUPABASE_URL: "https://fixture.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
};

test("keep-alive makes one counter call with a hash the database accepts", async t => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([String(url), JSON.parse(options.body)]);
    return Response.json(true);
  });
  const response = await handleKeepAlive(env);
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], env.SUPABASE_URL + "/rest/v1/rpc/ledger_ai_demo_reserve");
  assert.match(calls[0][1].p_visitor_hash, /^[a-f0-9]{64}$/);
});

test("keep-alive reports database failures without exposing details", async t => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: "internal detail" }, { status: 500 }),
  );
  const response = await handleKeepAlive(env);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { ok: false });
});

test("the cron runs daily against the keep-alive route", () => {
  const { crons } = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.deepEqual(crons, [{ path: "/api/keep-alive", schedule: "0 20 * * *" }]);
});
