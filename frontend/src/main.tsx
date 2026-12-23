import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@blue-stellar/ui/styles.css";
import "./index.css";
import App from "./App.tsx";
import { BlueStellarProvider } from "./providers/BlueStellarProvider";

createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<BlueStellarProvider>
			<App />
		</BlueStellarProvider>
	</StrictMode>
);
