import { basename, extname, join, normalize } from "node:path";
import { mkdirSync, statSync } from "node:fs";

const ROOT = normalize(join(import.meta.dir, "..", ".."));
const MODELS_DIR = join(ROOT, "assets", "models");
const REFS_DIR = join(ROOT, "docs", "references");
const PORT = 4173;

const ALLOWED_IMG_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const ALLOWED_REF_CATEGORIES = new Set([
  "overview",
  "animals",
  "nature",
  "pieces",
  "structures",
  "units",
]);

function safeJoin(base: string, rel: string): string | null {
  const full = normalize(join(base, rel));
  if (!full.startsWith(base)) return null;
  return full;
}

function sanitizeFilename(name: string): string {
  const raw = basename(name)
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "_");
  return raw || `ref_${Date.now()}.png`;
}

async function listGlbFiles() {
  const glob = new Bun.Glob("**/*.glb");
  const files: Array<{
    path: string;
    sizeBytes: number;
    category: string;
    name: string;
  }> = [];
  for await (const rel of glob.scan({ cwd: MODELS_DIR })) {
    const clean = rel.replaceAll("\\", "/");
    const full = join(MODELS_DIR, rel);
    const sizeBytes = statSync(full).size;
    const slash = clean.indexOf("/");
    const category = slash >= 0 ? clean.slice(0, slash) : "otros";
    const name = slash >= 0 ? clean.slice(slash + 1) : clean;
    files.push({ path: clean, sizeBytes, category, name });
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

async function listReferenceFiles() {
  const glob = new Bun.Glob("**/*.{png,jpg,jpeg,webp,PNG,JPG,JPEG,WEBP}");
  const files: Array<{
    path: string;
    sizeBytes: number;
    category: string;
    name: string;
  }> = [];
  for await (const rel of glob.scan({ cwd: REFS_DIR })) {
    const clean = rel.replaceAll("\\", "/");
    const full = join(REFS_DIR, rel);
    const sizeBytes = statSync(full).size;
    const slash = clean.indexOf("/");
    const category = slash >= 0 ? clean.slice(0, slash) : "overview";
    const name = slash >= 0 ? clean.slice(slash + 1) : clean;
    files.push({ path: clean, sizeBytes, category, name });
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

const server = Bun.serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return new Response(Bun.file(join(import.meta.dir, "index.html")), {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    if (url.pathname === "/api/models") {
      return Response.json(await listGlbFiles());
    }

    if (url.pathname === "/api/references") {
      return Response.json(await listReferenceFiles());
    }

    if (url.pathname === "/api/references/upload" && req.method === "POST") {
      try {
        const form = await req.formData();
        const file = form.get("file");
        const categoryRaw = String(
          form.get("category") ?? "overview",
        ).toLowerCase();
        const category = ALLOWED_REF_CATEGORIES.has(categoryRaw)
          ? categoryRaw
          : "overview";

        if (!(file instanceof File)) {
          return Response.json({ error: "Archivo inválido" }, { status: 400 });
        }

        const ext = extname(file.name).toLowerCase();
        if (!ALLOWED_IMG_EXTS.has(ext)) {
          return Response.json(
            { error: "Solo se permiten PNG, JPG, JPEG o WEBP" },
            { status: 400 },
          );
        }

        const targetDir =
          category === "overview" ? REFS_DIR : join(REFS_DIR, category);
        mkdirSync(targetDir, { recursive: true });
        const safeName = sanitizeFilename(file.name);
        const dest = safeJoin(
          REFS_DIR,
          category === "overview" ? safeName : `${category}/${safeName}`,
        );
        if (!dest) {
          return Response.json({ error: "Ruta no permitida" }, { status: 403 });
        }

        await Bun.write(dest, file);
        const relPath =
          category === "overview" ? safeName : `${category}/${safeName}`;
        return Response.json({
          ok: true,
          path: relPath,
          category,
          name: safeName,
        });
      } catch (err) {
        return Response.json({ error: String(err) }, { status: 500 });
      }
    }

    if (url.pathname.startsWith("/models/")) {
      const rel = decodeURIComponent(url.pathname.slice("/models/".length));
      const full = safeJoin(MODELS_DIR, rel);
      if (!full) return new Response("Forbidden", { status: 403 });
      const file = Bun.file(full);
      if (!(await file.exists()))
        return new Response("Not found", { status: 404 });
      return new Response(file, {
        headers: { "Content-Type": "model/gltf-binary" },
      });
    }

    if (url.pathname.startsWith("/references/")) {
      const rel = decodeURIComponent(url.pathname.slice("/references/".length));
      const full = safeJoin(REFS_DIR, rel);
      if (!full) return new Response("Forbidden", { status: 403 });
      const file = Bun.file(full);
      if (!(await file.exists()))
        return new Response("Not found", { status: 404 });
      return new Response(file);
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log(`Catan 3D Dev Studio running at http://localhost:${server.port}`);
