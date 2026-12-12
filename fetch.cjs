require('fs').mkdirSync('finish', { recursive: true })
let { execFileSync: run } = require('child_process'),
  fs = require('fs')
for (let k of process.argv.slice(2)) {
  try {
    let a = JSON.parse(run('curl', ['-fsSL', 'https://api.polyhaven.com/files/' + k]))
    for (let n of ['Diffuse', 'nor_gl', 'Rough']) {
      let src = a[n]['1k'].jpg.url
      let f = 'finish/' + k + '-' + n + '.jpg'
      if (!fs.existsSync(f)) run('curl', ['-fsSL', src, '-o', f], { timeout: 24000 })
      console.log(f, fs.statSync(f).size)
    }
  } catch (e) {
    console.log(e.message)
  }
}
