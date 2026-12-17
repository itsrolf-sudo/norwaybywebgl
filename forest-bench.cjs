// Run node forest-bench.cjs from the repository root. Measures CPU batch
// rebuilds and submitted geometry, not GPU frame time. Excludes texture bytes.
const assert = require('node:assert/strict')
const T = require('three')
const fs = require('fs')
require('esbuild')
  .build({
    stdin: {
      contents:
        "export {land} from './land.js';export {trees,updateTrees} from './spruce.js';export {near,camera} from './main.js'",
      resolveDir: process.cwd(),
    },
    platform: 'node',
    bundle: true,
    write: false,
    define: { DEBUG: 'false' },
    plugins: [
      {
        name: 'mock',
        setup(b) {
          b.onResolve({ filter: /^\.\/main\.js$/ }, () => ({
            path: require('path').resolve('dummy.js'),
          }))
          b.onLoad({ filter: /dummy.js$/ }, () => ({
            contents: fs
              .readFileSync('dummy.js', 'utf8')
              .replace('95753', '3894572356')
              .replace(
                '() => new T.MeshBasicMaterial()',
                '(vs,fs,x)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,...x})',
              ),
          }))
        },
      },
    ],
  })
  .then(async (r) => {
    const mod = {}
    new Function('module', 'require', r.outputFiles[0].text)(mod, require)
    const { land, trees, near, camera: c, updateTrees: update } = mod.exports
    land(require('zlib').gunzipSync(fs.readFileSync('frost.gz')))
    near.clear()
    await trees(() => Promise.resolve())
    const meshes = near.children
    const bytes = meshes.reduce(
      (n, m) =>
        n +
        m.instanceMatrix.array.byteLength +
        [m.geometry.index, ...Object.values(m.geometry.attributes)].reduce(
          (a, b) => a + b.array.byteLength,
          0,
        ),
      0,
    )
    for (const aspect of [1.78, 0.55]) {
      c.aspect = aspect
      c.fov = 64
      c.updateProjectionMatrix()
      let tris = 0,
        calls = 0,
        n = 0,
        ms = []
      for (let i = -200; i < 2000; i++) {
        const t = i * 0.012
        c.position.set(6 * Math.sin(t), 1.7, -14 + 16 * Math.cos(t))
        c.rotation.y = t * 1.63
        const start = performance.now()
        update(true)
        if (i < 0) continue
        ms.push(performance.now() - start)
        for (const m of meshes)
          if (m.count) {
            tris += (m.count * m.geometry.index.count) / 3
            calls++
            n += m.count
          }
      }
      ms.sort((a, b) => a - b)
      console.log({
        aspect,
        bytes,
        instances: n / 2000,
        triangles: tris / 2000,
        calls: calls / 2000,
        median: ms[1000],
        p95: ms[1900],
      })
    }

    // At each switch, the nondegenerate triangles of the collapsed mesh
    // must exactly match the next tier, including winding and branch tips.
    for (let i = 0; i < 9; i++) {
      const fine = meshes[i].geometry
      const coarse = meshes[i + 3].geometry
      const target = fine.attributes.crownTarget.array
      const position = coarse.attributes.position.array
      const same = (a, b) =>
        target[a] === target[b] &&
        target[a + 1] === target[b + 1] &&
        target[a + 2] === target[b + 2]
      let cursor = 0
      for (let j = 0; j < fine.index.count; j += 3) {
        const a = fine.index.array[j] * 3
        const b = fine.index.array[j + 1] * 3
        const c = fine.index.array[j + 2] * 3
        if (same(a, b) || same(b, c) || same(a, c)) continue
        for (const v of [a, b, c]) {
          const k = coarse.index.array[cursor++] * 3
          for (let axis = 0; axis < 3; axis++) assert.equal(target[v + axis], position[k + axis])
        }
      }
      assert.equal(cursor, coarse.index.count)
    }
    // Sample actual cached updates, including abrupt turns and shadow overrides.
    const cards = meshes[12]
    if (!cards) return
    const total = cards.count
    const frustum = new T.Frustum(),
      matrix = new T.Matrix4(),
      point = new T.Vector3()
    const index = new Map()
    for (let i = 0; i < total; i++) index.set(cards.instanceMatrix.array[i * 16 + 12], i)
    assert.equal(index.size, total)
    const coverage = new Float32Array(total)
    for (let frame = 0; frame < 500; frame++) {
      const t = frame * 0.009
      c.position.set(36 * Math.sin(t), 2, -14 + 30 * Math.cos(t))
      c.rotation.y = 2 * t + (frame >= 260 ? Math.PI : 0)
      if (frame % 50 === 0) {
        update(true, true)
        assert.equal(cards.count, 0)
      }
      update(frame % 50 === 0)
      c.updateMatrixWorld()
      frustum.setFromProjectionMatrix(
        matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse),
      )
      coverage.fill(0)
      for (const m of meshes) {
        const band = m.geometry.attributes.lodBand
        assert(m.count <= band.count)
        for (let i = 0; i < m.count; i++) {
          point.fromArray(m.instanceMatrix.array, 16 * i + 12)
          coverage[index.get(point.x)] += m === cards ? band.getX(i) : 1
        }
      }
      for (let i = 0; i < total; i++) {
        point.fromArray(cards.instanceMatrix.array, 16 * i + 12)
        point.y += 5 * cards.instanceMatrix.array[i * 16 + 5]
        if (frustum.containsPoint(point))
          assert(
            Math.abs(coverage[i] - 1) < 0.0001,
            'Coverage mismatch at frame ' + frame + ' tree ' + i,
          )
      }
    }
    console.log('500 cached frames passed')
  })
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
