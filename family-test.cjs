const { chromium } = require('playwright-core')
;(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--disable-dev-shm-usage',
    ],
  })
  try {
    const w = Number(process.argv[2] || 1000),
      p = await browser.newPage({
        viewport: { width: w, height: Math.round(w * 0.5625) },
      })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto((process.env.BASE_URL ?? 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.keyboard.press('w')
    await p.evaluate(() => {
      if (eveningPhase() !== 0) throw Error('Early sunset')
      go(5)
      ;['cat', 'food', 'wine', 'vacuum', 'music', 'groceries', 'lights'].forEach((x) => checkTask(x))
    })
    await p.waitForFunction(() => window.family, null, { timeout: 65000 })
    await p.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
      television.on = false
      for (let j = 0; j < 1550; j++) {
        advance(0.033, j * 0.033, pet.p)
        if (j === 1000) {
          go(3)
          camera.position.copy(world(-2.48, 4.8, -9.48))
        }
      }
      if (family.some((g) => g.settle !== 1 || !Number.isFinite(g.legs[0][0].quaternion.w)))
        throw Error(JSON.stringify(family.map((g) => [g.p, g.settle])))
      console.log('All seated', eveningPhase())
      if (!(eveningPhase() > .15 && eveningPhase() < .24)) throw Error('Arrival lighting')
      if (family.some((g) => g.meal)) throw Error('Meal started before dialogue')
      window.portion = serveTest()
      wineState.fillTest()
    })
    for (const [n, x, y, z] of [
      [0, -6.94, 1.46, -1.06],
      [2, -1.62, 4.32, -7.65],
    ]) {
      await p.evaluate(
        ([n, x, y, z]) => {
          camera.position.copy(world(x, y, z))
          camera.lookAt(family[n].bounds.center)
          advanceFamily(0.04, local(camera.position.x, 0, camera.position.z), 0, 0)
          draw(45)
        },
        [n, x, y, z],
      )
      await p.screenshot({ path: '../guests' + n + '.png' })
    }
    await p.waitForFunction(() => window.family[1].meal !== undefined, null, { timeout: 60000 })
    await p.evaluate(() => {
      window.ticks = (n) => {
        for (let i = 0; i < n; i++) advance(0.04, 1 + i * 0.04)
      }
      window.aimAt = (x, z, X, Y, Z) => {
        go(5)
        camera.position.copy(world(x, 1.66, z))
        look(
          (0.016 - Math.atan2(x - X, z - Z) + 0.39) / 0.00221,
          (-0.124 - Math.atan2(Y - 1.66, Math.hypot(x - X, z - Z))) / 0.00217,
        )
        ticks(2)
        console.log(document.getElementById('label').textContent)
      }
      window.rack = (i) => aimAt(-5.48, -5.32, -4.589, 1.74 - i * 0.11, -5.32)
      window.glass = (i) => {
        let s = i < 3 ? -1 : 1,
          z = -5.128 + ((i % 3) - 1) * 0.941 - s * 0.211
        aimAt(-6.948 + s * 1.57, z - 0.3, -6.948 + s * 0.166, 1.006, z)
      }
    })
    const press = async (n) => {
      await p.keyboard.press('e')
      await p.evaluate((n) => ticks(n), n)
    }
    const discard = async id => {
      await p.evaluate(id => { rack(id); wineState.remaining[id] = 0 }, id)
      await press(20)
      await p.evaluate(() => aimAt(-4.96,-7.55,-4.01,.54,-6.775))
      await press(28)
    }
    await p.evaluate(() => { family[0].meal.t = -0.55 })
    await discard(0)
    await p.waitForFunction(() => family[0].talking === 11)
    await discard(2)
    await p.evaluate(() => {
      if (family[0].meal.paused !== 'bin' || family[0].meal.food) throw Error('Disposal pause')
    })
    await p.waitForFunction(() => !family[0].meal.paused)
    await p.evaluate(() => {
      const m = family[0].meal
      for (let j = 0; j < 1200 && !m.paused; j++) advanceFamily(.04,{x:0,z:0},0,0)
      if (m.food !== 2 || m.paused !== 'second' || m.t >= 0 || m.morsel.visible)
        throw Error('Second bite timing')
    })
    await p.waitForFunction(() => family[0].talking === 10)
    await p.evaluate(() => {
      const m = family[0].meal, time = m.t, wine = m.wine
      for (let j = 0; j < 60; j++) advanceFamily(.04,{x:0,z:0},0,0)
      if (m.t !== time || m.wine !== wine || m.food !== 2) throw Error('Meal advanced during line')
    })
    await p.waitForFunction(() => !family[0].meal.paused)
    await p.evaluate(() => {
      for (let j = 0; j < 2000; j++) {
        advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
        if (family[1].meal.conversing) break
      }
      console.log('Midpoint', eveningPhase())
      if (!(eveningPhase() > .48 && eveningPhase() < .71)) throw Error('Twilight timing')
      window.midState = family.slice(0,2).map(({meal:m}) => {
        if (!m.paused || m.food !== 4 || m.t >= 0 || m.morsel.visible) throw Error('Unsafe pause')
        return [m.wine,m.t]
      })
    })
    await p.waitForFunction(() => family[1].talking === 8)
    await p.waitForFunction(() => family[0].talking === 9 && family[1].talking === null)
    await p.waitForFunction(() => !family[0].meal.paused)
    await p.evaluate(() => {
      const adults = family.slice(0, 2)
      adults.forEach(({meal:m},i) => {
        if (m.food !== 4 || m.wine !== midState[i][0] || m.t !== midState[i][1]) throw Error('Meal advanced')
      })
      for (let j = 0; j < 3500; j++) {
        advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
        if (adults.every((g) => g.meal.done)) break
        if (!(eveningPhase()<1)) throw Error('Night arrived early')
      }
      if (
        family[2].meal ||
        !adults.every(
          (g) =>
            g.meal.done &&
            !g.meal.morsel.visible &&
            g.meal.arms.every((a) => a.joints.every((b) => Number.isFinite(b.quaternion.w))),
        )
      )
        throw Error('Invalid dinner completion or pose')
      if (eveningPhase() !== 1) throw Error('First dinner did not reach night')
      draw(185)
      if (U.sunPower.value !== 0 || U.diskDir.value.y >= 0) throw Error('Sun still up')
      if (portion.lengthSq() !== 0 || wineState.levels.join() !== '0,0,125')
        throw Error('Incorrect portions or glass levels')
    })
    await p.waitForFunction(() => family[1].talking === 5)
    await p.waitForFunction(() => family[1].talking === null)
    await p.evaluate(() => advanceFamily(0.04, { x: 0, z: 0 }, 0, 0))
    await p.waitForFunction(() => family[0].talking === 6)
    await p.waitForFunction(() => family[0].talking === null)
    await p.evaluate(() => {
      for (let j = 0; j < 525; j++) advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
      for (const on of [true, false, true, false]) {
        television.on = on
        advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
      }
    })
    await p.waitForFunction(() => family[2].talking === 7)
    await p.waitForFunction(() => !family[2].pendingTV)
    await p.evaluate(() => {
      for (const on of [true, false]) {
        television.on = on
        advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
      }
      if (family[2].pendingTV) throw Error('TV cooldown failed')
    })
    for (const side of [-1, 1]) {
      await p.evaluate((s) => {
        aimAt(-6.94, -3.03, -6.948 + s * 0.299, 0.792, -4.187)
        if (document.getElementById('label').textContent !== 'Refill plate') throw Error('No plate refill')
      }, side)
      await press(3)
    }
    await p.evaluate(() => rack(1))
    await press(24)
    for (const id of [2, 5]) {
      await p.evaluate((i) => glass(i), id)
      await press(110)
    }
    await p.evaluate(() => {
      if(family.some(g=>g.lounge || g.meal?.departed)) throw Error('Left before seconds')
      console.log("Refill check",wineState.remaining[1],portion.x,portion.y)
      if (Math.abs(wineState.remaining[1] - 500) > .00001 || portion.x <= 0 || portion.y <= 0) throw Error('Refill failed')
      const adults = family.slice(0,2)
      for (let j = 0; j < 4000 && !adults[0].meal.departed; j++) {
        advanceFamily(.04,{x:0,z:0},0,0)
        if (adults.some(g=>g.meal.departed) && adults.some(g=>!g.meal.done || g.talking != null))
          throw Error('Departure during meal or speech')
      }
      if (
        !family.slice(0, 2).every((g) => g.meal.done) ||
        portion.lengthSq() ||
        wineState.levels.join() !== '0,0,125'
      )
        throw Error('Second meal failed')
      if (eveningPhase() !== 1) throw Error('Refills reset night')
      if (!adults.every(g=>g.meal.departed && g.meal.secondPlate)) throw Error('Missing departure')
      console.log('Second meal complete')
      // Temporarily occupy the woman's aisle, then block the direct route.
      const aisle = adults[1].anchor.clone()
      for(let j=0;j<40;j++) advanceFamily(.04,aisle,0,0)
      if(adults[1].settle!==1) throw Error('Stepped into player')
      camera.position.copy(world(.1,1.4,-3.48))
      camera.lookAt(world(2.25,.9,-3.48))
      for(let j=0;j<850;j++){
        const player = {x:-1.2,z:-2.9}, cat = {x:.5,y:0,z:-2.72}
        advanceFamily(.04,player,0,0,cat)
        for(const {p} of adults){
          if(Math.hypot(p.x-player.x,p.z-player.z)<.48 || Math.hypot(p.x-cat.x,p.z-cat.z)<.4 ||
             p.y>.04 || !Number.isFinite(p.x)) throw Error('Unsafe lounge route')
        }
        if(adults[0].p.distanceTo(adults[1].p)<.57)throw Error('Guests overlapped')
      }
      if(!adults.every(g=>g.lounge && g.settle===1 && g.seat.x>2 && g.p.z===g.seat.z &&
        g.legs.every(leg=>leg.every(b=>Number.isFinite(b.quaternion.w)))) || family[2].lounge)
        throw Error('Sofa seating')
      console.log('Both guests settled')
    })
    await p.evaluate(()=>rack(1))
    await press(24)
    await p.evaluate(()=>{
      go(6)
      camera.position.copy(world(-1.6,1.66,-11.31))
      look((.643+.39)/.00221,.431/.00217)
      ticks(3)
      if(label.textContent!=='Go to sleep')throw Error('Sleep after seconds')
      action.click()
      ticks(180)
      if(family.some(g=>g.lounge || g.meal || g.departAt || g.settle || g.active) ||
        family[0].seat.x>-7 || family[1].seat.x>-5) throw Error('Day reset')
      console.log('Restored dining seats')
    })
  } finally {
    await browser.close()
  }
})()
