import { createRoot } from "react-dom/client";
import App from "./App";
import { tabIcon } from "./app/ui/Logo";

tabIcon();
createRoot(document.getElementById("root")!).render(<App />);
