import path from "node:path"
import vue from "@vitejs/plugin-vue"
import frappeui from "frappe-ui/vite"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [
    frappeui({
      frappeProxy: true,
      jinjaBootData: true,
      lucideIcons: true,
      buildConfig: {
        // ✅ change citizen_services to your actual app name if different
        indexHtmlPath: "../citizen_services/www/citizen_services_frontend.html",
        emptyOutDir: true,
        sourcemap: true,
      },
    }),
    vue(),
  ],
  build: {
    chunkSizeWarningLimit: 1500,
    outDir: "../citizen_services/public/citizen_services_frontend",
    emptyOutDir: true,
    target: "es2015",
    sourcemap: true,
    assetsDir: ".",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "tailwind.config.js": path.resolve(__dirname, "tailwind.config.js"),
    },
  },
  optimizeDeps: {
    include: [
      "feather-icons",
      "showdown",
      "highlight.js/lib/core",
      "interactjs", // ✅ ensures interactjs is properly pre-bundled
    ],
  },
  server: {
    allowedHosts: true,
    port: 8080, // optional: to match your dev server
  },
})



// import path from "node:path"
// import vue from "@vitejs/plugin-vue"
// import frappeui from "frappe-ui/vite"
// import { defineConfig } from "vite"

// // https://vitejs.dev/config/
// export default defineConfig({
// 	plugins: [
// 		frappeui({
// 			frappeProxy: true,
// 			jinjaBootData: true,
// 			lucideIcons: true,
// 			buildConfig: {
// 				indexHtmlPath: "../<app-name>/www/citizen_services_frontend.html",
// 				emptyOutDir: true,
// 				sourcemap: true,
// 			},
// 		}),
// 		vue(),
// 	],
// 	build: {
// 		chunkSizeWarningLimit: 1500,
// 		outDir: "../<app-name>/public/citizen_services_frontend",
// 		emptyOutDir: true,
// 		target: "es2015",
// 		sourcemap: true,
// 	},
// 	resolve: {
// 		alias: {
// 			"@": path.resolve(__dirname, "src"),
// 			"tailwind.config.js": path.resolve(__dirname, "tailwind.config.js"),
// 		},
// 	},
// 	optimizeDeps: {
// 		include: ["feather-icons", "showdown", "highlight.js/lib/core"],
// 	},
// 	server: {
// 		allowedHosts: true,
// 	},
// })
