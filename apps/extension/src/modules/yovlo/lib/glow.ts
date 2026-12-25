/**
 * A shining glow around the Tinder tab's edges while YOVLO acts on its own, so
 * the user always knows it is running. Pure decoration: it never takes a
 * click, lives in its own shadow root (Tinder's CSS can't touch it), and
 * only breathes (no travelling light) for users who prefer reduced motion.
 * Ink and warm white (docs/BRAND.md) side by side, so it shows on Tinder's
 * light and dark pages. Written out: our color tokens do not exist there.
 */

const ID = "yovlo-live-glow";

const CSS = `
:host { all: initial; }
.edge {
  position: fixed;
  inset: 0;
  z-index: 2147483646;
  pointer-events: none;
  opacity: 0;
  /* Blooms in gently, settles out fast. */
  transition: opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1);
}
.edge.on { opacity: 1; }
/* A soft glow from the edges inward that breathes (opacity only: cheap). */
.base {
  position: absolute;
  inset: 0;
  box-shadow:
    inset 0 0 0 1px rgb(255 250 245 / 0.6),
    inset 0 0 28px 3px rgb(255 250 245 / 0.28),
    inset 0 0 40px 6px rgb(25 24 27 / 0.32),
    inset 0 0 120px 20px rgb(25 24 27 / 0.14);
  animation: breathe 5.6s ease-in-out infinite alternate;
}
/* Two lights that travel the edge: a sharp line and a softer halo. They
   drift at slightly different, easing speeds, so the light never repeats
   mechanically. */
.blur {
  position: absolute;
  inset: 0;
  filter: blur(12px);
  animation: breathe 4.3s ease-in-out infinite alternate-reverse;
}
.line, .halo {
  position: absolute;
  inset: 0;
  overflow: hidden;
  -webkit-mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
}
.line { padding: 2px; animation: shimmer 3.7s ease-in-out infinite alternate; }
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
    rgb(25 24 27 / 0.2) 40deg,
    rgb(25 24 27) 80deg,
    rgb(255 250 245) 90deg,
    rgb(25 24 27) 100deg,
    rgb(25 24 27 / 0.2) 140deg,
    transparent 180deg,
    rgb(25 24 27 / 0.2) 220deg,
    rgb(25 24 27) 260deg,
    rgb(255 250 245) 270deg,
    rgb(25 24 27) 280deg,
    rgb(25 24 27 / 0.2) 320deg,
    transparent 360deg
  );
  animation: drift 11s infinite;
}
.halo .spin { animation-duration: 13.5s; }
/* Each stretch eases in and out: the light glides, lingers, glides on. */
@keyframes drift {
  0% { rotate: 0turn; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
  30% { rotate: 0.2turn; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
  55% { rotate: 0.5turn; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
  80% { rotate: 0.72turn; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
  100% { rotate: 1turn; }
}
@keyframes breathe {
  from { opacity: 0.6; }
  to { opacity: 1; }
}
@keyframes shimmer {
  from { opacity: 0.75; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  /* Nothing travels: the light stays put and only breathes, softly. */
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
    const base = doc.createElement("div");
    base.className = "base";
    edge.append(base);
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
