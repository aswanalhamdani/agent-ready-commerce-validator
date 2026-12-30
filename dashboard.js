const $ = (id) => document.getElementById(id);
const safe = (x) =>
  (typeof x === "object" ? JSON.stringify(x) : String(x))
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const usd = (x) =>
  cents(x)
    ? (x / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
    : "Unknown";
const badge = (status) =>
  '<span class="pill ' + status + '">' + status + "</span>";
let data = structuredClone(sample),
  report,
  index = 0,
  demo = true;
function render() {
  report = validate(data);
  const { items, score, passed, total } = report;
  $("subtitle").textContent =
    (demo ? "Fictional demo" : "Custom snapshot") +
    " · " +
    items.length +
    (items.length === 1 ? " order · " : " orders · ") +
    data.asOf.replace("T", " ").replace("Z", " UTC");
  $("cards").innerHTML =
    '<div class="card"><small>CHECKS PASSED</small><strong>' +
    score +
    "%</strong><p>" +
    passed +
    " of " +
    total +
    ' checks</p><div class="meter"><div style="width:' +
    score +
    '%"></div></div></div>' +
    ["Block", "Ask", "Ready"]
      .map(
        (d, i) =>
          '<div class="card">' +
          badge(d) +
          "<strong>" +
          items.filter((x) => x.decision === d).length +
          "</strong><p>" +
          ["Fix a conflict", "Get buyer input", "All checks passed"][i] +
          "</p></div>",
      )
      .join("");
  const visible = items
    .map((x, i) => i)
    .filter(
      (i) => !$("filter").value || items[i].decision === $("filter").value,
    );
  if (!visible.includes(index)) index = visible[0];
  $("rows").innerHTML =
    visible
      .map((i) => {
        const x = items[i];
        return (
          '<button class="row" aria-pressed="' +
          (index === i) +
          '" data-index="' +
          i +
          '"><span>' +
          safe(x.name) +
          "<small>" +
          safe(x.sku) +
          " · " +
          usd(data.items[i].price) +
          "</small></span><small>" +
          x.passed +
          "/7</small>" +
          badge(x.decision) +
          "</button>"
        );
      })
      .join("") || '<p class="head">No orders match this filter.</p>';
  const panel = $("detail");
  if (index === undefined) {
    panel.textContent = "Select another filter to see the checks.";
    return;
  }
  const x = items[index],
    p = data.items[index];
  panel.innerHTML =
    '<div class="bar"><small>' +
    safe(x.sku) +
    "</small>" +
    badge(x.decision) +
    "</div><h2>" +
    safe(x.name) +
    '</h2><div class="facts"><div>Buyer vehicle · ' +
    safe(p.vehicle ?? "Unspecified") +
    "</div><div>Fits · " +
    safe(
      Array.isArray(p.fits)
        ? p.fits.map((v) => (typeof v === "string" ? v : "?")).join(", ")
        : p.fits,
    ) +
    "</div><div>Base " +
    usd(p.price) +
    " + deposit " +
    usd(p.core) +
    " · Cart " +
    usd(p.checkout?.total) +
    "</div></div>" +
    x.checks
      .map(
        (c) =>
          '<div class="line"><strong>' +
          c.area +
          "</strong>" +
          badge(c.status) +
          (c.status === "Pass" ? "" : "<p>" + c.message + "</p>") +
          "</div>",
      )
      .join("") +
    (demo && index === 0 && x.decision === "Block"
      ? '<button class="primary" id="fix">Try a matching order + deposit</button>'
      : "") +
    "<details><summary>Inspect order JSON</summary><pre>" +
    safe(JSON.stringify(p, null, 2)) +
    "</pre></details>";
  if ($("fix"))
    $("fix").onclick = () => {
      p.vehicle = p.fits[0];
      Object.assign(p.checkout, {
        total: p.price + p.core,
        core: p.core,
        locked: true,
      });
      $("filter").value = "";
      render();
      panel.focus();
    };
}
$("rows").onclick = (e) => {
  const row = e.target.closest("button");
  if (!row) return;
  index = Number(row.dataset.index);
  render();
  $("detail").focus({ preventScroll: true });
  if (matchMedia("(max-width:850px)").matches) $("detail").scrollIntoView();
};
$("filter").onchange = render;
$("reset").onclick = () => {
  demo = true;
  data = structuredClone(sample);
  index = 0;
  $("filter").value = "";
  render();
};
$("edit").onclick = () => {
  $("source").value = JSON.stringify(data, null, 2);
  $("error").textContent = "";
  window.frameElement?.scrollIntoView({ block: "start" });
  $("editor").showModal();
};
$("cancel").onclick = () => $("editor").close();
$("apply").onclick = () => {
  try {
    const next = JSON.parse($("source").value);
    validate(next);
    data = next;
    demo = false;
    index = 0;
    $("filter").value = "";
    render();
    $("editor").close();
  } catch (e) {
    $("error").textContent = e.message;
  }
};
$("save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }),
  );
  a.download = "commerce-report.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
render();
