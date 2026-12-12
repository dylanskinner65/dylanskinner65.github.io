import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/inter/wght-italic.css";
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
