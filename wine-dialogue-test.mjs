import assert from 'node:assert/strict'
import {wineDialogue} from './serving-dialogue.js'
import fs from 'node:fs'
const source=fs.readFileSync('wine-service.js','utf8')
const remaining=[0,0,0,.05,0], levels=[0,0,125]
const {empty,out}=new Function('remaining','levels',`
const guestSeats=[0,1], servingGuest=()=>false
${source.slice(source.indexOf('export const guestGlassEmpty'),source.indexOf('export const shakingWine')).replaceAll('export ','')}
return {empty:guestGlassEmpty,out:wineExhausted}`)(remaining,levels)
const guests=[0,1].map(i=>({i,active:true,returning:true,settle:1,meal:{wineOnly:true,done:true}}))
let queued
const played=[]
const setup=()=>wineDialogue(([g],id,valid)=>new Promise(resolve=>{
  assert(!queued)
  queued=()=>{if(valid())played.push([g.i,id]);queued=null;resolve()}
}),empty,out)
let update=setup()
async function tick(t){update(guests,t);queued?.();await Promise.resolve()}
guests[1].settle=.9
await tick(0)
assert.deepEqual(played,[[0,25]])
guests[1].settle=1
await tick(.34)
assert.equal(guests[1].meal.checkItem,'glass')
assert.equal(guests[1].meal.checkUntil,.35)
assert.equal(played.length,1)
await tick(.35)
assert.deepEqual(played,[[0,25],[1,26]])
await tick(10.34)
assert.equal(guests[0].meal.checkItem,'glass')
assert.equal(guests[0].meal.checkUntil,10.35)
assert.equal(played.length,2)
levels[0]=50
await tick(10.35)
assert.deepEqual(played,[[0,25],[1,26],[1,26]])
levels[1]=80
await tick(47);await tick(65)
levels[0]=0
await tick(66);await tick(75)
assert.equal(played.length,3)
update(guests,76)
levels[0]=40
queued();await Promise.resolve()
assert.equal(played.length,3)
remaining[3]=0
await tick(76.1)
levels[0]=0
await tick(76.2)
assert.equal(played.length,3)
levels[1]=0
guests[0].meal.held={}
await tick(77)
assert.equal(played.length,3)
guests[0].meal.held=null
await tick(78);await tick(88);await tick(108)
assert.deepEqual(played.slice(3),[[0,27]])
update=setup()
await tick(0)
assert.equal(played.length,5)
console.log('Refill cadence, seating, partial supply, cancellation, exhaustion and reset passed')

remaining[3]=125
for(const i of [0,1]){
  played.length=0
  levels[i]=35
  levels[1-i]=0
  update=setup()
  await tick(0)
  assert.deepEqual(played,[[1-i,26-i]])
}
played.length=0
levels[0]=levels[1]=0
update=setup()
await tick(0)
update(guests,.36)
levels[1]=25
queued()
await Promise.resolve()
await tick(1)
assert.deepEqual(played,[[0,25]])
