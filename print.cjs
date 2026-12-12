const sharp = require('sharp')
let s =
  '<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048"><rect width="100%" height="100%" fill="black"/>'
function title(x, y, t, size, color = 'white', font = 'DejaVu Serif', extra = '') {
  s +=
    '<text text-anchor="middle" x="' +
    x +
    '" y="' +
    y +
    '" font-family="' +
    font +
    '" font-size="' +
    size +
    '" fill="' +
    color +
    '" ' +
    extra +
    '>' +
    t +
    '</text>'
}
let names = [
  'FJORD',
  'VINTERLYS',
  'ARKITEKTUR',
  'Bergen',
  'NORD',
  'Senja',
  'FJELLENE',
  'SNØ',
  'Sognefjord',
  'ATLAS',
  'SKOG',
  'Lofoten',
  'NORGE',
  'HEIM',
  'WILD',
  'Havet',
  'LYS',
  'FORM',
  'TRÆR',
  'MØRKE',
  'TROMSØ',
  'Edda',
  'UTSIKT',
  'Dalen',
  'NATT',
  'Svalbard',
  'ARKIV',
  'KVIT',
  'KYSTEN',
  'FJORDLAND',
  'SOL',
  'MIDNATT',
]
for (let i = 0; i < 32; i++) {
  let x = (i % 16) * 128,
    y = i < 16 ? 0 : 512
  s += '<g transform="translate(' + x + ' ' + y + ')">'
  if (i % 3 !== 1)
    for (let j of [32, 42, 434, 445])
      s += '<rect x="5" y="' + j + '" width="118" height="' + (j == 32 ? 6 : 3) + '" fill="#c8c8c8"/>'
  s += '<g transform="translate(64 233)rotate(90)">'
  title(
    0,
    8,
    names[i],
    Math.min(48, 446 / names[i].length),
    'white',
    i % 2 ? 'DejaVu Serif' : 'DejaVu Sans',
    'letter-spacing="3"',
  )
  if (i % 3 == 1) title(0, 32, 'OSLO  ·  199' + (i % 9), 12)
  s +=
    '</g><path d="M48 408L64 380L82 408L48 408L57 389L71 408" fill="none" stroke="white" stroke-width="3"/>'
  title(64, 477, 'N° ' + (i + 1), 18)
  s += '</g>'
}
let rng = 217
function rand() {
  return (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296
}
for (let k = 0; k < 2; k++) {
  s +=
    '<svg x="' +
    k * 1024 +
    '" y="1024" width="1024" height="1024"><rect width="1024" height="1024" fill="' +
    (k ? '#eee4ce' : '#e7dbbf') +
    '"/><circle cx="' +
    (k ? 660 : 393) +
    '" cy="' +
    (k ? 353 : 366) +
    '" r="166" fill="' +
    (k ? '#c45731' : '#ca7547') +
    '"/>'
  let pal = k
    ? ['c6b8a4', 'afb0a6', '849396', '536b71', '334954', '213635']
    : ['d5ad8b', 'c79271', 'ac6848', '804638', '563739', '2f2e30']
  for (let j = 0; j < 6; j++) {
    let d = 'M0 1100'
    let last = 0
    for (let i = 0; i <= 1024; i += 2) {
      let v =
        417 +
        j * 100 +
        sin(i * 0.006 + j * 2) * 99 +
        sin(i * 0.015 + j) * 26 +
        sin(i * 0.036 + j) * 9 +
        sin(i * 0.078 + j) * 3
      function sin(t) {
        return Math.sin(t)
      }
      last = last * 0.86 + rand() * 6 - 3
      d += ' L' + i + ' ' + Math.round(v + last)
      if (j >= 3 && rand() < 0.4) {
        let h = (rand() * 0.7 + 0.3) * (j - 2) * 29
        d += ' l1 -' + h + ' l4 ' + h
      }
    }
    s += '<path d="' + d + 'L1024 1100Z" fill="#' + pal[j] + '"/>'
  }
  if (k) {
    title(512, 131, 'F J E L L', 95, '#27383f')
    title(512, 187, 'NORWEGIAN    LANDSCAPES', 24, '#27383f', 'DejaVu Sans', 'letter-spacing="7"')
  }
  s += '</svg>'
}
sharp(Buffer.from(s + '</svg>'))
  .jpeg({ quality: 95 })
  .toFile('publishing.jpg')
