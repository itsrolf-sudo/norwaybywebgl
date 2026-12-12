require('esbuild')
  .build({
    entryPoints: ['dump.js'],
    platform: 'node',
    bundle: true,
    outfile: 'export.cjs',
    plugins: [
      {
        name: 'stub',
        setup(b) {
          b.onResolve({ filter: /^\.\/main\.js$/ }, () => ({ path: require('path').resolve('dummy.js') }))
        },
      },
    ],
  })
  .then(() => require('./export.cjs'))
