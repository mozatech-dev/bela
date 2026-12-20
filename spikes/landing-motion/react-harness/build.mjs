import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const repo = path.resolve(import.meta.dirname, "../../..");
const outDir = path.join(import.meta.dirname, "../react-preview");
fs.mkdirSync(outDir, { recursive: true });

const cssModulesPlugin = {
  name: "css-modules",
  setup(build) {
    build.onLoad({ filter: /\.module\.css$/ }, async (args) => {
      const contents = await fs.promises.readFile(args.path, "utf8");
      return {
        contents,
        loader: "local-css",
        resolveDir: path.dirname(args.path),
      };
    });
  },
};

await esbuild.build({
  absWorkingDir: repo,
  entryPoints: [path.join(import.meta.dirname, "entry.tsx")],
  bundle: true,
  format: "iife",
  target: ["es2020"],
  jsx: "automatic",
  minify: true,
  sourcemap: false,
  outfile: path.join(outDir, "bundle.js"),
  plugins: [cssModulesPlugin],
  alias: { "@": path.join(repo, "src") },
  loader: { ".ttf": "file" },
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SITE_URL": '""', "process.env": '{"NODE_ENV":"production"}' },
  banner: { js: "/* eslint-disable */" },
  logLevel: "info",
});

const files = fs.readdirSync(outDir);
console.log("built", files.map((f) => `${f}: ${fs.statSync(path.join(outDir, f)).size}b`).join(", "));
