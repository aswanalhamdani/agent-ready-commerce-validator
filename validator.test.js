import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import sample from "./sample.json" with { type: "json" };
import { validate } from "./validator.js";
const good = sample.items[5];
function run(changes = {}, base = good) {
  return validate({ asOf: sample.asOf, items: [{ ...base, ...changes }] })
    .items[0];
}
test("six independent proposals, one ready", () => {
  const r = validate(sample);
  assert.deepEqual([r.passed, r.total, r.score], [35, 42, 83]);
  assert.deepEqual(
    r.items.map((x) => x.decision),
    ["Block", "Ask", "Block", "Block", "Block", "Ready"],
  );
});
test("reject bad envelopes", () => {
  for (const v of [
    null,
    {},
    { ...sample, items: [] },
    { ...sample, items: [null] },
    { ...sample, asOf: "2027-02-30T10:00:00Z" },
    { ...sample, items: Array(1001).fill(good) },
  ])
    assert.throws(() => validate(v));
});
test("both duplicates fail", () =>
  assert.deepEqual(
    validate({ ...sample, items: [good, good] }).items.map((x) => x.decision),
    ["Block", "Block"],
  ));
for (const [name, patch, want] of [
  ["unspecified fit", { fits: null }, "Block"],
  ["blank part number", { mpn: " " }, "Block"],
  ["incomplete shopper request", { fits: ["X"], vehicle: null }, "Ask"],
  ["wrong engine", { fits: ["X"] }, "Block"],
  ["unknown variant", { variants: ["L"], selection: "R" }, "Block"],
  ["unselected variant", { variants: ["L"] }, "Ask"],
  [
    "missing selection with stale stock",
    { variants: ["L"], stock: 0 },
    "Block",
  ],
  ["old data", { updated: "2027-01-05T11:44:59Z" }, "Block"],
  ["exact freshness limit", { updated: "2027-01-05T11:45:00Z" }, "Ready"],
  ["future timestamp", { updated: "2027-01-05T12:00:01Z" }, "Block"],
  ["negative deposit", { core: -1 }, "Block"],
  ["fractional cents", { price: 1.2 }, "Block"],
  [
    "different currency",
    { offer: { ...good.offer, currency: "EUR" } },
    "Block",
  ],
  ["different SKU", { checkout: { ...good.checkout, sku: "OTHER" } }, "Block"],
  ["stock conflict", { offer: { ...good.offer, available: false } }, "Block"],
  ["missing checkout", { checkout: null }, "Block"],
  ["null variant rule is explicit", { variants: undefined }, "Block"],
  [
    "matching selection",
    {
      variants: ["R"],
      selection: "R",
      checkout: { ...good.checkout, selection: "R" },
    },
    "Ready",
  ],
])
  test(name, () => assert.equal(run(patch).decision, want));
test("fitment and required deposit are independent gates", () => {
  const turbo = sample.items[0],
    vehicle = turbo.fits[0],
    checkout = { ...turbo.checkout, core: 50000, total: 461400, locked: true };
  assert.equal(run({ vehicle }, turbo).decision, "Block");
  assert.equal(run({ checkout }, turbo).decision, "Block");
  assert.equal(
    run({ vehicle, checkout: { ...checkout, locked: false } }, turbo).decision,
    "Block",
  );
  assert.equal(run({ vehicle, checkout }, turbo).decision, "Ready");
});
test("CLI returns 0, 1 or 2", () => {
  for (const [input, status] of [
    [{ ...sample, items: [good] }, 0],
    [sample, 1],
    [{}, 2],
  ]) {
    const result = spawnSync(process.execPath, ["cli.js"], {
      input: JSON.stringify(input),
    });
    assert.equal(result.status, status);
    if (status !== 2)
      assert.deepEqual(JSON.parse(result.stdout), validate(input));
  }
});

for (const quantity of [0, 2, 3, 1.5, -1, null, "1", true]) {
  test(
    "reject unsupported quantity " +
      JSON.stringify(quantity) +
      " on either side",
    () => {
      const cart = { ...good.checkout, quantity };
      for (const patch of [
        { quantity },
        { checkout: cart },
        { stock: 1, quantity, checkout: cart },
      ])
        assert.equal(run(patch).decision, "Block");
    },
  );
}
test("omitted quantity defaults to one independently", () => {
  for (const patch of [
    {},
    { quantity: 1 },
    { checkout: { ...good.checkout, quantity: 1 } },
    { quantity: 1, checkout: { ...good.checkout, quantity: 1 } },
  ])
    assert.equal(run(patch).decision, "Ready");
});
test("fixed products do not accept selections", () => {
  for (const [selection, cart] of [
    ["Left", null],
    [null, "Right"],
    ["Left", "Right"],
    ["Left", "Left"],
    [false, 0],
  ])
    assert.equal(
      run({ selection, checkout: { ...good.checkout, selection: cart } })
        .decision,
      "Block",
    );
});
test("mirror requests input until both selections agree", () => {
  const mirror = sample.items[1];
  assert.equal(run({}, mirror).decision, "Ask");
  assert.equal(
    run(
      {
        selection: "Right",
        checkout: { ...mirror.checkout, selection: "Left" },
      },
      mirror,
    ).decision,
    "Block",
  );
  assert.equal(
    run(
      {
        selection: "Right",
        checkout: { ...mirror.checkout, selection: "Right" },
      },
      mirror,
    ).decision,
    "Ready",
  );
});
test("reserve 100 percent for a perfect run", () => {
  for (const length of [30, 1000]) {
    const items = Array.from({ length }, (_, i) => {
      const sku = "T-" + i;
      return {
        ...good,
        sku,
        offer: { ...good.offer, sku },
        checkout: { ...good.checkout, sku },
      };
    });
    const input = { ...sample, items };
    assert.equal(validate(input).score, 100);
    items[0].updated = "2027-01-05T09:00:00Z";
    const r = validate(input);
    assert.equal(r.passed, length * 7 - 1);
    assert.equal(r.items[0].decision, "Block");
    assert.equal(r.score, 99);
  }
});
