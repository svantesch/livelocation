import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
	plugins: [
		vue(),
		vueDevTools(),
	],
	resolve: {
		alias: [
			{ find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
			{ find: '@shared', replacement: fileURLToPath(new URL('../shared', import.meta.url)) },
		],
	},
	server: {
		proxy: {
			// The key is the URL path that is forwarded; it cannot be written in camelCase.
			// eslint-disable-next-line @typescript-eslint/naming-convention
			'/api': 'http://localhost:3000',
		},
	},
})
