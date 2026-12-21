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

test("L06-03: halaman /ruang-insiden punya <noscript> yang menjelaskan dan menyembunyikan loader", () => {
  const page = readSrc("../../app/ruang-insiden/page.tsx");
  assert.match(page, /<noscript>/);
  assert.match(page, /JavaScript diperlukan untuk membuka ruang insiden/);
  assert.match(page, /tidak dapat dimuat/);
  assert.match(page, /aria-busy="true"\]\{display:none\}/);
  assert.match(page, /href="\/"/);
  assert.doesNotMatch(page, /href="\/landing"/);
  const landing = readSrc("../../app/page.tsx");
  assert.doesNotMatch(landing, /<noscript>.*ruang insiden membutuhkan/s);
});

test("L07-01: robots & sitemap tersedia dan tidak mengindeks insiden/API", () => {
  const robots = readSrc("../../app/robots.ts");
  assert.match(robots, /allow:\s*\["\/"/);
  assert.match(robots, /disallow:\s*\["\/ruang-insiden",\s*"\/api\/",\s*"\/\*.*id="/);
  assert.doesNotMatch(robots, /"\/landing"/);
  const sitemap = readSrc("../../app/sitemap.ts");
  assert.match(sitemap, /`\$\{SITE_URL\}\/`/);
  assert.doesNotMatch(sitemap, /SITE_URL\}\/landing/);
  assert.doesNotMatch(sitemap, /\/api\//);
});

test("L07-02: root layout memakai ikon brand yang sudah ada", () => {
  const layout = readSrc("../../app/layout.tsx");
  assert.match(layout, /bela-favicon\.svg/);
  assert.match(layout, /bela-favicon-32\.png/);
  assert.match(layout, /bela-favicon-512\.png/);
});

test("R01: redirect permanen /landing -> / dan /demo -> /ruang-insiden", () => {
  const config = readSrc("../../../next.config.ts");
  assert.match(
    config,
    /source:\s*"\/landing",\s*destination:\s*"\/",\s*permanent:\s*true/,
  );
  assert.match(
    config,
    /source:\s*"\/demo",\s*destination:\s*"\/ruang-insiden",\s*permanent:\s*true/,
  );
  // Redirect exact-path: tidak boleh memakai prefix wildcard yang menelan aset /landing/...
  assert.doesNotMatch(config, /source:\s*"\/landing(?::path\*|\/\*|\/\(\.\*\))"/);
});

test("R02: landing di root memakai metadata canonical/OG root dan ruang insiden punya judul sendiri", () => {
  const landing = readSrc("../../app/page.tsx");
  assert.match(landing, /canonical:\s*"\/"/);
  assert.match(landing, /url:\s*"\/"/);
  assert.match(landing, /@id":\s*`\$\{SITE_URL\}\/#webpage`/);
  assert.match(landing, /url:\s*`\$\{SITE_URL\}\/`/);
  assert.doesNotMatch(landing, /canonical:\s*"\/landing"/);
  assert.doesNotMatch(landing, /url:\s*"\/landing"/);
  const room = readSrc("../../app/ruang-insiden/layout.tsx");
  assert.match(room, /title = "Ruang Insiden — BELA"/);
  assert.match(room, /canonical:\s*"\/ruang-insiden"/);
});

test("R03: CTA landing mengarah ke /ruang-insiden dan label hero sesuai", () => {
  const content = readSrc("../../lib/landing/content.ts");
  assert.match(content, /export const DEMO_URL = "\/ruang-insiden";/);
  const hero = readSrc("../../components/landing/Hero.tsx");
  assert.match(hero, /Mulai buat laporan/);
  assert.match(hero, /Tonton video/);
  assert.match(hero, /href=\{DEMO_URL\}/);
  const header = readSrc("../../components/landing/SiteHeader.tsx");
  assert.match(header, /href=\{DEMO_URL\}/);
  const gate = readSrc("../../components/landing/motion/GateDemo.tsx");
  assert.match(gate, /demoHref = DEMO_URL/);
  const roomHeader = readSrc("../../components/RoomHeader.tsx");
  assert.match(roomHeader, /<Link className="wordmark" href="\/"/);
  const room = readSrc("../../app/ui/IncidentRoom.tsx");
  assert.match(room, /const ROOM_PATH = "\/ruang-insiden";/);
  assert.match(room, /replaceState\(null, "", `\$\{ROOM_PATH\}\?id=/);
  assert.doesNotMatch(room, /replaceState\(null, "", "\/"/);
  assert.doesNotMatch(room, /replaceState\(null, "", `\/\?id=/);
});
