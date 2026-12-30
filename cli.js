import { readFileSync } from "node:fs";
import { validate } from "./validator.js";
try {
  const result = validate(
    JSON.parse(readFileSync(process.argv[2] || 0, "utf8")),
  );
  console.log(JSON.stringify(result, null, 2));
  if (result.items.some((x) => x.decision !== "Ready")) process.exitCode = 1;
} catch (e) {
  console.error(e.message);
  process.exitCode = 2;
}
