import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), tailwindcss()],
	build: {
		chunkSizeWarningLimit: 600,
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes("node_modules/@stellar/")) {
						return "stellar-sdk";
					}
					if (
						id.includes("node_modules/@blue-stellar/") ||
						id.includes("node_modules/@creit.tech/")
					) {
						return "blue-stellar";
					}
					if (
						id.includes("node_modules/react/") ||
						id.includes("node_modules/react-dom/") ||
						id.includes("node_modules/zustand/")
					) {
						return "react-vendor";
					}
					if (id.includes("node_modules/@tanstack/")) {
						return "tanstack-query";
					}
				},
			},
		},
	},
});
