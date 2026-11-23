/**
 * A soft glow around the Tinder tab's edges while SWAY acts on its own, so
 * the user always knows it is running. Pure decoration: it never takes a
 * click, lives in its own shadow root (Tinder's CSS can't touch it), and
 * holds still for users who prefer reduced motion.
 */

const ID = "sway-live-glow";

const CSS = `
:host { all: initial; }
.edge {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  pointer-events: none;
  border-radius: 0;
  box-shadow:
    inset 0 0 0 2px rgb(240 76 20 / 0.55),
    inset 0 0 28px 4px rgb(240 76 20 / 0.28);
  opacity: 0;
  transition: opacity 400ms ease;
  animation: breathe 3.2s ease-in-out infinite;
}
.edge.on { opacity: 1; }
@keyframes breathe {
  0%, 100% {
    box-shadow:
      inset 0 0 0 2px rgb(240 76 20 / 0.4),
      inset 0 0 18px 2px rgb(240 76 20 / 0.18);
  }
  50% {
    box-shadow:
      inset 0 0 0 2px rgb(240 76 20 / 0.7),
      inset 0 0 36px 6px rgb(240 76 20 / 0.32);
  }
}
@media (prefers-reduced-motion: reduce) {
  /* Still and quiet: a thin outline, no breathing, no fade. */
  .edge {
    animation: none;
    transition: none;
    box-shadow: inset 0 0 0 2px rgb(240 76 20 / 0.5);
  }
}
`;

const edgeOf = (doc: Document): HTMLElement | null =>
  doc.getElementById(ID)?.shadowRoot?.querySelector<HTMLElement>(".edge") ??
  null;

/** Shows or hides the glow; creates it the first time it is needed. */
export const setGlow = (on: boolean, doc: Document = document) => {
  let edge = edgeOf(doc);
  if (!edge) {
    if (!on) return;
    const host = doc.createElement("div");
    host.id = ID;
    host.setAttribute("aria-hidden", "true");
    const root = host.attachShadow({ mode: "open" });
    const style = doc.createElement("style");
    style.textContent = CSS;
    edge = doc.createElement("div");
    edge.className = "edge";
    root.append(style, edge);
    doc.documentElement.append(host);
    // Next frame, so the fade-in runs.
    const target = edge;
    requestAnimationFrame(() => target.classList.add("on"));
    return;
  }
  edge.classList.toggle("on", on);
};

/** Removes the glow entirely (extension reloaded or removed). */
export const removeGlow = (doc: Document = document) =>
  doc.getElementById(ID)?.remove();
