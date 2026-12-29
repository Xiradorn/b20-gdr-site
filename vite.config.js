/** @type {import('vite').UserConfig} */

export default {
  base: './',
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: {
    rolldownOptions: {
      input: ['index.html', 'privacy.html', 'b20-player.html'],
      output: {
        codeSplitting: {
          // Reuse cached Three.js even when the D20 artwork or behaviour changes.
          groups: [
            { name: 'three-core', test: /three\.core\.js$/ },
            { name: 'three-webgl', test: /three\.module\.js$/, includeDependenciesRecursively: false },
          ],
        },
      },
    },
  },
}
