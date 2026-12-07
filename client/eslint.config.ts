import mainConfig from '@dataport/eslint-config-geodev'
import browserConfig from '@dataport/eslint-config-geodev/browser'
import tsConfig from '@dataport/eslint-config-geodev/typescript'
import tsVueConfig from '@dataport/eslint-config-geodev/typescript-vue'
import vueConfig from '@dataport/eslint-config-geodev/vue'
import pluginOxlint from 'eslint-plugin-oxlint'
import { defineConfig, globalIgnores } from 'eslint/config'

// Shared config of the course: @dataport/eslint-config-geodev.
// The Vue block comes last so that .vue files keep the Vue parser (TypeScript inside via tsParser).
export default defineConfig([
	globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**']),
	{
		files: ['**/*.{ts,mts,vue}'],
		extends: [mainConfig, browserConfig, tsConfig, tsVueConfig],
	},
	{
		files: ['**/*.vue'],
		extends: [vueConfig],
		rules: {
			// Same as the Dataport rule for scripts (@stylistic/indent: tab) and the course requirement
			// "consistent indentation with tabs"; the Vue default would be 2 spaces.
			// Rule names contain a slash and cannot be written in camelCase.
			// eslint-disable-next-line @typescript-eslint/naming-convention
			'vue/html-indent': ['warn', 'tab'],
		},
	},
	// Rules that oxlint already checks are switched off in ESLint.
	...pluginOxlint.buildFromOxlintConfigFile('.oxlintrc.json'),
])
