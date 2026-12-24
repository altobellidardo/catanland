import { join, normalize } from "node:path";

const ROOT = normalize(join(import.meta.dir, "..", ".."));
const MODELS_DIR = join(ROOT, "assets", "models");
const PORT = 4173;

async function listGlbFiles(): Promise<string[]> {
  const glob = new Bun.Glob("**/*.glb");
  const files: string[] = [];
  for await (const rel of glob.scan({ cwd: MODELS_DIR })) {
    files.push(rel.replaceAll("\\", "/"));
  }
  return files.sort();
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/api/models") {
      return Response.json(await listGlbFiles());
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(Bun.file(join(import.meta.dir, "index.html")), {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }
    if (url.pathname.startsWith("/models/")) {
      const rel = decodeURIComponent(url.pathname.slice("/models/".length));
      const full = normalize(join(MODELS_DIR, rel));
      if (!full.startsWith(MODELS_DIR)) {
        return new Response("Forbidden", { status: 403 });
      }
      const file = Bun.file(full);
      if (!(await file.exists())) {
        return new Response("Not found", { status: 404 });
      }
      return new Response(file, {
        headers: { "Content-Type": "model/gltf-binary" },
      });
    }
    return new Response("Not found", { status: 404 });
  },
});

console.log(`GLB Viewer running at http://localhost:${server.port}`);
