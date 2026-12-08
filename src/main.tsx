import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { applyBezoClassicTheme } from "./lib/theme";
import "./index.css";

applyBezoClassicTheme();
createRoot(document.getElementById("root")!).render(<App />);
