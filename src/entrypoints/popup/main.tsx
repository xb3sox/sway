import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Popup } from "./popup";

import "@/assets/main.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
