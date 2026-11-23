/**
 * A shining glow around the Tinder tab's edges while SWAY acts on its own, so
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
  opacity: 0;
  transition: opacity 500ms ease;
  /* A soft, always-on glow from the edges inward. */
  box-shadow:
    inset 0 0 0 1px rgb(255 120 60 / 0.5),
    inset 0 0 40px 6px rgb(240 76 20 / 0.28),
    inset 0 0 120px 20px rgb(240 76 20 / 0.12);
}
.edge.on { opacity: 1; }
/* Two lights that travel around the edge: a sharp line and its halo. */
.blur {
  position: absolute;
  inset: 0;
  filter: blur(12px);
  opacity: 0.95;
}
.line, .halo {
  position: absolute;
  inset: 0;
  overflow: hidden;
  -webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.line { padding: 2px; }
.halo { padding: 16px; }
.spin {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 250vmax;
  height: 250vmax;
  translate: -50% -50%;
  background: conic-gradient(
    from 0deg,
    transparent 0deg,
    rgb(240 76 20 / 0.15) 40deg,
    rgb(255 150 90) 80deg,
    rgb(255 236 220) 90deg,
    rgb(255 150 90) 100deg,
    rgb(240 76 20 / 0.15) 140deg,
    transparent 180deg,
    rgb(240 76 20 / 0.15) 220deg,
    rgb(255 150 90) 260deg,
    rgb(255 236 220) 270deg,
    rgb(255 150 90) 280deg,
    rgb(240 76 20 / 0.15) 320deg,
    transparent 360deg
  );
  animation: spin 7s linear infinite;
}
@keyframes spin { to { rotate: 1turn; } }
@media (prefers-reduced-motion: reduce) {
  /* Still and quiet: the edge stays lit, nothing moves. */
  .edge { transition: none; }
  .spin { animation: none; }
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
    for (const name of ["halo", "line"]) {
      const layer = doc.createElement("div");
      layer.className = name;
      const spin = doc.createElement("div");
      spin.className = "spin";
      layer.append(spin);
      // Blur after the mask, so the halo fades softly inward.
      if (name === "halo") {
        const blur = doc.createElement("div");
        blur.className = "blur";
        blur.append(layer);
        edge.append(blur);
      } else edge.append(layer);
    }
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
