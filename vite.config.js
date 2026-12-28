/** @type {import('vite').UserConfig} */

export default {
  base: './',
  build: {
    rolldownOptions: {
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
