import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);

// PWA (Phase 5, item 26): installable + offline. Production only, so
// dev never serves a stale shell. The worker itself skipWaiting +
// clients.claim, and HTML is network-first, so a new deploy takes over
// on the next navigation instead of sticking on an old version.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => { /* offline is a bonus, never a blocker */ });
  });
}
