const fs = require('fs'),
  esbuild = require('esbuild')
const pack = process.argv.includes('release')
const code = esbuild.buildSync({
  entryPoints: ['main.js'],
  bundle: true,
  write: false,
  minify: pack,
  legalComments: 'inline',
  define: { DEBUG: String(!pack) },
}).outputFiles[0].text
let files = {}
for (const n of [
  'family0.glb','family1.glb','family2.glb','family0.lod','family1.lod','family2.lod','basis_transcoder.js','basis_transcoder.wasm',
  'santa.glb','santa.lod','santa-voice-1.mp3','santa-voice-2.mp3',
  'deer.glb','deer.lod',
  'companion.glb.gz',
  'vinyl.gz', 'vinyl.jpg', 'vinyl-detail.jpg',
  'desktop.jpg',
  'book-cover.jpg',
  'hiro-book-cover.jpg',
  'brunost.jpg',
  'catphoto.png',
  'living-ski.png',
  'ski-print.jpg',
  'cat-print.jpg', 'village.jpg', 'norway.jpg',
  'painting-1.png',
  'guest-0.mp3','guest-1.mp3','guest-2.mp3','guest-3.mp3','guest-4.mp3','guest-5.mp3','guest-6.mp3','guest-7.mp3','guest-8.mp3','guest-9.mp3','guest-10.mp3','guest-11.mp3',
  'morning-mist.mp3',
  'music-for-speaker.mp3',
  'loft-tv.mp4',
  'joinery.jpg',
  'schist.jpg',
  'hide.jpg',
  'twill.jpg',
  'check.jpg',
  'room.jpg',
  'bedroom-skier.jpg',
  'publishing.jpg',
  'lamps.gz',
  'circuits.gz',
  'fjell.jpg',
  'map.gz',
  'surf.jpg',
  'powder.jpg',
  'spruce-tips.webp',
  'grocery.webp',
  'dinner.gz','dinner.ktx2',
  'frost.gz','frost.webp','frost-n.webp',
  'riskrem.webp',
  'wine.webp',
  'stock.webp',
  'away.webp',
  'n3.raw.gz',
])
  files[n] =
    pack || process.argv.includes('test')
      ? 'data:' +
        (n.endsWith('webp') ? 'image/webp' : n.endsWith('mp4') ? 'video/mp4' : n.endsWith('png')
          ? 'image/png'
          : n.endsWith('mp3')
            ? 'audio/mpeg'
            : n.endsWith('jpg')
              ? 'image/jpeg'
              : 'application/octet-stream') +
        ';base64,' +
        fs.readFileSync(n).toString('base64')
      : n
// Hosted pages fetch these independently. Offline releases embed the same WebPs.
const inlineFrames = pack && !process.argv.includes('hosted')
const frames = Array.from({length:5}, (_,i) => {
  const name = 'preloader-' + (i+1) + '.webp'
  return inlineFrames ? 'data:image/webp;base64,' + fs.readFileSync(name).toString('base64') : name
})
const html = fs
  .readFileSync('layout.html', 'utf8')
  .replace('CHECKLIST_ART','data:image/webp;base64,'+fs.readFileSync('to-do-checklist.webp').toString('base64'))
  .replace('READY_ART','data:image/webp;base64,'+fs.readFileSync('ready-title.webp').toString('base64'))
  .replace('PRELOADER_BG', 'data:image/jpeg;base64,' + fs.readFileSync('preloader-bg.jpg').toString('base64'))
  .replace('<!--thumbnail-preloads-->',inlineFrames ? '' : frames.map(src =>
    `<link rel="preload" as="image" fetchpriority="high" href="${src}">`).join(''))
  .replace('<!--thumbnail-images-->',frames.map((src,i) =>
    `<img alt="" decoding="async" fetchpriority="high" style="--delay:${2*i-.5}s" src="${src}">`).join(''))
  .replaceAll('PRELOADER_LOGO', 'data:image/svg+xml;base64,' + fs.readFileSync('norway-by-webgl.svg').toString('base64'))
  .replace(
    '<html lang="en">',
    () => '<html lang="en"><!--\n' + fs.readFileSync('THREE-LICENSE.txt', 'utf8') + '\n' + fs.readFileSync('MESHOPT-LICENSE.txt', 'utf8') + '\n-->',
  )
  .replace(
    '<!--app-->',
    () =>
      '<script>const resources=' +
      JSON.stringify(files) +
      ';\n' +
      code.replaceAll('</script', '<\\/script') +
      '</script>',
  )
if (pack) fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync(pack ? 'dist/Vinterlys.html' : 'index.html', html)
