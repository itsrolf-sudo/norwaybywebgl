require('esbuild')
  .build({
    entryPoints: ['dump.js'],
    platform: 'node',
    define: {DEBUG:"false"},
    banner:{js:"const document={addEventListener(){}};"},
    bundle: true,
    outfile: 'export.cjs',
    plugins: [
      {
        name: 'stub',
        setup(b) {
          b.onResolve({filter:/^\.\/checklist\.js$/},()=>({path:require("path").resolve("dummy.js")}))
          b.onResolve({ filter: /^\.\/main\.js$/ }, () => ({ path: require('path').resolve('dummy.js') }))
        },
      },
    ],
  })
  .then(() => require('./export.cjs'))
