import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { join, normalize } from "node:path";

const ROOT = normalize(join(import.meta.dir, ".."));
const SRC = join(ROOT, "assets", "models");
const DEST = join(ROOT, "apps", "web", "public", "models");

if (!existsSync(SRC)) {
  console.error(`Source models directory not found: ${SRC}`);
  process.exit(1);
}

rmSync(DEST, { recursive: true, force: true });
mkdirSync(DEST, { recursive: true });
cpSync(SRC, DEST, { recursive: true });

console.log(`Synced models: ${SRC} -> ${DEST}`);
