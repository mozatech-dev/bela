// BELA Sprint 1 — audit statis QA (Node stdlib test runner).
// Jalankan: node --test tests/qa-static.test.mjs
// Tes ini tidak menggantikan smoke API; ia menjaga aturan repo yang bisa dicek statis.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SKIP_DIRS = new Set(["node_modules", ".git", ".next", "out", "build", "coverage"]);
const TEXT_EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json", ".css", ".html", ".md", ".sql", ".yml", ".yaml"]);

async function walk(dir, out = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await walk(full, out);
    else out.push(full);
  }
  return out;
}

async function readTextSafe(file) {
  try {
    const info = await stat(file);
    if (info.size > 2_000_000) return null;
    const ext = path.extname(file).toLowerCase();
    if (!TEXT_EXT.has(ext) && ext !== "") return null;
    return await readFile(file, "utf8");
  } catch {
    return null;
  }
}

test("semua fixture JSON berlabel SINTETIS", async () => {
  const files = (await walk(path.join(REPO_ROOT, "fixtures"))).filter((f) => f.endsWith(".json"));
  assert.ok(files.length >= 3, `minimal 3 fixture JSON; ditemukan ${files.length}`);
  for (const file of files) {
    const data = JSON.parse(await readFile(file, "utf8"));
    assert.equal(data.sintetis, true, `${path.relative(REPO_ROOT, file)} harus sintetis: true`);
    assert.match(String(data.label ?? ""), /SINTETIS/i, `${path.relative(REPO_ROOT, file)} harus punya label SINTETIS`);
  }
});

test("tidak ada klaim terlarang di kode/teks produk", async () => {
  const targets = [
    path.join(REPO_ROOT, "src/app"),
    path.join(REPO_ROOT, "src/components"),
    path.join(REPO_ROOT, "src/lib/ui"),
    path.join(REPO_ROOT, "public"),
  ];
  const forbidden = [
    /mengembalikan\s+uang/i,
    /tersambung\s+ke\s+iasc/i,
    /terintegrasi\s+(dengan\s+)?iasc/i,
    /menggantikan\s+kuasa\s+hukum/i,
    /auto[- ]?submit/i,
    /100%\s*(akurat|berhasil)/i,
  ];
  const files = (await walkMany(targets)).filter((f) => /\.(tsx?|jsx?|mjs|css|html|json|md)$/i.test(f));
  for (const file of files) {
    const text = await readTextSafe(file);
    if (text == null) continue;
    for (const re of forbidden) {
      const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
      const global = new RegExp(re.source, flags);
      let m;
      while ((m = global.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 24), m.index).toLowerCase();
        // Penyangkalan eksplisit ("tidak tersambung ke IASC") adalah kalimat aman, bukan klaim.
        if (/(tidak|bukan|jangan|tanpa)\s*$/.test(before)) continue;
        assert.fail(`${path.relative(REPO_ROOT, file)} memuat klaim terlarang: ${re} (konteks: ${shortContext(text, m.index)})`);
      }
    }
  }
});

function shortContext(text, index) {
  return text.slice(Math.max(0, index - 40), index + 80).replace(/\s+/g, " ").trim();
}

async function walkMany(dirs) {
  const all = [];
  for (const d of dirs) await walk(d, all);
  return all;
}

test("tidak ada secret/private key di area kode & konfigurasi repo", async () => {
  const roots = [
    path.join(REPO_ROOT, "src"),
    path.join(REPO_ROOT, "db"),
    path.join(REPO_ROOT, "scripts"),
    path.join(REPO_ROOT, "tests"),
    path.join(REPO_ROOT, ".github"),
  ];
  const rootFiles = ["package.json", "next.config.ts", "tsconfig.json", "eslint.config.mjs"];
  const files = [
    ...(await walkMany(roots)).filter((f) => /\.(tsx?|jsx?|mjs|cjs|json|sql|yml|yaml)$/i.test(f)),
    ...rootFiles.map((f) => path.join(REPO_ROOT, f)),
  ];
  const secretPatterns = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /AKIA[0-9A-Z]{16}/,
    /\bsk-[A-Za-z0-9_-]{20,}\b/,
    /\bAIza[0-9A-Za-z_-]{30,}\b/,
    /\bghp_[A-Za-z0-9]{30,}\b/,
  ];
  for (const file of files) {
    const text = await readTextSafe(file);
    if (text == null) continue;
    for (const re of secretPatterns) {
      assert.ok(!re.test(text), `${path.relative(REPO_ROOT, file)} memuat pola secret: ${re}`);
    }
  }
});

test("UI KTP memakai blur (bila UI sudah ada)", async () => {
  const uiFiles = [
    ...(await walk(path.join(REPO_ROOT, "src/app"))),
    ...(await walk(path.join(REPO_ROOT, "src/components"))),
    ...(await walk(path.join(REPO_ROOT, "src/lib/ui"))),
  ].filter((f) => /\.(tsx?|css)$/i.test(f));
  const ktpFiles = [];
  for (const file of uiFiles) {
    const text = await readTextSafe(file);
    if (text && /ktp/i.test(text)) ktpFiles.push({ file, text });
  }
  if (!ktpFiles.length) return; // belum ada UI KTP; dicek runtime/manual nanti
  const hasBlur = ktpFiles.some(({ text }) => /blur/i.test(text));
  assert.ok(hasBlur, "kode UI menyebut KTP tetapi tidak ada penanganan blur");
});
