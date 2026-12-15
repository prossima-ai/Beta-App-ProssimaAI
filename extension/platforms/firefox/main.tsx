// Tailwind base globals (preflight/theme/tokens/scrollbar; emits no utilities).
import "../../ui/css/global.css";
// Single unified Tailwind build: scans extension + front + sparkle/src in one
// pass. Replaces the old precompiled `@uday-tt/sparkle/dist/sparkle.css` concat.
import "../../ui/css/components.css";
// Local custom styles (plain CSS; emits no utilities).
import "../../ui/css/custom.css";
import React from "react";
import ReactDOM from "react-dom/client";
import { FirefoxApp } from "./FirefoxApp";

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <FirefoxApp />
    </React.StrictMode>
  );
}
