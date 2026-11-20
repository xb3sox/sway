import { defineBackground } from "wxt/utils/define-background";

export default defineBackground(() => {
  // Toolbar click opens the side panel — the whole product surface.
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("[sway] panel behavior", error));
});
