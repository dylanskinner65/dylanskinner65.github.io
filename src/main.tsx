import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import "katex/dist/katex.min.css";
import { App } from "@/app/app";

const container = document.getElementById("root");
if (container) {
	createRoot(container).render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}
