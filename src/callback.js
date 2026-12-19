// The Commodore Callback 8020 look: a small upright 640×480 screen and a keypad, no touch.
// Turned on inside the Sailfish app (and with ?callback=1 in a browser, for testing), it sets
// <html data-callback>, which the styles under "Callback" in styles.css use for a one-column,
// larger-text layout, and adds the soft-key bar: three labels along the bottom that say what
// the left soft key, the Select key and the right soft key do right now, like the phone's own apps.
//
//   left soft key   Menu: settings at home, text settings in a book
//   Select / 5      presses the highlighted control (the label names what it does)
//   right soft key  Back: closes the top layer, stops typing, or leaves the book
//
// The keys themselves are handled in dpad.js; this only shows them and makes the bar tappable.

import * as native from "./native.js";

const $ = (sel) => document.querySelector(sel);
const shown = (el) => !!el && !el.hidden && !el.classList.contains("hidden");
const TYPING = new Set(["text", "search", "url", "email", "password", "number", "tel", ""]);

let bar = null;
let on = false;

export const isOn = () => on;

export function init() {
  const forced = new URLSearchParams(location.search).get("callback");
  on = forced === "1" || (forced !== "0" && native.platform === "sailfish");
  if (!on) return;
  document.documentElement.setAttribute("data-callback", "");

  bar = document.createElement("nav");
  bar.id = "softkeys";
  bar.setAttribute("aria-label", "Soft keys");
  bar.innerHTML = `<button data-sk="menu" tabindex="-1"></button><button data-sk="ok" tabindex="-1"></button><button data-sk="back" tabindex="-1"></button>`;
  document.body.appendChild(bar);
  // Taps on the bar do what the keys do (handy with a mouse while testing, or a touch screen).
  bar.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus where it is
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sk]");
    if (b && window.harmonariumKey) window.harmonariumKey(b.dataset.sk);
  });

  const soon = () => setTimeout(update, 0);
  for (const ev of ["focusin", "focusout", "keydown", "keyup", "click"]) document.addEventListener(ev, soon, true);
  // Panels, drawers and the reader open and close by attributes and classes.
  new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ["class", "hidden"], subtree: true });
  update();
}

function label(el) {
  if (!el || el === document.body) return "Select";
  if (el.closest(".lib-card .lib-open")) return document.body.dataset.tab === "shelf" && $("#lib-section")?.value === "trash" ? "Options" : "Open";
  if (el.closest(".lib-more, .act, [aria-label^='More']")) return "Options";
  if (el.tagName === "SELECT") return "Choose";
  if (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && TYPING.has(el.type))) return "Type";
  if (el.tagName === "INPUT" && el.type === "checkbox") return el.checked ? "Turn off" : "Turn on";
  if (el.tagName === "INPUT" && el.type === "range") return "Adjust";
  if (el.getAttribute("role") === "tab") return "Show";
  if (el.closest(".bk")) return "Open";
  if (el.closest("#toc-list a, .mark-list, .find-results")) return "Go";
  return "Select";
}

function update() {
  if (!bar) return;
  const a = document.activeElement;
  const typing = !!a?.dataset?.typing;
  const reading = document.body.classList.contains("reading");
  let left = "Settings", mid = label(a), right = "Back";

  if (typing) {
    left = ""; mid = a.tagName === "TEXTAREA" ? "New line" : "Enter"; right = "Done";
  } else if (reading) {
    const overlay = ["#toc-drawer", "#aa-panel", "#find-panel", "#sync-banner"].some((s) => shown($(s))) || shown($("#panel"));
    const inBars = a && a !== document.body && ["#reader-bar", "#reader-foot", ".re-light"].some((s) => $(s)?.contains(a));
    const bars = !document.body.classList.contains("immersive");
    left = "Text";
    if (overlay) right = "Close";
    else if (inBars || bars) { right = "Hide"; if (!inBars) mid = "Hide bars"; }
    else { mid = "Menu"; right = "Close book"; }
  } else if (shown($("#panel")) || shown($("#device-books")) || shown($("#re-drawer"))) {
    right = "Close";
  } else if (!a || a === document.body) {
    mid = "Select";
  }

  const [l, m, r] = bar.children;
  if (l.textContent !== left) l.textContent = left;
  if (m.textContent !== mid) m.textContent = mid;
  if (r.textContent !== right) r.textContent = right;
}
