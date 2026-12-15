// Tailwind base globals (preflight/theme/tokens/scrollbar; emits no utilities).
import "../../ui/css/global.css";
// Single unified Tailwind build: scans extension + front + sparkle/src in one
// pass. Replaces the old precompiled `@uday-tt/sparkle/dist/sparkle.css` concat.
import "../../ui/css/components.css";
// Local custom styles (plain CSS; emits no utilities).
import "../../ui/css/custom.css";

import logger from "@app/logger/logger";
import { FrontApp } from "@extension/platforms/front/FrontApp";
import React from "react";
import ReactDOM from "react-dom/client";

// Render the app.
const rootElement = document.getElementById("root");
if (rootElement) {
  try {
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <FrontApp />
      </React.StrictMode>
    );
  } catch (error) {
    logger.error({ err: error }, "Error rendering Uday app.");
  }
} else {
  logger.error("Root element not found.");
}
