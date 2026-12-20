// Native <select> popups don't open in the Commodore Callback's Gecko WebView (QmlMozView),
// so on Sailfish every <select> is routed through sheet.menu() — the same keypad-friendly
// chooser the rest of the app uses — in place of the browser's own dropdown. On every other
// platform the native control works, so the shim stays out of the way.
import * as sheet from "./sheet.js";
import { platform } from "./native.js";

function labelFor(sel) {
  const aria = sel.getAttribute("aria-label");
  if (aria) return aria;
  if (sel.id) {
    const l = document.querySelector(`label[for="${sel.id}"]`);
    if (l) return l.textContent.trim();
  }
  const field = sel.closest(".field, label");
  const l = field && field.querySelector("label");
  return l ? l.textContent.trim() : "Choose";
}

async function openFor(sel) {
  if (sheet.isOpen() || sel.disabled) return;
  const items = [...sel.options].map((o) => ({
    label: o.textContent.trim(),
    value: o.value,
    checked: o.value === sel.value,
  }));
  const v = await sheet.menu({ title: labelFor(sel), items });
  if (v !== null && v !== sel.value) {
    sel.value = v;
    // Fire the same events a real selection would, so existing handlers run unchanged.
    sel.dispatchEvent(new Event("input", { bubbles: true }));
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

export function init() {
  if (platform !== "sailfish") return; // native selects are fine everywhere else
  // Block the native popup that never appears…
  document.addEventListener("mousedown", (e) => {
    if (e.target.closest("select")) e.preventDefault();
  }, true);
  // …and open our own chooser on activation — a tap, or the d-pad OK (which fires a click).
  document.addEventListener("click", (e) => {
    const sel = e.target.closest("select");
    if (!sel) return;
    e.preventDefault();
    e.stopPropagation();
    openFor(sel);
  }, true);
  // Keyboard activation on a focused select (Enter/Space); arrow keys are left for moving focus.
  document.addEventListener("keydown", (e) => {
    const sel = e.target.closest("select");
    if (sel && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      openFor(sel);
    }
  }, true);
}
