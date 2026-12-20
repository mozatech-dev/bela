import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function readSrc(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

test("L06-02: footer punya ruang bawah saat action bar sticky mobile tampil", () => {
  const css = readSrc("../../app/globals.css");
  const room = readSrc("../../app/ui/IncidentRoom.tsx");
  assert.match(css, /\.site-footer\.has-actionbar\s*\{[\s\S]*padding-bottom:\s*calc\(196px \+ env\(safe-area-inset-bottom\)\)/);
  assert.match(css, /\.app-shell:has\(\.action-bar\)\s+\.site-footer/);
  assert.match(room, /site-footer\$\{tampilReview \? " has-actionbar" : ""\}/);
});

test("L06-03: halaman root punya <noscript> yang menjelaskan dan menyembunyikan loader", () => {
  const page = readSrc("../../app/page.tsx");
  assert.match(page, /<noscript>/);
  assert.match(page, /JavaScript diperlukan untuk membuka ruang insiden/);
  assert.match(page, /tidak dapat dimuat/);
  assert.match(page, /aria-busy="true"\]\{display:none\}/);
  assert.match(page, /href="\/landing"/);
  const landing = readSrc("../../app/landing/layout.tsx");
  assert.doesNotMatch(landing, /<noscript>.*ruang insiden membutuhkan/s);
});

test("L07-01: robots & sitemap tersedia dan tidak mengindeks insiden/API", () => {
  const robots = readSrc("../../app/robots.ts");
  assert.match(robots, /allow:\s*\["\/landing"/);
  assert.match(robots, /disallow:\s*\["\/",\s*"\/api\/",\s*"\/\*.*id="/);
  const sitemap = readSrc("../../app/sitemap.ts");
  assert.match(sitemap, /\/landing/);
  assert.doesNotMatch(sitemap, /\/api\//);
});

test("L07-02: root layout memakai ikon brand yang sudah ada", () => {
  const layout = readSrc("../../app/layout.tsx");
  assert.match(layout, /bela-favicon\.svg/);
  assert.match(layout, /bela-favicon-32\.png/);
  assert.match(layout, /bela-favicon-512\.png/);
});
