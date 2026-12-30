import { readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const data = JSON.stringify(JSON.parse(read("sample.json"))).replaceAll(
  "<",
  "\\u003c",
);
const code = read("validator.js").replace(
  "export function validate",
  "function validate",
);
writeFileSync(
  new URL("index.html", import.meta.url),
  read("dashboard.html").replace(
    "/*bundle*/",
    () => code + "\nconst sample=" + data + ";\n" + read("dashboard.js"),
  ),
);
