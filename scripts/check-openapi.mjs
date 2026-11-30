import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const specPath = path.join(root, "openapi.yaml");
if (!fs.existsSync(specPath)) {
  console.error("openapi.yaml missing");
  process.exit(1);
}
const spec = fs.readFileSync(specPath, "utf8");

const apiRoot = path.join(root, "app", "api");
const documented = new Set([...spec.matchAll(/^  (\/api\/[^:]+):$/gm)].map((match) => match[1]));

function collectRoutes(dir) {
  const found = new Set();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "[...nextauth]") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      for (const route of collectRoutes(full)) found.add(route);
    } else if (entry.name === "route.ts") {
      const relative = path.relative(path.join(root, "app"), full).replace(/\\/g, "/");
      found.add(`/${relative.replace(/\/route\.ts$/, "").replace(/\[([^\]]+)\]/g, "{$1}")}`);
    }
  }
  return found;
}

const implemented = collectRoutes(apiRoot);
const missing = [...implemented].filter((route) => !documented.has(route));
if (missing.length) {
  console.error("OpenAPI missing paths:", missing.sort().join(", "));
  process.exit(1);
}

const stale = [...documented].filter((route) => !implemented.has(route));
if (stale.length) {
  console.error("OpenAPI documents non-existent routes:", stale.sort().join(", "));
  process.exit(1);
}

for (const route of implemented) {
  const escaped = route.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = spec.match(
    new RegExp(`^  ${escaped}:\\n([\\s\\S]*?)(?=^  /api/|(?![\\s\\S]))`, "m")
  );
  if (
    !block ||
    !/^\s{4}(get|post|put|patch|delete):/m.test(block[1]) ||
    !/responses:/.test(block[1])
  ) {
    console.error(`OpenAPI ${route} tidak punya method/responses.`);
    process.exit(1);
  }
}

console.log(`OpenAPI check passed (${implemented.size} routes terdocumentasi).`);
