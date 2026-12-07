/// <reference types="vite/client" />

// vue-tsc reads the real types of .vue files. typescript-eslint uses plain TypeScript, which cannot
// read .vue files; without this declaration every imported component would count as an unsafe `any`.
declare module '*.vue' {
	import type { DefineComponent } from 'vue'

	const component: DefineComponent
	export default component
}
