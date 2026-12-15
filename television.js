import * as T from 'three'
import { U } from './main.js'
import { television } from './lodge.js'
import { connectTV } from './sound.js'

let video,
  sample,
  nextSample = 0
const target = new T.Vector3()
function createPlayer() {
  video = document.createElement('video')
  video.playsInline = true
  video.loop = true
  video.src = resources['loft-tv.mp4']
  video.muted = true
  const texture = new T.VideoTexture(video)
  texture.generateMipmaps = false
  television.frame.value = texture
  const canvas = document.createElement('canvas')
  canvas.width = 6
  canvas.height = 4
  sample = canvas.getContext('2d', { willReadFrequently: true })
  video.addEventListener('playing', () => {
    if (television.on) television.visible.value = true
  })
  if (DEBUG) window.tvVideo = video
}

// Start behind the title screen. Browsers allow sound after the entry gesture.
export function startTV() {
  createPlayer()
  toggleTV()
}

export function enableTVSound() {
  connectTV(video, television.position)
  video.muted = false
  if (!television.on) toggleTV()
  else if (video.paused) video.play().catch(stop)
}

function stop() {
  television.on = television.visible.value = false
  video.pause()
  video.currentTime = 0
  target.setScalar(0)
  U.tvGlow.value.setScalar(0)
  nextSample = 0
}

export function toggleTV() {
  if (television.on) return stop()
  television.on = true
  video.play().catch((error) => {
    if (error.name !== 'AbortError') {
      console.warn('TV playback failed', error)
      stop()
    }
  })
}

// Sample a small colour average at 8 Hz, independent of the display frame rate.
export function updateTV(dt, t) {
  if (!television.visible.value || video.readyState < 2) return
  if (t >= nextSample) {
    nextSample = t + 0.125
    sample.drawImage(video, 0, 0, 6, 4)
    const pixels = sample.getImageData(0, 0, 6, 4).data
    target.setScalar(0)
    for (let i = 0; i < pixels.length; i += 4) {
      target.x += pixels[i] ** 2
      target.y += pixels[i + 1] ** 2
      target.z += pixels[i + 2] ** 2
    }
    target.multiplyScalar(1 / (24 * 255 ** 2))
  }
  U.tvGlow.value.lerp(target, 1 - Math.exp(-dt * 12))
}

export function resetTV(){
  stop()
  toggleTV()
}
