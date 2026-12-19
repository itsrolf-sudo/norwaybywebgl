import {resetFloor} from './floor-move.js'
import {resetProps} from './props.js'
import {resetYarn} from './yarn.js'
// Reset only mutable session data. Keep the renderer, scene, decoded media,
// skeletons and event listeners owned by the original game instance.
import { resetDaylight, U } from './main.js'
import { resetEvening } from './evening.js'
import { resetFamily } from './family.js'
import { resetChecklist } from './checklist.js'
import { resetFlyby } from './flyby.js'
import { resetBowl } from './feeding.js'
import { resetDinner } from './dinner.js'
import { resetCutlery } from './dining-motion.js'
import { resetWine } from './wine-service.js'
import { sober } from './wine-vision.js'
import { resetPantry } from './pantry.js'
import { resetVacuum } from './vacuum.js'
import { resetBath } from './bath-view.js'
import { resetSauna } from './sauna.js'
import { resetBin } from './bin.js'
import { resetTV } from './television.js'
import { resetSound } from './sound.js'
import { resetTracks } from './land.js'
import { taps } from './taps.js'
import { switches } from './switches.js'
import { slider } from './lodge.js'

export function restartDay(){
  sober()
  resetSound()
  resetFamily()
  resetChecklist()
  resetCutlery()
  resetFloor()
  resetProps()
  resetDinner()
  resetWine()
  U.guidance.value.setScalar(0)
  U.taskTarget.value.w=U.servingCue.value=0
  U.glassCues.value.setScalar(0)
  resetYarn()
  resetPantry()
  resetVacuum()
  resetBin()
  resetBath()
  resetSauna()
  resetTV()
  resetBowl()
  resetFlyby()
  resetTracks()
  for(const tap of taps){
    tap.on=false
    tap.travel=tap.volume=0
    tap.audio?.(0)
    tap.audio=null
    if(tap.mesh)tap.mesh.visible=false
  }
  U.tapAngles.value.setScalar(0)
  for(const s of switches){
    s.on=true
    s.rocker.rotation.x=-.14
  }
  U.roomLights.value.set(1,1)
  U.fire1.value=U.fire2.value=U.expGain.value=U.gradeExterior.value=U.exterior.value=1
  U.focusPoint.value.w=0
  U.wineVision.value.setScalar(0)
  U.wineOptics.value.setScalar(0)
  U.smokeHistory.value.fill(1)
  U.saunaPlume.value.w=0
  slider.position.setScalar(0)
  resetEvening()
  resetDaylight()
}
