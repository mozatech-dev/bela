import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import StartPanel from "../../components/StartPanel";

test("LEAD-03: StartPanel punya field pelapor opsional dengan label & autocomplete", () => {
  const html = renderToStaticMarkup(
    createElement(StartPanel, {
      consent: true,
      onConsentChange: () => {},
      onStart: () => {},
      creating: false,
      error: null,
    }),
  );
  assert.match(html, /Data pelapor \(opsional\)/);
  assert.match(html, /<label[^>]*for="pelapor-name"[^>]*>Nama pelapor<\/label>/);
  assert.match(html, /<label[^>]*for="pelapor-phone"[^>]*>Nomor telepon<\/label>/);
  assert.match(html, /<label[^>]*for="pelapor-email"[^>]*>Email<\/label>/);
  assert.match(html, /id="pelapor-name"[^>]*autocomplete="name"|autocomplete="name"[^>]*id="pelapor-name"/i);
  assert.match(html, /id="pelapor-phone"[^>]*autocomplete="tel"|autocomplete="tel"[^>]*id="pelapor-phone"/i);
  assert.match(html, /id="pelapor-email"[^>]*autocomplete="email"|autocomplete="email"[^>]*id="pelapor-email"/i);
  assert.doesNotMatch(html, /id="pelapor-(name|phone|email)"[^>]*required/);
  assert.match(html, /<button[^>]*type="button"[^>]*>Mulai unggah<\/button>/);
});
