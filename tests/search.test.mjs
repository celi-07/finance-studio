import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { SITE_URL } from "../app/lib/site.ts";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("the sitemap lists existing pages on the canonical domain", () => {
  const urls = [...read("public/sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(
    match => new URL(match[1]),
  );

  assert.equal(urls.length, 3);
  for (const url of urls) {
    assert.equal(url.origin, SITE_URL);
    const page = "app" + (url.pathname === "/" ? "" : url.pathname) + "/page.tsx";
    assert.ok(existsSync(new URL("../" + page, import.meta.url)), page);
    assert.ok(read(page).includes(`canonical: "${url.pathname}"`), page + " canonical");
  }
});

test("robots.txt allows pages and points to the sitemap", () => {
  const robots = read("public/robots.txt");
  assert.match(robots, /^Allow: \/$/m);
  assert.doesNotMatch(robots, /^Disallow: \/$/m);
  assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
});
