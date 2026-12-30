// Validate one proposed purchase per item against a frozen catalog snapshot.
const filled = (v) => typeof v === "string" && v.trim().length > 0;
const cents = (v) => Number.isSafeInteger(v) && v >= 0;
const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const oneUnit = (record) =>
  !Object.hasOwn(record, "quantity") || record.quantity === 1;
const list = (a) => Array.isArray(a) && a.length > 0 && a.every(filled);
const instant = (x) =>
  filled(x) &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().replace(".000", "") === x;
export function validate(input) {
  if (
    !object(input) ||
    !instant(input.asOf) ||
    !Array.isArray(input.items) ||
    !input.items.length ||
    input.items.length > 1000 ||
    !input.items.every(object)
  )
    throw new Error(
      "Expected a UTC asOf (YYYY-MM-DDTHH:mm:ssZ) and 1–1000 item objects.",
    );
  const counts = new Map();
  for (const { sku } of input.items)
    if (filled(sku)) counts.set(sku.trim(), (counts.get(sku.trim()) || 0) + 1);
  const items = input.items.map((p, i) => {
    const checks = [];
    function check(area, issue, ask = false) {
      checks.push({
        area,
        status: issue ? (ask ? "Ask" : "Block") : "Pass",
        message: issue || "Passed",
      });
    }
    const {
      sku,
      name,
      mpn,
      spec,
      vehicle,
      fits,
      variants,
      selection,
      stock,
      updated,
      price,
      core,
      offer,
      checkout,
    } = p;
    check(
      "Identity",
      ![sku, name, mpn, spec].every(filled)
        ? "Supply SKU, name, part number and specification."
        : counts.get(sku.trim()) > 1
          ? "Resolve the duplicate SKU."
          : "",
    );
    const noChoice = (x) => x == null || x === "";
    const any = fits === "universal";
    check(
      "Fitment",
      any
        ? ""
        : !list(fits)
          ? "Supply verified applications or declare universal fit."
          : noChoice(vehicle)
            ? "Ask for the exact vehicle and engine."
            : !fits.includes(vehicle)
              ? "Selected vehicle is outside the approved applications."
              : "",
      !any && list(fits) && noChoice(vehicle),
    );
    const age =
      (Date.parse(input.asOf) -
        (instant(updated) ? Date.parse(updated) : NaN)) /
      60000;
    check(
      "Inventory",
      !oneUnit(p)
        ? "This demo supports one unit per order. Set quantity to 1 or omit it."
        : !Number.isSafeInteger(stock) || stock < 1
          ? "Confirm at least one sellable unit."
          : !(age >= 0 && age <= 15)
            ? "Refresh inventory. Snapshot must be 0–15 minutes old."
            : "",
    );
    const validMoney =
      cents(price) && price > 0 && cents(core) && cents(price + core);
    check(
      "Pricing",
      validMoney
        ? ""
        : "Provide a positive USD price and a nonnegative required deposit in whole cents.",
    );
    check(
      "Variant",
      variants === null
        ? noChoice(selection)
          ? ""
          : "Remove the buyer selection. This product has no variants."
        : !list(variants)
          ? "Define the available choices or set variants to null."
          : noChoice(selection)
            ? "Ask the buyer to choose a variant."
            : !variants.includes(selection)
              ? "Select a listed variant."
              : "",
      list(variants) && noChoice(selection),
    );
    check(
      "Offer",
      object(offer) &&
        filled(sku) &&
        offer.sku === sku &&
        offer.currency === "USD" &&
        cents(price) &&
        offer.price === price &&
        typeof offer.available === "boolean" &&
        Number.isSafeInteger(stock) &&
        stock >= 0 &&
        offer.available === stock > 0
        ? ""
        : "Align the machine-readable offer with SKU, USD base price and stock.",
    );

    let cartIssue = "",
      pendingChoice = false;
    if (
      !validMoney ||
      !object(checkout) ||
      checkout.sku !== sku ||
      !filled(sku) ||
      checkout.currency !== "USD"
    )
      cartIssue = "Verify the checkout SKU, USD currency and catalog amounts.";
    else if (!oneUnit(checkout))
      cartIssue =
        "Checkout must quote exactly one unit. Set quantity to 1 or omit it.";
    else if (variants === null && !noChoice(checkout.selection))
      cartIssue = "Remove the cart selection. This product has no variants.";
    else if (checkout.total !== price + core || checkout.core !== core)
      cartIssue =
        "Expected $" +
        ((price + core) / 100).toFixed(2) +
        " including a $" +
        (core / 100).toFixed(2) +
        " deposit. Check both cart amounts.";
    else if (core > 0 && checkout.locked !== true)
      cartIssue = "Prevent removal of the required deposit.";
    else if (
      variants !== null &&
      (!filled(selection) || checkout.selection !== selection)
    ) {
      pendingChoice =
        list(variants) && noChoice(selection) && noChoice(checkout.selection);
      cartIssue = pendingChoice
        ? "Confirm the variant before quoting checkout."
        : "Match the cart to the selected variant.";
    }
    check("Checkout", cartIssue, pendingChoice);
    const passed = checks.filter((c) => c.status === "Pass").length;
    const decision = checks.some((c) => c.status === "Block")
      ? "Block"
      : passed === checks.length
        ? "Ready"
        : "Ask";
    return {
      sku: filled(sku) ? sku : "Row " + (i + 1),
      name: filled(name) ? name : "Unnamed item",
      decision,
      passed,
      checks,
    };
  });
  const passed = items.reduce((sum, x) => sum + x.passed, 0),
    total = items.length * 7;
  return {
    asOf: input.asOf,
    passed,
    total,
    score: Math.floor((100 * passed) / total),
    items,
  };
}
