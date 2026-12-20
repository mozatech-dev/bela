import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const repo = path.resolve(import.meta.dirname, "../../..");
const outDir = path.join(import.meta.dirname, "../react-preview");
fs.mkdirSync(outDir, { recursive: true });

const cssModulesPlugin = {
  name: "css-modules",
  setup(build) {
    build.onLoad({ filter: /\.module\.css$/ }, async (args) => ({
      contents: await fs.promises.readFile(args.path, "utf8"),
      loader: "local-css",
      resolveDir: path.dirname(args.path),
    }));
  },
};

const outfile = path.join(outDir, "ssr-bundle.js");
await esbuild.build({
  absWorkingDir: repo,
  entryPoints: [path.join(import.meta.dirname, "ssr.tsx")],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: ["node20"],
  jsx: "automatic",
  outdir: outDir,
  entryNames: "ssr-bundle",
  plugins: [cssModulesPlugin],
  alias: { "@": path.join(repo, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  banner: { js: "/* eslint-disable */" },
  logLevel: "warning",
});

const require = createRequire(import.meta.url);
delete require.cache[require.resolve(outfile)];
const { render } = require(outfile);
const markup = render();

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GateDemo SSR (tanpa JS)</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="ssr-bundle.css">
  <style>
    :root {
      --bg: #f7f6f3; --surface: #ffffff; --ink: #1a1d21; --ink-2: #3f4650;
      --muted: #55606c; --placeholder: #5b6470; --line: #e3e0da; --line-strong: #8a867c;
      --disabled-bg: #eceae4; --primary: #0b5563; --primary-hover: #094450; --primary-tint: #e3f2ef;
      --danger: #b42318; --danger-tint: #fdecea; --success: #1b6b3a; --success-tint: #e7f4ec;
      --warning: #7a5000; --warning-tint: #fdf3dc; --info: #1d4f91; --info-tint: #e8f0fb;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;
      --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
    }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: var(--font-sans); }
    .lp { max-width: 560px; margin: 0 auto; padding: 32px 16px; }
  </style>
</head>
<body><div class="lp">${markup}</div></body>
</html>`;
fs.writeFileSync(path.join(outDir, "ssr.html"), html);
fs.rmSync(outfile, { force: true });
console.log("SSR html written:", html.length, "bytes; has disabled fieldset:", markup.includes("<fieldset") && markup.includes("disabled"));
