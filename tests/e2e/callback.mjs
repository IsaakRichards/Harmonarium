// Screenshots of the Sailfish build as the Commodore Callback 8020 shows it: a 640×480 screen
// held upright, driven only by the keypad. Builds nothing; run `npm run build:sailfish` first.
//   CHROME=/usr/bin/google-chrome node tests/e2e/callback.mjs
// Saves PNGs to test-results/callback-*.png and fails if a check fails.

import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

const WWW = path.resolve("sailfish/www");
const OUT = path.resolve("test-results");
await mkdir(OUT, { recursive: true });

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/") p = "/index.html";
  try {
    const data = await readFile(path.join(WWW, path.normalize(p)));
    res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(4174, "127.0.0.1", r));

async function makeEpub(title, author) {
  const zip = new JSZip();
  zip.file("mimetype", "application/epub+zip", { compression: "STORE" });
  zip.file("META-INF/container.xml", `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  const words = "the night came down over the dunes like a slow tide far out past the shield wall sand sang to itself in a low voice".split(" ");
  const para = (i) => Array.from({ length: 60 }, (_, k) => words[(i * 7 + k) % words.length]).join(" ");
  const chapters = [1, 2, 3, 4];
  for (const n of chapters) {
    const body = Array.from({ length: 20 }, (_, i) => `<p>${para(n * 31 + i)}.</p>`).join("\n");
    zip.file(`OEBPS/ch${n}.xhtml`, `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter ${n}</title></head><body><h1>Chapter ${n}</h1>${body}</body></html>`);
  }
  zip.file("OEBPS/nav.xhtml", `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>${chapters.map((n) => `<li><a href="ch${n}.xhtml">Chapter ${n}</a></li>`).join("")}</ol></nav></body></html>`);
  zip.file("OEBPS/content.opf", `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">${title}</dc:identifier><dc:title>${title}</dc:title><dc:creator>${author}</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((n) => `<item id="c${n}" href="ch${n}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine>${chapters.map((n) => `<itemref idref="c${n}"/>`).join("")}</spine></package>`);
  return zip.generateAsync({ type: "nodebuffer", mimeType: "application/epub+zip" });
}

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
// 480×640 pixels upright; Sailfish's Gecko on this screen lays pages out at about 1.5×.
const context = await browser.newContext({ viewport: { width: 320, height: 427 }, deviceScaleFactor: 1.5 });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());

const shot = (name) => page.screenshot({ path: path.join(OUT, `callback-${name}.png`) });
const key = async (k, wait = 250) => { await page.keyboard.press(k); await page.waitForTimeout(wait); };
/** The phone's own keys (Back, Select, soft keys) arrive through the Sailfish shell like this. */
const phoneKey = async (name, wait = 300) => { await page.evaluate((n) => window.harmonariumKey(n), name); await page.waitForTimeout(wait); };
const focused = () => page.evaluate(() => {
  const a = document.activeElement;
  return a && a !== document.body ? (a.getAttribute("aria-label") || a.textContent || a.id || a.tagName).trim().slice(0, 40) : "(page)";
});
const softkeys = () => page.evaluate(() => [...document.querySelectorAll("#softkeys > *")].map((n) => n.textContent.trim()).join(" | "));

await page.goto("http://127.0.0.1:4174/?native=sailfish");
await page.waitForTimeout(800);
check("The Callback look turns on in the Sailfish app", await page.evaluate(() => document.documentElement.hasAttribute("data-callback")));
check("Keypad mode is on", await page.evaluate(() => document.body.classList.contains("keypad")));

const books = [["The Test of Pages", "Harmonarium"], ["A Long Voyage Home Across the Sea", "Eleanor Vance"], ["Dune Songs", "Frank Hollis"]];
for (const [t, a] of books) {
  await page.setInputFiles("#file-input", { name: `${t}.epub`, mimeType: "application/epub+zip", buffer: await makeEpub(t, a) });
  await page.waitForTimeout(600);
}
await page.waitForSelector(".lib-card");
await page.waitForTimeout(500);
await shot("1-shelf");
check("Soft-key bar shows on the shelf", (await softkeys()).length > 0, await softkeys());

const cards = await page.evaluate(() => [...document.querySelectorAll(".lib-card")].map((c) => Math.round(c.getBoundingClientRect().width)));
check("Shelf is one column of full-width rows", cards.length === 3 && cards.every((w) => w > 280), cards.join(","));

// Move down to the books with the d-pad.
for (let i = 0; i < 8; i++) { await key("ArrowDown", 120); if ((await page.evaluate(() => !!document.activeElement.closest(".lib-card")))) break; }
check("The d-pad reaches a book", await page.evaluate(() => !!document.activeElement.closest(".lib-card")), await focused());
await shot("2-shelf-focus");
check("Soft keys say what OK does on a book", (await softkeys()).includes("Open"), await softkeys());

// Lists tab with 3.
await key("3", 400);
await shot("3-lists");

// Settings with the left soft key.
await key("1", 300);
await phoneKey("softleft", 500);
await shot("4-settings");
await phoneKey("back", 400);

// Open a book.
for (let i = 0; i < 8; i++) { await key("ArrowDown", 120); if ((await page.evaluate(() => !!document.activeElement.closest(".lib-card")))) break; }
const before = await focused();
console.log("focus before opening:", JSON.stringify(before), await page.evaluate(() => document.activeElement.className));
await phoneKey("ok", 1500);
await page.waitForSelector("#viewer iframe", { timeout: 15000 }).catch(async (e) => { await shot("fail"); console.log("reading:", await page.evaluate(() => document.body.className), errors); throw e; });
await page.waitForTimeout(1200);
await shot("5-reader");
check("A book opens with the Select key", await page.evaluate(() => document.body.classList.contains("reading")), before);
check("Soft keys show reader actions", (await softkeys()).length > 0, await softkeys());

const where = () => page.textContent("#re-where");
const w0 = await where();
await key("9", 900);
const w1 = await where();
check("9 jumps to the next chapter", w1 !== w0, `${w0} → ${w1}`);
await key("7", 900);
check("7 jumps back a chapter", (await where()) === w0, await where());

await phoneKey("ok", 400);
await shot("6-reader-bars");
check("Soft keys offer to hide the bars", (await softkeys()).endsWith("Hide"), await softkeys());
await phoneKey("back", 300);
check("Back hides the bars and stays in the book", await page.evaluate(() => document.body.classList.contains("reading") && document.body.classList.contains("immersive")));
await key("3", 400);
await shot("7-reader-text");
check("3 opens text settings", await page.evaluate(() => !document.getElementById("aa-panel").classList.contains("hidden")), await softkeys());
await phoneKey("back", 300);

// Text settings leave the bars up: one Back hides them, the next leaves the book.
await phoneKey("back", 400);
await phoneKey("back", 800);
check("Back leaves the book", await page.evaluate(() => !document.body.classList.contains("reading")));

check("No page errors", errors.length === 0, errors.slice(0, 3).join(" / "));
await browser.close();
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
