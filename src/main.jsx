import React from "react";
import { createRoot } from "react-dom/client";
import SnapTracker from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <SnapTracker />
  </React.StrictMode>
);
