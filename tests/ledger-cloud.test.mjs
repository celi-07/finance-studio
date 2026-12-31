import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { ConflictError, deleteCloud, saveCloud } from "../app/lib/ledger-cloud.ts";

const lunch = {
  id: "lunch",
  occurred_on: "2026-12-01",
  kind: "expense",
  description: "Lunch",
  amount_minor: 4500000,
  account_id: "bank",
  destination_account_id: null,
  category_id: null,
  notes: "",
  custom_values: {},
  reimbursable_minor: 0,
  counterparty: "",
  due_on: null,
};

// The real client talks to a small stand-in for the API that gives every save a new version.
function api() {
  const rows = new Map();
  const requests = [];
  let saves = 0;
  const version = () => `2026-12-31T08:00:00.${String(++saves).padStart(6, "0")}+00:00`;

  // Compares like PostgreSQL: is.null for empty values, JSON for lists, text for the rest.
  const matches = (row, [key, filter]) =>
    filter === "is.null"
      ? row[key] === null
      : filter === "eq." + (typeof row[key] === "object" ? JSON.stringify(row[key]) : row[key]);

  const fetch = async (address, { method, body }) => {
    const { pathname, searchParams } = new URL(address);
    const versioned = pathname.endsWith("/transactions");
    const store = row => rows.set(row.id, versioned ? { ...row, updated_at: version() } : row);
    requests.push(method);
    if (method === "POST") {
      const sent = JSON.parse(body);
      for (const row of sent) {
        store({ ...rows.get(row.id), ...row });
      }
      return Response.json(sent.map(row => rows.get(row.id)));
    }
    const filters = [...searchParams].filter(([key]) => key !== "select");
    const matching = [...rows.values()].filter(row => filters.every(item => matches(row, item)));
    for (const row of matching) {
      if (method === "DELETE") {
        rows.delete(row.id);
      } else {
        store({ ...row, ...JSON.parse(body) });
      }
    }
    return Response.json(matching.map(row => rows.get(row.id) ?? row));
  };

  const client = createClient("http://localhost", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  return { client, requests, rows };
}

const goal = {
  id: "goal",
  ledger_id: null,
  name: "Emergency fund, phase 1",
  currency: "IDR",
  target_minor: 100000000,
  reserved_minor: 0,
  target_on: null,
};

const field = {
  id: "field",
  label: "Payment method",
  field_type: "select",
  options: ["Card", "Cash"],
  required: false,
  position: 0,
  archived: false,
};

async function add(client, collection, row) {
  const { saved, error } = await saveCloud(client, "user", collection, [row], []);
  assert.equal(error, undefined);
  return saved;
}

for (const [collection, row, first, second] of [
  ["transactions", lunch, { amount_minor: 5000000 }, { notes: "With Budi" }],
  ["savings_goals", goal, { target_on: "2027-06-01" }, { name: "House" }],
  ["field_definitions", field, { options: ["Card"] }, { required: true }],
]) {
  test(`an old copy cannot overwrite or delete a newer record in ${collection}`, async () => {
    const { client, requests, rows } = api();
    const opened = await add(client, collection, row);
    const newer = await saveCloud(client, "user", collection, [{ ...row, ...first }], opened);
    assert.equal(newer.error, undefined);
    const stored = structuredClone(rows.get(row.id));

    const stale = await saveCloud(client, "user", collection, [{ ...row, ...second }], opened);
    assert.ok(stale.error instanceof ConflictError);
    assert.deepEqual(stale.saved, []);
    await assert.rejects(deleteCloud(client, "user", collection, opened[0]), ConflictError);
    assert.deepEqual(rows.get(row.id), stored);
    // One request each: checking first and saving later would leave a gap.
    assert.deepEqual(requests, ["POST", "PATCH", "PATCH", "DELETE"]);

    // The copy that a save returns is good for the next edit and for deleting.
    const again = await saveCloud(
      client,
      "user",
      collection,
      [{ ...row, ...first, ...second }],
      newer.saved,
    );
    assert.equal(again.error, undefined);
    await deleteCloud(client, "user", collection, again.saved[0]);
    assert.equal(rows.size, 0);
  });
}

test("an edit does not bring back a deleted record", async () => {
  const { client, rows } = api();
  const opened = await add(client, "transactions", lunch);
  rows.clear();
  const { error } = await saveCloud(client, "user", "transactions", [lunch], opened);
  assert.ok(error instanceof ConflictError);
  assert.equal(rows.size, 0);
});

test("rows that were saved are returned even when another row has a conflict", async () => {
  const { client, rows } = api();
  const other = { ...field, id: "other", label: "Place", position: 1 };
  const opened = [
    ...(await add(client, "field_definitions", field)),
    ...(await add(client, "field_definitions", other)),
  ];
  rows.set("other", { ...rows.get("other"), label: "City" });

  const { saved, error } = await saveCloud(
    client,
    "user",
    "field_definitions",
    [
      { ...field, position: 1 },
      { ...other, position: 0 },
    ],
    opened,
  );
  assert.ok(error instanceof ConflictError);
  assert.deepEqual(
    saved.map(row => [row.id, row.position]),
    [["field", 1]],
  );
});

test("deleting a combined payment removes every payment in it", async () => {
  const { client, rows } = api();
  for (const id of ["a", "b"]) {
    await add(client, "reimbursement_receipts", { id, payment_group_id: "a", notes: "" });
  }
  await deleteCloud(client, "user", "reimbursement_receipts", { id: "a" }, "a");
  assert.equal(rows.size, 0);
  await assert.rejects(
    deleteCloud(client, "user", "reimbursement_receipts", { id: "a" }, "a"),
    ConflictError,
  );
});
