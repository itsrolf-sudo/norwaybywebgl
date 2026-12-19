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
  'moose.glb','moose.lod','moose-call.mp3','flock-call.mp3','deer.glb','deer.lod','troll.glb','troll.lod',
  'party.glb','party.lod','guest-18.mp3','guest-19.mp3','guest-20.mp3','guest-21.mp3','guest-22.mp3','guest-23.mp3','guest-24.mp3','guest-25.mp3','guest-26.mp3','guest-27.mp3','guest-28.mp3','guest-29.mp3','guest-30.mp3','guest-31.mp3','guest-32.mp3','guest-33.mp3','guest-34.mp3','guest-35.mp3','guest-36.mp3','guest-37.mp3','guest-38.mp3',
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
  'guest-0.mp3','guest-1.mp3','guest-2.mp3','guest-3.mp3','guest-4.mp3','guest-5.mp3','guest-6.mp3','guest-7.mp3','guest-8.mp3','guest-9.mp3','guest-10.mp3','guest-11.mp3','guest-12.mp3','guest-13.mp3','guest-14.mp3','guest-15.mp3','guest-16.mp3','guest-17.mp3',
  'troll-breath.mp3','hungry-cat.mp3','morning-mist.mp3',
  'music-for-speaker.mp3',
  'loft-tv.mp4',
  'joinery.jpg',
  'schist.jpg',
  'hide.jpg',
  'twill.jpg',
  'check.jpg',
  'room.webp',
  'bedroom-skier.jpg',
  'publishing.jpg',
  'lamps.gz','pepperkaker.gz','bites.gz',
  'circuits.gz',
  'fjell.jpg',
  'map.gz',
  'surf.jpg',
  'powder.jpg',
  'spruce-tips.webp',
  'forest.png',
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
// Hosted builds stream the intro independently of the game asset bundle.
const intro = (name,type) => pack && !process.argv.includes('hosted') || process.argv.includes('test')
  ? 'data:'+type+';base64,'+fs.readFileSync(name).toString('base64')
  : name
const html = fs
  .readFileSync('layout.html', 'utf8')
  .replace('CHECKLIST_ART','data:image/webp;base64,'+fs.readFileSync('to-do-checklist.webp').toString('base64'))
  .replace('READY_ART','data:image/webp;base64,'+fs.readFileSync('ready-title.webp').toString('base64'))
  .replace('PRELOADER_POSTER',intro('preloader-poster.jpg','image/jpeg'))
  .replace('PRELOADER_VIDEO',intro('preloader-video.mp4','video/mp4'))
  .replace('END_ART',intro('end-title.webp','image/webp'))
  .replace('START_ART',intro('Start.webp','image/webp'))
  .replace('PRELOADER_LOGO',intro('Christmas-Simulator-2026-Logo.webp','image/webp'))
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
