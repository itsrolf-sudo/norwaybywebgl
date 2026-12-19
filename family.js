import { attachGroom, updateGroom } from './groom.js'
import { facialMaps, skinMaterial, skinWrap } from './facial-detail.js'
import { lidContour, lidSkin, attachLashes } from './lashes.js'
import {bangWeights} from './bang-weights.js'
import {openLips, poseMouth, mouthMotion, mouthMaterial} from './mouth.js'
import { christmasVisit, poseSanta } from './party.js'
import {plantCrossing,printBoot,updateBootprints} from './guest-prints.js'
import {guestGeometry,shadowInView,setGuestCasters} from './guest-shadows.js'
import { placements } from './vaughn.js'
import { deckPlanner } from './patio-route.js'
import { guestBreath } from './guest-breath.js'
import { queueDisposal, playDisposal } from './guidance.js'
import { servingDialogue, wineDialogue } from './serving-dialogue.js'
import { servingGuest, resumeWine, guestGlassEmpty, wineExhausted } from './wine-service.js'
import { places, guestSeats } from './seating.js'
import { television } from './lodge.js'
import { advanceEvening } from './evening.js'
import { startDining, dine, leaveSetting } from './dining-motion.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { gl, camera, scene, U } from './main.js'
import { world, local, cabinFrame, clamp, sm, rounds, obstacles } from './geo.js'
import { ground } from './land.js'
import { speakerTime, walkSound, preloadVoices, exchange, voicePose } from './sound.js'
import { navigation, cabinSkin } from './companion.js'

const { sin, cos, hypot, atan2, min, max, abs, PI } = Math
let requestSeconds = servingDialogue(exchange)
let requestWine, patioAsked=false
const playerView = new T.Vector3()
let initialGuests,company
let party=christmasVisit()
export function speakerLocked(){return party.locked}
let mountainFace=null
export function partyProgress(spawned,gone,target){
  mountainFace=target||null
  party.progress(spawned,gone)
}
let dialogueStage = 0,
  retries = 0,
  loading,
  guests,
  nav,
  requested = false,
  clock = 0
const frustum = new T.Frustum(),
  clip = new T.Matrix4()
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
const point = (x, z, y = 0) => new T.Vector3(x, y, z)
// The scans have a single continuous face, no eye or jaw joints. Work in
// metres in the original bind pose. Skinning then carries the entire result.
const mouthHeight = [1.692,1.6805,1.656]
const mouthDepth = [.122,.114,.112]
// Adult lid contours and normals across skin and hair UV seams are baked
// into the shared bind pose. Keep the blink and gaze in those coordinates.
const faceUniforms = `
#ifdef GUEST_GROOM
attribute vec4 scanPosition, scanNormal;
varying vec4 strandFrame;
#endif
uniform vec4 speech, faceRig, expression;
uniform vec3 lips;
uniform vec4 sockets, lids;
varying vec3 faceMM;
uniform vec2 gaze;
uniform vec3 affect;
uniform float unitScale, blink, press, convergence, lidFollow;
uniform vec4 lipLine, muscles, articulation, nuance;
varying float crease;
varying vec2 oral;
uniform vec2 mouthIds, lipSweep;
uniform vec4 aperture, hinge;
`
const faceMotion = `
vec3 faceDelta=vec3(0.);
crease=0.;
oral=vec2(0.);
#ifdef RAISED_FIBRE
vec3 q=follicle.xyz*.001;
#else
vec3 q=position*unitScale-lips;
#endif
faceMM=q*1000.;
float detail=expression.w;
// Couple the hyoid lift to the swallow, below the mandibular hinge.
if(hinge.w>0. && q.y<-.068 && q.y>-.168 && abs(q.x)<.033 && q.z>-.116){
  // The larynx rolls up under the jaw, then releases into the neck.
  float band=q.y+.124-.021*hinge.w;
  float throat=(1.-smoothstep(.008,.031,abs(q.x)))*smoothstep(-.116,-.071,q.z)*
    (1.-smoothstep(.007,.034,abs(band)));
  faceDelta.yz+=vec2(.0045,.00194)*(detail*hinge.w*throat);
  objectNormal.y+=band*3.6*detail*hinge.w*throat;
}
if(detail>0. && abs(q.x)<.069 && q.y>-.088 && q.y<.113 && q.z>-.074){
  float x=abs(q.x);
  float front=smoothstep(-.074,-.024,q.z)*(1.-smoothstep(.038,.069,x))*detail;
  float smile=expression.x;
  float brow=expression.y;
  if(q.y>.031 && q.z>-.055){
    // Both lids are part of the continuous scan. Roll the skin over
    // the globe while the fragment aperture completes the closure.
    ${lidSkin}
  }
  // Keep the bridge still. The nostril wings roll out and slightly up
  // with the breath, without pulling the lip seam or the tip of the nose.
  #ifdef GUEST_GROOM
    if(q.y>.009 && q.y<.041 && x<.026){
      vec2 wing=(vec2(x,q.y)-vec2(.014,.024))*vec2(85.,64.);
      float flare=max(0.,1.-dot(wing,wing))*front*affect.z;
      faceDelta.xy+=vec2(sign(q.x)*.00138,.00077)*flare;
      objectNormal.xy+=vec2(sign(q.x),1.)*wing*(.17*flare);
    }
  #endif
  if(q.y<.056 && lipLine.w>0.){
    ${mouthMotion}
  }else if(q.y<.056){
    float width=x/faceRig.x;
    float seam=q.y-.001*(lipLine.x+lipLine.y*smoothstep(.08,.46,width)
                         +lipLine.z*smoothstep(.42,1.15,width));
    float lip=(1.-smoothstep(.54,1.42,width))*(1.-smoothstep(.003,.019,abs(seam)));
    float jaw=(1.-smoothstep(-.012,.003,seam))*smoothstep(-.088,-.044,q.y);
    float open=(speech.x+affect.x)*jaw*(1.-smoothstep(.75,1.65,width));
    // Small-angle rotation about the anatomical hinge, also applied to
    // the surface normal before Three's normal mapping and skinning.
    float a=faceRig.w*open*front;
    float c=1.-.5*a*a;
    mat2 turn=mat2(c,a,-a,c);
    vec2 lever=q.yz-vec2(faceRig.y,-faceRig.z);
    faceDelta.yz+=turn*lever-lever;
    objectNormal.yz=turn*objectNormal.yz;
    float corner=smoothstep(.37,1.,width)*(1.-smoothstep(.004,.025,abs(seam)));
    float cheek=smoothstep(.013,.035,x)*(1.-smoothstep(.009,.033,abs(q.y-.021)));
    float upper=smoothstep(-.001,.006,seam);
    float roundLip=speech.z*(1.-.6*press);
    float spread=speech.w*(1.-.45*roundLip);
    float seal=press*(1.-smoothstep(.55,.95,press));
    vec3 shift=vec3(0.);
    shift.x=q.x*lip*(.10*spread-.15*roundLip);
    shift.y=lip*(.00115*upper*speech.x-.22*press*clamp(seam,-.005,.005));
    shift.y+=.00135*corner*(spread+smile)+.0011*cheek*(smile+.55*spread);
    // On F/V the lower lip tucks back. M/B/P meet with a slight purse.
    shift.z=lip*(.0039*roundLip-.00086*spread+.00065*press-.003*seal*(1.-upper));
    shift.z+=cheek*(.00069*speech.y+.00055*smile);
    shift.y+=.0015*corner*smile+.0013*cheek*muscles.y;
    shift.z+=.00072*cheek*muscles.y;
    shift.y-=lip*.33*affect.y*clamp(seam,-.005,.005);
    faceDelta+=front*shift;
    crease=front*lip*(1.-smoothstep(.0005,.0038,abs(seam)))*(.57*speech.x+.06*press);
  }
}
`
// Polar stroma (RG) and two independent vascular beds (BA). Shared by both
// adults, generated once, with mipmaps for subpixel fibres and fine vessels.
let ocularMap
function eyeAtlas(){
  if(ocularMap)return ocularMap
  const w=512,h=64,bytes=new Uint8ClampedArray(w*h*4)
  let seed=133792
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const noise=Float32Array.from({length:w},()=>random()*2-1)
  for(let x=0;x<w;x++){
    const phase=x*Math.PI*2/w
    const arch=Math.sin(phase*9)+.6*Math.sin(phase*16)
    const root=noise[x], tuft=noise[x>>2], band=noise[(x>>4)+37]
    const crest=.28+.045*arch+.045*band+.033*tuft
    for(let y=0;y<h;y++){
      const t=y/(h-1),a=(t-crest)*13
      const lace=1/(1+a*a)
      const branch=noise[(x+Math.round(4*t*arch))&511]
      const furrow=Math.max(0,t-.63)*Math.sin(110*t+arch)
      const i=4*(x+w*y)
      bytes[i]=129+42*tuft+25*band+44*root*(1-t)+57*branch*t+
        lace*(46+39*root)-37*furrow+22*(random()-.5)
      bytes[i+1]=115+49*band-38*tuft+lace*76+22*branch
    }
  }
  // Taper and fork the episcleral vessels as they approach the limbus.
  for(let channel=2;channel<4;channel++){
    for(let k=0;k<12;k++){
      let y=(k+random())*h/12,v=random()-.5,branch=y
      const len=160+random()*345,split=len*(.25+.36*random())
      for(let x=0;x<len;x++){
        v=.96*v+.065*(random()-.5)
        y+=v
        if(x<=split)branch=y
        else branch+=.48*v+(k%2?.08:-.08)+.09*(random()-.5)
        for(let j=0;j<=(x>split?1:0);j++){
          const p=j?branch:y,lo=Math.floor(p)
          for(let q=lo;q<=lo+1;q++){
            const idx=4*(x+w*(q&63))+channel
            bytes[idx]=Math.max(bytes[idx],(j?147:245)*(1-x/len)*(1-Math.abs(q-p)))
          }
        }
      }
    }
  }
  ocularMap=new T.DataTexture(new Uint8Array(bytes.buffer),w,h)
  ocularMap.wrapS=ocularMap.wrapT=T.RepeatWrapping
  ocularMap.generateMipmaps=true
  ocularMap.minFilter=T.LinearMipmapLinearFilter
  ocularMap.magFilter=T.LinearFilter
  ocularMap.needsUpdate=true
  return ocularMap
}

// The cornea and iris share the original skinned surface and the two
// incident light directions of visitorSkin. Distances are bind-space mm.
// Each eye has its own centre, including the asymmetry in the woman's scan.
const eyeUniforms = `
#ifdef GUEST_GROOM
varying vec4 strandFrame;
#endif
varying vec3 faceMM;
uniform vec4 sockets, lids, irisTint, expression;
uniform mat3 headAxes;
uniform vec2 gaze;
uniform vec3 affect;
uniform float blink, convergence, press, pupilRadius, lidFollow;
uniform samplerCube eyeSky;
uniform sampler2D eyePigment, skinPatch, follicles, skinRegions;
uniform vec3 eyeDay;
uniform vec2 eyeLights;
uniform float eyeTime,eyeHearth;
// Project the reflected direction onto the two glazed facades in lodge.js.
// The outdoor probe contains only distant scenery. Indoors, gate it through
// the panes and resolve nearby emitters with finite, filtered solid angles.
vec3 eyeRoom(vec3 v){
  return vec3(.924909*v.x+.380188*v.z,v.y,.924909*v.z-.380188*v.x);
}
float eyeFlame(vec3 toSource,vec3 ray,float blur){
  float dist=dot(toSource,ray);
  vec3 miss=toSource-ray*dist;
  float a=blur+.5*dot(miss,miss);
  return smoothstep(0.,.17,dist)*blur*.0035/(a*a);
}
vec3 eyeImage(vec3 worldPos,vec3 ray,float width,vec3 sky){
  vec3 p=eyeRoom(worldPos-vec3(6.32,0.,-19.6)),d=eyeRoom(ray);
  float outside=smoothstep(-.34,.42,p.z);
  if(outside>=1.)return sky;
  float kitchen=1.-smoothstep(-5.6,-4.4,p.x);
  vec2 front=p.xy+d.xy*((-.99*kitchen-p.z)/max(.01,d.z));
  vec2 side=p.zy+d.zy*((9.107+p.x)/max(.01,-d.x));
  float soft=.09+.44*width;
  float left=mix(-4.97,-9.1,kitchen),right=mix(2.53,-4.97,kitchen);
  float border=min(min(front.x-left,right-front.x),min(front.y,mix(6.7-.49*abs(front.x),3.,kitchen)-front.y));
  float pane=smoothstep(-soft,soft,border)*smoothstep(.01,.11,d.z);
  float rail=abs(fract((front.x-left)/mix(1.95,1.38,kitchen)+.5)-.5);
  pane*=.24+.76*smoothstep(.0,.06+.38*soft,rail);
  border=min(min(side.x+10.1,-.99-side.x),min(side.y,2.94-side.y));
  rail=abs(fract((side.x+1.)/1.47+.5)-.5);
  float bay=smoothstep(-soft,soft,border)*smoothstep(.01,.11,-d.x);
  pane=max(pane,bay*(.24+.76*smoothstep(.0,.06+.38*soft,rail)));
  vec3 light=sky*(.09+pane)+eyeDay*vec3(.71,.82,.94)*pane;
  float flicker=1.+.084*sin(11.*eyeTime)+.049*sin(23.4*eyeTime);
  float blur=.003+.026*width*width;
  vec3 wax=vec3(-6.938,.98,-4.639)-p;
  float flame=eyeFlame(wax,d,blur)+eyeFlame(wax-vec3(0.,0.,.862),d,blur)
    +eyeFlame(vec3(.723,.59,-3.258)-p,d,blur);
  light+=vec3(1.,.46,.16)*flame*(.98+.08*sin(9.*eyeTime))*5.;
  light+=vec3(1.,.32,.08)*eyeFlame(vec3(.05,1.048,-5.467)-p,d,.036+blur)*eyeHearth*flicker*42.;
  vec3 lamp=mix(vec3(-.7,4.8,-3.1),vec3(-6.928,1.96,-5.087),kitchen);
  light+=vec3(1.,.73,.49)*mix(eyeLights.x,eyeLights.y,kitchen)*eyeFlame(lamp-p,d,.016+blur)*14.;
  return mix(light,sky,outside);
}

uniform vec4 lipLine, speech, articulation, muscles, nuance;
varying vec2 oral;
uniform vec4 aperture;
`
const eyeMaterial = `
vec2 orbit=faceMM.xy-(faceMM.x<0.?sockets.xy:sockets.zw);
float eyeDetail=expression.w;
float pixelWidth=clamp(fwidth(faceMM.y),.11,2.4);
${skinMaterial}
if(eyeDetail>0. && faceMM.z>-52. && faceMM.z<0. && abs(orbit.x)<lids.x*1.52 && abs(orbit.y)<20.){
  float fineEye=1.-smoothstep(.33,1.44,pixelWidth);
  float side=sign(faceMM.x);
  float x=side*orbit.x/lids.x;
  ${lidContour}
  float edge=min(upper-orbit.y,orbit.y-lower);
  float feather=lipLine.w>0.?.13+.59*pixelWidth:.34+.51*pixelWidth;
  float rim=1.-smoothstep(.91,1.10,abs(x));
  vec2 depth=lipLine.w>0.?vec2(-41.,-5.):vec2(-33.,-8.);
  float region=eyeDetail*rim*smoothstep(-52.,depth.x,faceMM.z)*(1.-smoothstep(depth.y,0.,faceMM.z));
  if(lipLine.w>0.){
    // Distances in the undeformed scan. Roll a narrow lid margin into a
    // much broader orbital fold. Its crest follows the moving lash line.
    float top=orbit.y-upper, bottom=lower-orbit.y;
    float margin=max(top,bottom);
    float upperSide=smoothstep(-1.4,1.4,top-bottom);
    float tissue=eyeDetail*(1.-smoothstep(.89,1.52,abs(x)))
      *(1.-smoothstep(11.,20.,abs(orbit.y)))*smoothstep(-52.,-33.,faceMM.z)
      *(1.-smoothstep(-6.,0.,faceMM.z));
    float fold=margin-mix(3.9,3.1,upperSide)-2.6*closeLid*upperSide;
    float roll=clamp((margin-.92)*.45,-.34,.36)*(1.-smoothstep(1.1,3.2,margin));
    float furrow=(1.-smoothstep(.0,1.45+feather,abs(fold)))*upperSide;
    // The lower lid folds just below its tarsal plate. The fold
    // gathers on the outer cheek during a smile and relaxes on blink.
    float gather=bottom-2.73-.82*arch+.43*x+.64*muscles.y;
    float under=(1.-smoothstep(.03,1.08+feather,abs(gather)))
      *smoothstep(-.85,.02,x)*(1.-upperSide)*(1.-.85*closeLid);
    float slope=(lids.w-1.9*x-2.*x*mix(mix(-lids.z,lids.y,upperSide),-1.65,closeLid))*side/lids.x;
    float bend=(roll-.18*furrow+.14*under*clamp(gather,-1.,1.))*mix(-1.,1.,upperSide)*rim;
    vec3 curve=vec3(orbit.x*.037+side*.093-slope*bend,orbit.y*.018+bend,1.);
    vec3 lidNormal=normalize(mat3(viewMatrix)*headAxes*curve);
    // Suppress split tangent highlights on the scanned lash fringe without
    // removing the normal-map grain from the surrounding skin.
    normal=normalize(mix(normal,lidNormal,tissue*.93));
    // The photographed lash pigment stays on the same UVs even when
    // the eye closes. Anchor the correction to the open socket so it
    // cannot reappear above a moving lid or pulse during a blink.
    float footprint=min(rest+lids.y*arch-orbit.y,orbit.y-rest+lids.z*arch);
    float lidMask=tissue*smoothstep(-10.,-2.,footprint);
    float inner=1.-smoothstep(.0,.32,abs(x+.91));
    float waterline=(1.-smoothstep(.05,.72+feather,abs(bottom-.28)))
      *(1.-upperSide)*region*(1.-closeLid);
    float ridge=1.-smoothstep(.25,1.57,abs(margin-1.1));
    float layer=(1.-smoothstep(.5,4.,margin))*region;
    float contact=1.-smoothstep(.06,.68+feather,abs(top-.14));
    float fringe=smoothstep(-.92,-.46,x)*(1.-smoothstep(.71,1.,x));
    float lidShadow=(.40+.28*fringe+.06*step(17.,lids.x))*(1.-.25*closeLid);
    vec3 skin=lids.x>17.?vec3(.35,.195,.154):vec3(.408,.213,.133);
    skin*=vec3(1.,.94,.94)+.054*ridge-.115*furrow-.065*inner;
    // Reconstruct only covered skin. Keep the original under-eye colour,
    // crease and brow detail outside the footprint of the scanned eye.
    float covered=region*smoothstep(-4.2,-.32,footprint);
    float lashBand=smoothstep(0.,5.,orbit.y)*(1.-smoothstep(6.,15.,orbit.y+5.*x*x));
    covered=max(covered,tissue*lashBand*.94);
    material.diffuseColor=mix(material.diffuseColor,skin,max(.8*lidMask,covered));
    material.diffuseColor*=1.-lidShadow*region*contact+.054*layer*ridge
      -region*(under*(.074+.13*muscles.y)+.062*furrow);
    // Let the inner corner taper into the moist tissue of the canthus.
    float roots=1.-smoothstep(.10,.81+feather,abs(bottom-.49));
    material.diffuseColor*=1.-.14*roots*region*fineEye*(1.-upperSide)*fringe;
    material.diffuseColor*=vec3(1.)-vec3(.024,.19,.14)*layer*inner;
    material.diffuseColor*=vec3(1.)-vec3(.03,.14,.13)*waterline;
    material.roughness=mix(material.roughness,.57,.74*tissue);
    // Convex tear bead collecting at the inner canthus and lower rim.
    float tearEdge=waterline*(.70+.30*inner);
    float pocket=region*inner*(1.-smoothstep(.25,1.4,abs(margin-.46)))*(1.-closeLid);
    tearEdge=max(tearEdge,.81*pocket);
    float bead=tearEdge*fineEye*(1.-smoothstep(.01,.36,abs(bottom-.18)))
      *(.24+.76*inner+.52*smoothstep(.05,.95,dot(headAxes[0],actorDirection)*x*side+.48));
    float reflected=clamp(dot(headAxes[1],actorDirection),0.,1.);
    reflectedLight.indirectSpecular+=bead*(actorAmbient*.024+actorRadiance*(.024+.093*reflected));
    material.roughness=mix(material.roughness,.22+.048*pixelWidth,tearEdge);
    material.specularColor=mix(material.specularColor,vec3(.027),tearEdge);
    vec3 lipNormal=normalize(mat3(viewMatrix)*headAxes*vec3(orbit.x*.05,.38,1.));
    normal=normalize(mix(normal,lipNormal,.56*tearEdge));
  }else{
    float cover=smoothstep(-1.8,.5,min(rest+lids.y*arch-orbit.y,orbit.y-rest+lids.z*arch));
    float lash=1.-smoothstep(.12,.82+feather,abs(orbit.y-upper));
    vec3 lidHue=vec3(.34,.151,.095)*(.81+.19*smoothstep(seam,upper+2.,orbit.y));
    material.diffuseColor=mix(material.diffuseColor,lidHue,region*cover*closeLid*.92);
    material.diffuseColor*=1.-.66*region*lash;
  }
  float wet=region*smoothstep(-feather,feather,edge)*(1.-smoothstep(.76,.99,closeLid));
  if(wet>.001){
    mat3 basis=mat3(viewMatrix)*headAxes;
    vec3 view=normalize(vViewPosition)*basis;
    vec2 aim=gaze*1000.-vec2(side*convergence,-.56);
    vec2 parallax=vec2(0.);
    vec2 iris=orbit-aim+view.xy*1.05;
    float pupil=pupilRadius;
    vec3 surface=vec3(0.,0.,1.);
    float cap=0.;
    bool adultEye=lipLine.w>0.;
    if(adultEye){
      // In head space the sclera and cornea are intersecting spheres.
      // Rotate the cap centre and the iris plane around the same pivot.
      vec2 tilt=(aim-vec2(0.,.13))/12.8;
      vec3 axis=vec3(tilt,sqrt(1.-dot(tilt,tilt)));
      vec2 offset=orbit-5.65*axis.xy;
      float offset2=dot(offset,offset);
      float height=sqrt(max(1.,8.55*8.55-offset2));
      vec3 film=normalize(vec3(offset,height));
      vec3 globe=normalize(vec3(orbit,sqrt(max(18.,13.25*13.25-dot(orbit,orbit)))));
      vec3 hit=vec3(orbit,height+5.65*axis.z);
      float axial=dot(hit,axis);
      float radial2=max(0.,dot(hit,hit)-axial*axial);
      cap=(1.-smoothstep(28.,54.,radial2))*(1.-smoothstep(51.,72.,offset2));
      surface=normalize(mix(globe,film,cap));
      // Trace through the wet cornea into aqueous humour (n = 1.336).
      // Resolve in a rotation-minimizing tangent frame on the iris plane,
      // 3.15 mm behind the apex. The limbus masks grazing rays.
      vec3 beam=refract(-view,film,1./1.336);
      parallax=beam.xy-axis.xy*((beam.z+dot(beam,axis))/(1.+axis.z));
      vec3 plane=hit+beam*(max(0.,axial-11.05)/max(.34,-dot(beam,axis)))-11.05*axis;
      iris=plane.xy-plane.z*axis.xy/(1.+axis.z);
    }else{
      pupil=.495-.133*smoothstep(.18,1.7,dot(actorAmbient+.33*actorRadiance+.55*sunTint,vec3(.2126,.7152,.0722)));
    }
    float r=length(iris)/irisTint.a;
    float aa=(adultEye?.135+.53*pixelWidth:feather)/irisTint.a;
    vec3 pigment=vec3(0.);
    if(adultEye && r<1.05+aa){
      // The annulus stretches with the pupil. Sample in polar coordinates
      // with an explicit footprint so the angle seam never changes mip.
      float t=clamp((r-pupil)/(1.-pupil),0.,1.);
      float seed=side*.187+lids.y*.367;
      float collar=0.;
      vec2 fibre=vec2(0.);
      if(fineEye>0.){
        float angle=atan(iris.y,iris.x+.0001);
        float u=angle*.15915494+seed;
        float wave=sin(13.*angle+seed+2.1*t);
        float drift=.004*t*wave+.002*sin(23.*angle-4.*t);
        float lod=max(.0,log2(12.*pixelWidth/max(.34,r)));
        vec2 pattern=textureLod(eyePigment,vec2(u+drift,.018+.964*t),lod).rg;
        fibre=(pattern-.5)*fineEye;
        float ring=t-.28-.054*wave-.14*fibre.y;
        collar=fineEye*exp(-101.*ring*ring);
      }
      // Softer translucent outer rim, denser pigment at the pupil.
      float rimShade=1.-.77*smoothstep(.78,1.01,r+.055*fibre.y);
      pigment=irisTint.rgb*rimShade*(1.06+2.42*fibre.x+.27*collar);
      pigment+=vec3(.042,.025,.004)*collar*(1.+1.91*fibre.y);
      pigment+=vec3(.025,.008,-.019)*fibre.y;
      pigment*=.44+.56*smoothstep(.0,.18,t);
      // Dark pupillary ruff at the front of the aperture. The inner
      // wall is visible on the far side when viewed obliquely.
      float bore=length(iris+parallax*.43)/irisTint.a;
      float opening=smoothstep(pupil-aa,pupil+aa,r);
      vec3 core=mix(vec3(.0014,.0021,.0033),vec3(.012,.009,.006),smoothstep(pupil-aa,pupil+aa,bore));
      pigment=mix(core,max(pigment,vec3(.002)),opening);
    }else if(!adultEye){
      float angle=atan(iris.y,iris.x+.0001);
      float fibres=sin(39.*angle+sin(11.*angle+3.*r))*sin(19.*angle-1.8*r)+.58*sin(13.*angle+4.*r);
      float ring=exp(-65.*(r-.57)*(r-.57));
      pigment=irisTint.rgb*(1.+.29*fibres*(1.-smoothstep(.25,1.1,pixelWidth))+.42*ring);
      pigment*=1.-.68*smoothstep(.74,.98,r);
      pigment=mix(vec3(.004,.003,.003),pigment,smoothstep(pupil-aa,pupil+aa,r));
    }
    vec3 white=mix(vec3(.395,.345,.319),vec3(.22,.093,.074),smoothstep(.38,1.,abs(x)));
    float duct=0.;
    if(adultEye){
      duct=1.-smoothstep(.02,.20,abs(x+.91));
      // Warm tissue under the translucent sclera. Vessels travel with
      // the globe, thinning toward the limbus, clear of the iris.
      vec2 globeUV=orbit-aim;
      float spread=smoothstep(5.,14.,abs(globeUV.x));
      white*=vec3(1.18,1.21,1.24);
      white+=vec3(.049,.021,.012)*spread;
      if(fineEye>0. && spread>0.){
        vec2 uv=vec2(clamp((17.5-abs(globeUV.x))*.068,.012,.98),
          globeUV.y*.073+side*.233+lids.y*.19);
        vec2 veins=textureLod(eyePigment,uv,max(.0,log2(7.*pixelWidth))).ba;
        float vessel=globeUV.x>0.?veins.x:veins.y;
        white*=1.-vec3(.041,.47,.43)*vessel*fineEye*spread;
      }
      // Raised caruncle and the shallow crease on the globe side.
      float fold=1.-smoothstep(.008,.049+.029*pixelWidth,abs(x+.796+.019*orbit.y));
      float pad=duct*smoothstep(.03,1.36,edge)*fineEye;
      white=mix(white,vec3(.54,.183,.148),duct);
      white*=1.+.24*pad-.24*fold*duct;
      surface=normalize(surface+vec3(.47*side,.32,.25)*pad);
      white*=1.-.13*(1.-smoothstep(1.,1.24,r));
    }
    float limbus=adultEye?.062+.036*fineEye:0.;
    vec3 albedo=mix(pigment,white,smoothstep(.99-aa-limbus,1.+aa+.42*limbus,r));
    // The upper lash line casts a wider shadow than the lower lid.
    float shadow=(.33+.67*smoothstep(.0,5.,upper-orbit.y))*(.49+.51*smoothstep(.0,2.25,edge));
    if(adultEye){
      float shade=upper-orbit.y;
      shadow=(.56+.44*smoothstep(.0,4.6,shade))*(.46+.54*smoothstep(.0,1.74,edge))
        *(.81+.19*smoothstep(.03,.39,arch));
      vec3 key=actorDirection*headAxes;
      shadow*=1.-.32*(1.-smoothstep(.0,.82+.87*max(0.,key.y),shade));
      shadow*=.95+.05*smoothstep(.0,2.,edge-.49*key.x*side*x);
    }
    material.diffuseColor=mix(material.diffuseColor,albedo*shadow,wet);
    if(!adultEye){
      vec2 curve=orbit/14.6+iris*(.074*(1.-smoothstep(.48,1.26,r)));
      surface=normalize(vec3(curve,sqrt(max(.13,1.-dot(curve,curve)))));
    }
    vec3 cornea=basis*surface;
    normal=normalize(mix(normal,cornea,wet));
    // Dielectric tear film. Widen highlights as the whole eye becomes
    // subpixel and use the same shadowed key as the face.
    material.specularColor=mix(material.specularColor,vec3(.021)*(.63+.37*shadow),wet);
    material.roughness=mix(material.roughness,.225+.087*pixelWidth,wet);
    vec3 reflection=reflect(-normalize(vViewPosition),cornea);
    if(adultEye){
      float water=1.-smoothstep(.07,.53+.47*pixelWidth,orbit.y-lower);
      float tear=max(water,duct)*(1.-smoothstep(.42,1.94,pixelWidth));
      material.roughness=mix(material.roughness,.242-.075*cap+.094*pixelWidth-.041*tear,wet);
      vec3 worldRay=reflection*mat3(viewMatrix);
      float grazing=1.-clamp(dot(surface,view),0.,1.);
      float filmF=.0205+.9795*grazing*grazing*grazing*grazing*grazing;
      vec3 roomImage=actorAmbient*.32;
      if(fineEye>0.){
        vec3 sky=min(textureLod(eyeSky,worldRay,1.25+2.15*pixelWidth).rgb,vec3(2.))*eyeDay;
        roomImage=mix(roomImage,eyeImage(actorWorld,worldRay,pixelWidth,sky),fineEye);
      }
      // Mask grazing reflections under the lids. The face shader supplies
      // the actual shadowed solar and local specular lobes exactly once.
      reflectedLight.indirectSpecular+=roomImage*(wet*sqrt(shadow)*min(filmF,.13)*(.57+.54*cap+.69*tear));
    }
    // Low-frequency sky and room reflection. Use the guest's incident
    // irradiance and the reflected elevation, including dim rooms.
    float sky=smoothstep(-.15,.8,dot(reflection,viewMatrix[1].xyz));
    reflectedLight.indirectSpecular+=actorAmbient*(wet*shadow*(.0012+.0076*sky));
  }
}
`
function speechMaterial(mesh, i, textures) {
  mesh.material.side=T.FrontSide
  const voice = new T.Vector4(0,0,0,0)
  voice.press = { value: 0 }
  voice.art = new T.Vector4(0,0,0,0)
  voice.seconds = 0
  voice.mandible = -1
  // Corner asymmetry, inner brow lift, cheek load and oral tension.
  const nuance=mesh.userData.nuance=new T.Vector4()
  const muscles=mesh.userData.muscles=new T.Vector4(0,0,0,0)
  // Centre height, Cupid's bow, corner drop and adult half-width, in mm.
  const mouth=mesh.userData.mouth
  const lipLine=mouth?.line || new T.Vector4(0,0,1.8,0)
  const affect=mesh.userData.affect={value:new T.Vector3()}
  const gaze = mesh.userData.gaze = { value: new T.Vector2() }
  const blink = mesh.userData.blink = { value: 0 }
  const expression = mesh.userData.expression = { value: new T.Vector4(0,0,0,1) }
  const material = mesh.material
  const shade = material.onBeforeCompile
  // Both adult GLBs pack roughness and metalness into one texture.
  // Reuse the identical UV transform and texture fetch on the guest.
  const {map,normalMap,roughnessMap,metalnessMap}=material
  const packed=map && roughnessMap && metalnessMap && normalMap &&
    roughnessMap.source===metalnessMap.source &&
    [normalMap,roughnessMap,metalnessMap].every(t=>t.channel===map.channel &&
      t.offset.equals(map.offset) && t.repeat.equals(map.repeat) &&
      t.center.equals(map.center) && t.rotation===map.rotation)
  // GLTFLoader binds these uniformly scaled scans with an identity bind.
  // Their bone palette already transforms positions to world space.
  const direct=mesh.bindMode===T.AttachedBindMode && mesh.bindMatrix.equals(new T.Matrix4()) &&
    mesh.scale.x===mesh.scale.y && mesh.scale.y===mesh.scale.z && !mesh.geometry.attributes.tangent
  if(mesh.geometry.hasAttribute('scanPosition'))material.defines.GUEST_GROOM=1
  material.userData.worldSkin=direct
  material.customProgramCacheKey=()=>(packed?'guest-packed':'guest-standard')+(direct?'-world':'')
  const origin = new T.Vector3(0,mouthHeight[i],mouthDepth[i]).sub(mesh.position)
  // Half width, hinge elevation, setback, maximum opening in radians.
  const rig = [new T.Vector4(.032,.033,.099,.076),new T.Vector4(.032,.029,.091,.073),
    new T.Vector4(.023,.026,.083,.074)][i]
  const sockets = [new T.Vector4(-36.6,67.9,36.2,68.6),new T.Vector4(-36.5,66.6,37.1,67.1),
    new T.Vector4(-42,81.4,42,81.3)][i]
  // Half-width, upper and lower excursion, canthus slope.
  const lids = [new T.Vector4(16.1,5.05,4.7,-.55),new T.Vector4(17.8,6.1,5.35,1.36),
    new T.Vector4(17.65,5.15,4.62,1.1)][i]
  const iris = [new T.Vector4(.055,.102,.146,6.04),new T.Vector4(.047,.118,.183,6.12),
    new T.Vector4(.043,.027,.018,7.69)][i]
  const lidFollow=mesh.userData.lidFollow={value:0}
  const pupilRadius=mesh.userData.pupilRadius={value:.38}
  const headAxes = mesh.userData.headAxes = new T.Matrix3()
  const convergence = mesh.userData.convergence = {value:0}
  if(i<2 && mouth){
    const head=mesh.skeleton.bones.find(b=>b.name==='Head')
    attachLashes(mesh,head,origin,sockets,lids,U)
  }
  const pose={
    speech:{value:voice}, press:voice.press, expression, gaze, blink,
    mouthIds:{value:mouth?.ids||new T.Vector2()},hinge:{value:mouth?.hinge||new T.Vector4()},
    aperture:{value:mouth?.aperture||new T.Vector4()},
    lipSweep:{value:mouth?.sweep||new T.Vector2()},
    lipLine:{value:lipLine}, nuance:{value:nuance}, muscles:{value:muscles}, articulation:{value:voice.art},
    lips:{value:origin}, unitScale:{value:mesh.scale.x}, faceRig:{value:rig},affect,
    sockets:{value:sockets}, lids:{value:lids}, irisTint:{value:iris},headAxes:{value:headAxes},convergence,
    lidFollow
  }
  if(i<2 && direct && mesh.geometry.hasAttribute('scanPosition'))
    attachGroom(mesh,i===1,U,pose,faceUniforms,faceMotion)
  material.onBeforeCompile = shader => {
    shade(shader)
    Object.assign(shader.uniforms,pose,{
      eyePigment:{value:eyeAtlas()},
      skinPatch:{value:textures.patch},follicles:{value:textures.fibres},skinRegions:{value:textures.regions},
      eyeLights:U.roomLights,eyeDay:U.skyRatio,
      eyeTime:U.tm,eyeHearth:U.fire2,pupilRadius,eyeSky:U.envMapLocal || {value:null}
    })
    // Most face vertices belong entirely to the head. Omit zero-weight
    // fetches and share the normal chunk's blended matrix with position.
    // Keep the original bind matrices and all non-zero hair/neck weights.
    shader.vertexShader = faceUniforms + shader.vertexShader
      .replace('#include <skinbase_vertex>', '')
      .replace('#include <skinnormal_vertex>', `
#ifdef USE_SKINNING
  mat4 skinMatrix=getBoneMatrix(skinIndex.x)*skinWeight.x;
  if(skinWeight.y>0.)skinMatrix+=getBoneMatrix(skinIndex.y)*skinWeight.y;
  if(skinWeight.z>0.)skinMatrix+=getBoneMatrix(skinIndex.z)*skinWeight.z;
  if(skinWeight.w>0.)skinMatrix+=getBoneMatrix(skinIndex.w)*skinWeight.w;
  ${direct?'':'skinMatrix=bindMatrixInverse*skinMatrix*bindMatrix;'}
  #ifdef GUEST_GROOM
    // The two attributes alias unused 16-bit alignment lanes. The transverse
    // coordinate stays in bind space while the tangent bends with the locks.
    strandFrame=vec4(0.);
    float groomU=scanPosition.w;
    if(groomU>1.){
      int code=int(round(scanNormal.w*32767.))&65535;
      vec2 pair=vec2(code&63,(code>>6)&63)/31.5-1.;
      vec3 t=vec3(pair,1.-abs(pair.x)-abs(pair.y));
      if(t.z<0.)t.xy=(1.-abs(t.yx))*sign(t.xy);
      vec3 flow=mat3(skinMatrix)*t;
      ${direct?'':'flow=mat3(modelMatrix)*flow;'}
      strandFrame.xyz=normalize(flow)*(float(code>>12)/15.);
      strandFrame.w=groomU/128.;
    }else strandFrame.w=-groomU;
  #endif
  objectNormal=mat3(skinMatrix)*objectNormal;
  #ifdef USE_TANGENT
    objectTangent=mat3(skinMatrix)*objectTangent;
  #endif
#endif
`)
      .replace('#include <skinning_vertex>', `
#ifdef USE_SKINNING
  transformed=(skinMatrix*vec4(transformed,1.)).xyz;
#endif
`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n'+faceMotion)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=faceDelta/unitScale;')
    if(mesh.geometry.hasAttribute('scanPosition')){
      shader.vertexShader=shader.vertexShader.replaceAll("lipLine.w>0.","true")
      shader.fragmentShader=shader.fragmentShader.replaceAll("lipLine.w>0.","true")
      // Fetch xyz and the groom together. The shader compiler can discard
      // the ordinary vec3 inputs while depth and bounds keep using them.
      shader.vertexShader=shader.vertexShader.replace('void main() {', `
        #define position scanPosition.xyz
        #define normal scanNormal.xyz
        void main() {
      `)
    }
    if(direct){
      // Avoid the round trip through the inverse model for every vertex.
      // The normal chunk normalizes away the uniform scale.
      shader.vertexShader=shader.vertexShader
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=mat3(viewMatrix)*objectNormal;')
        .replace('#include <project_vertex>', 'vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;')
    }
    if(packed){
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <uv_pars_fragment>', `#include <uv_pars_fragment>
#define vNormalMapUv vMapUv
#define vRoughnessMapUv vMapUv
`)
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*texelRoughness.b;')
    }
    shader.fragmentShader = eyeUniforms+'varying float crease;\n'+shader.fragmentShader
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n'+eyeMaterial+mouthMaterial)
      .replace(
      '#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=1.-crease;'+skinWrap)
  }
  return voice
}

// Smile and inner brow bias by recording. Emotion follows phrase emphasis
// and releases independently of the faster phonetic articulation.
const moods = [
  [.65,.52],[.68,.46],[.28,.34],[.32,.24],[.18,.53],[.72,.3],[.64,.24],[-.56,-.41],
  [.71,.41],[.54,.44],[.69,.39],[-.19,.47],[.21,.37],[.54,.42],[.6,.36],[.29,.28],
  [-.26,.91],[-.15,.4],null,null,[-.17,.92],[.83,.76],null,[-.38,.73],[.78,.61],
  [.24,.38],[.15,.44],[-.91,-.84],[-.87,-.88],[-.44,.31],[-.9,-.78],[-.64,-.53],
  [.56,.27],[-.22,.43],[.31,.57],[-.87,-.72],[-.18,.39],[.79,.63],[-.98,-.95]
]
// Personal timing is independent of the random sequence used for food,
// navigation and scripted events. A new session starts fresh.
function eyeRandom(g) {
  g.eyeSeed=(Math.imul(g.eyeSeed,1664525)+1013904223)>>>0
  return g.eyeSeed/4294967296
}
const eyeFrame=new T.Matrix4(),eyeRay=new T.Vector3()
const instrument=world(3.92,1.21,-.86)
function faceTarget(out,other){
  if(other.eyeTime!=null && clock-other.eyeTime<.14)return out.copy(other.eyePosition)
  out.copy(other.p).applyMatrix4(cabinFrame)
  const isBoy=other.i===2
  out.y+=other.santa ? (other.action===2?.87:1.53) :
    (isBoy?1.21:other.i?1.52:1.61)-(other.settle||0)*(isBoy?.14:.32)
  return out
}

// Social cues use the simulation clock and a guest-local sequence. No
// callbacks or changes to the random streams behind meals and navigation.
function socialState(i){
  return {seed:381752+i*51799, object:new T.Vector3(), check:0, near:false,
    notice:0, objectUntil:0, until:0, cooldown:0, curiosity:0,
    // Give quiet table activity a separate stream from food, speech and navigation.
    rest:{seed:i?19453:91029,line:null,look:null,previous:null,until:0,since:0,seen:0,last:-10,
      replyAt:0,sharedAt:-10,soften:0,arch:0,ease:0,tilt:0,aside:0,nextLook:0},
    table:{line:null,gestureLag:0,food:0,wine:0,pours:0,plated:false,ackPending:false,served:-10,thankedFor:null,
      subject:null,checked:null,checkedAt:-10,thanks:0,strain:0,offer:0,lift:0,delight:0},
    heard:null, peak:0, responseAt:-10, nextResponse:0, answer:0, warmth:0,
    asideAt:-10, nextAside:0, aside:0, direction:1, quiet:0, phrase:0,
    nextIdle:0, idleAt:-10, idle:0, reaction:0, mirth:0, arch:0, halfSmile:0,
    upset:0, shock:0, checking:false, sawPlayer:false, seek:0, gesture:0, accent:0, trail:0}
}
function socialRand(s){
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
  return s.seed/4294967296
}

// Test room dividers only on entering personal space or using an object.
// Both endpoints are in world coordinates. Low tables don't block sight.
const sightA=new T.Vector3(),sightB=new T.Vector3()
function canNotice(g,target){
  const a=sightA.copy(g.eyePosition).applyMatrix4(toCabin)
  const b=sightB.copy(target).applyMatrix4(toCabin)
  const dx=b.x-a.x,dz=b.z-a.z
  const r=dx*dx+dz*dz
  if(r>8.41 || r<.01 || abs(b.y-a.y)>1.18 ||
     dx*sin(g.yaw)+dz*cos(g.yaw)<.12*Math.sqrt(r))return false
  for(const o of obstacles){
    if(o.hi<min(a.y,b.y) || o.low>max(a.y,b.y) || o.hi-o.low<1.2 ||
       max(o.w,o.d)<.4 || (abs(a.x-o.x)<o.w && abs(a.z-o.z)<o.d))continue
    const u=(o.x-a.x)/(dx||1e-7),v=(o.z-a.z)/(dz||1e-7)
    const w=o.w/abs(dx||1e-7),d=o.d/abs(dz||1e-7)
    if(max(.04,u-w,v-d)<min(.94,u+w,v+d))return false
  }
  return true
}
function acknowledge(g,object){
  const s=g.social
  s.notice=clock+.085+.15*socialRand(s)
  if(object)s.object.copy(object)
  s.objectUntil=s.notice+(object?.38+.19*socialRand(s):0)
  s.until=s.objectUntil+.53+.52*socialRand(s)
  s.cooldown=s.until+1.25+1.7*socialRand(s)
}
// The interaction prompt already knows the selected prop's world centre.
export function noticeUse(hit){
  if(!guests || !hit?.w)return
  for(let i=0;i<2;i++){
    const g=guests[i]
    if(!g.active || g.gone || g.watch || g.farewell || g.talking!=null ||
      g.eyeTime==null || clock-g.eyeTime>.2 || clock<g.social.objectUntil+.45)continue
    if(canNotice(g,hit) && g.eyePosition.distanceToSquared(camera.position)<10)
      acknowledge(g,hit)
  }
}

// All beats are offsets into the existing voice recordings. Keep the
// intention between lines even when the actor is outside the frustum.
function argument(g,man,dt){
  const s=g.social
  const id=man.talking,sec=man.voice.seconds
  // If the line is interrupted and departure never starts, release the
  // transient pose. Only the actual departure carries tension forward.
  if(id!==27 && !g.farewell && dialogueStage<12){
    const fade=Math.exp(-dt*10)
    s.upset*=fade
    s.shock*=fade
    s.seek*=fade
    s.accent*=fade
    s.trail*=fade
    s.gesture*=fade
    s.checking=false
    if(s.upset<.0001)s.upset=s.shock=s.seek=s.accent=s.trail=s.gesture=0
    return
  }
  // Follow the audio clock through the stressed opening and final shout.
  const shout=id===38
  const emphasis=shout ? sm(0,.18,sec)*(1-sm(3.65,4.18,sec)) : 0
  if(shout || s.retort){
    s.retort=T.MathUtils.damp(s.retort||0,emphasis*(.66+.34*man.voice.art.w),12,dt)
    if(!shout && s.retort<.001)s.retort=0
  }
  const startled=shout && g.i ? sm(.05,.23,sec)*(1-sm(.38,1.08,sec)) : id===27 ? sm(.04,.32,sec)*(1-sm(.5,1.09,sec)) : 0
  const weight=man.voice.art.w
  const protest=shout ? .99 : id===27 ? sm(.67,1.13,sec)*(.48+.26*sm(2.87,3.46,sec)) :
    id===28 ? .8+.12*sm(1.78,2.38,sec) : id===30 ? .91 : .58
  // Her intake of breath follows his outburst. Concern lingers through
  // the walk, then softens for the apology before the final reprimand.
  const apology=g.talking===36
  const worry=apology ? .25+.47*sm(6.06,8.54,g.voice.seconds) :
    .38+.38*protest+.17*weight
  s.upset=T.MathUtils.damp(s.upset,g.i?worry:min(1,protest+.23*weight),g.i?4.1:6.3,dt)
  s.shock=T.MathUtils.damp(s.shock,startled,g.i?6:12,dt)
  // Two short glances for reassurance, only with a clear sight line.
  if(g.i){
    const glance=id===27 ? sec>1.68 && sec<2.31 : id===28 && sec>2.18 && sec<2.94
    if(glance && !s.checking)s.sawPlayer=canNotice(g,camera.position)
    s.checking=glance
    s.seek=T.MathUtils.damp(s.seek,glance && s.sawPlayer?1:0,12,dt)
    return
  }
  // A stressed word initiates the hand lift. Release before pushing off
  // the chair. The walking gesture below has no effect on the foot solve.
  const hit=id===27 ? sm(.88,1.38,sec)*(1-sm(1.51,2,sec))+
      sm(3.12,3.48,sec)*(1-sm(3.76,4.3,sec)) :
    id===28 ? sm(.03,.38,sec)*(1-sm(.58,1.2,sec)) : 0
  s.gesture=T.MathUtils.damp(s.gesture,hit*(.65+.35*weight),13,dt)
  s.accent=T.MathUtils.damp(s.accent,weight*protest,11,dt)
  s.trail=T.MathUtils.damp(s.trail,s.accent,4,dt)
}

function argumentPose(g,stairs){
  const s=g.social,load=s.upset
  const still=stairs?.23:1
  if(s.retort){
    const force=s.retort*still
    const other=guests[1-g.i].p
    const angle=wrap(atan2(other.x-g.p.x,other.z-g.p.z)-g.yaw)
    const side=clamp(angle,-.88,.88)*(1-sm(2.18,PI,abs(angle)))
    if(g.i){
      g.head.rotateY(.56*force*side)
      g.chest.rotateY(.24*force*side)
      g.spine.rotateX(-.085*force)
    }else{
      g.chest.rotateY(.27*force*side*(1-sm(1.48,2.5,g.voice.seconds)))
      g.head.rotateX(.13*force+.22*(s.accent-s.trail))
      g.spine.rotateX(.081*force)
    }
    for(let j=0;j<2;j++){
      const arm=g.performArms[j],sign=j?-1:1
      const lift=force*(g.i?.42+.4*s.shock:j?.58:1)
      arm[0].parent.rotateZ(sign*.18*force)
      arm[0].rotateZ(sign*.21*lift)
      arm[1].rotateZ(sign*.82*lift)
      if(g.i)articulateHand(g,j,lift,.18,.7)
    }
  }
  const breath=sin(clock*2.73+.31*sin(clock*1.17))
  if(g.i){
    const recoil=still*(.084*s.shock+.03*load)
    g.chest.rotateX(-recoil)
    g.head.rotateZ(.048*load-.089*s.seek)
    g.neck.rotateX(.039*load-.057*s.shock)
    return
  }
  const thrust=still*(s.accent-s.trail)
  g.chest.rotateX(.089*thrust-.028*load*breath)
  g.head.rotateX(.16*thrust-.095*s.shock)
  g.head.rotateY(.055*still*s.trail)
  for(let j=0;j<2;j++){
    const arm=g.performArms[j]
    arm[0].parent.rotateX(.074*load*(1-.39*breath))
    if(g.leaving && !stairs){
      // Brace the elbows and tighten the hands through the last retort.
      arm[1].rotateX(-.12*load-(j?.18:.055)*s.accent)
      articulateHand(g,j,load,.39+.31*s.accent,.04)
    }
  }
}

function socialPose(g,partner,dt,t,stairs,d){
  const s=g.social,now=clock
  const available=!g.watch && !stairs && !g.farewell && !g.tap && !g.rising && g.awe<.04
  const close=g.body.visible && g.eyeTime!=null && now-g.eyeTime<.2
  if(available && close && now>=s.check){
    s.check=now+.106+.07*socialRand(s)
    const r=g.eyePosition.distanceToSquared(camera.position)
    if(r>7.84)s.near=false
    else if(r<5.06 && !s.near && now>=s.cooldown && g.talking==null &&
            partner.talking==null && canNotice(g,camera.position)){
      s.near=true
      acknowledge(g,null)
    }
  }
  const speaking=g.talking!=null
  const listening=!speaking && partner.active && !partner.gone && partner.talking!=null &&
    abs(partner.p.y-g.p.y)<.85 && distance(partner.p,g.p)<4 && (!g.watch || g.farewell)
  const id=listening?partner.talking:null
  const strength=listening?max(partner.voice.art.w,partner.voice.y*.77):0
  if(s.heard!==id){
    s.heard=id
    s.peak=0
    if(listening)s.nextResponse=now+.13+.17*socialRand(s)
  }
  // Respond just after a stressed syllable rolls off. Pick up the
  // intonation but let the listener hold the reaction past the last word.
  if(listening){
    if(now>=s.nextResponse && s.peak>.24 && strength<s.peak*.72){
      s.responseAt=now+.07+.12*socialRand(s)
      s.answer=(g.i?.72:.56)+.28*socialRand(s)
      s.nextResponse=now+1.08+socialRand(s)*1.25
    }
    s.peak=max(strength,s.peak*Math.exp(-dt*2.6))
  }
  const elapsed=now-s.responseAt
  const nod=s.answer*sm(0,.175,elapsed)*(1-sm(.185,.52,elapsed))
  const recovery=s.answer*sm(.32,.53,elapsed)*(1-sm(.54,.81,elapsed))
  const mood=moods[id]
  const interest=listening && mood?mood[0]*(.19+.41*strength):0
  s.warmth=T.MathUtils.damp(s.warmth,interest,listening?5.3:2.7,dt)
  const voice=g.voice
  const voiced=speaking && max(voice.art.w,voice.x,voice.z,voice.press.value)>.09
  s.quiet=speaking && !voiced?s.quiet+dt:0
  s.phrase=T.MathUtils.damp(s.phrase,voiced?1:0,voiced?9:3,dt)
  if(now>=s.nextAside){
    s.nextAside=now+1.98+socialRand(s)*2.27
    s.asideAt=now+.28+.68*socialRand(s)
    s.direction=socialRand(s)<.5?-1:1
  }
  const away=now-s.asideAt
  const glance=sm(0,.087,away)*(1-sm(.24,.48,away))
  const pause=sm(.075,.23,s.quiet)*(1-sm(.32,.62,s.quiet))
  const noticing=available && !speaking && !listening && now>s.notice && now<s.until
  s.curiosity=T.MathUtils.damp(s.curiosity,noticing?1:0,noticing?9:4.8,dt)
  s.aside=T.MathUtils.damp(s.aside,available && !noticing ? max(glance,pause*.82):0,21,dt)
  if(now>=s.nextIdle){
    s.idleAt=now+.44+socialRand(s)*1.5
    s.nextIdle=s.idleAt+2.3+socialRand(s)*3.9
    s.idleSign=socialRand(s)<.63?1:-.55
  }
  const idle=now-s.idleAt
  s.idle=s.idleSign*sm(0,.29,idle)*(1-sm(.43,1.12,idle))
  // A quick unilateral brow cue precedes a slower, uneven smile.
  const open=available && !s.upset && !g.meal?.held
  const light=open ? max(0,s.warmth)*nod : 0
  const beat=sm(0,.116,idle)*(1-sm(.17,.42,idle))
  const ease=1-Math.exp(-dt*9)
  s.arch+=((open?s.idleSign*beat*.45:0)+.39*nod-s.arch)*ease
  s.halfSmile+=((open?max(0,s.idle)*(.14+.15*max(0,s.direction)):0)+.33*light-s.halfSmile)*ease
  s.mirth+=(sm(.021,.24,light)*(g.i?.91:.63)-s.mirth)*(1-Math.exp(-dt*(light?10:3.8)))
  const load=(g.meal?.held || stairs || g.tap) ? .16 : g.gait>.5 ? .55 : 1
  const weight=load*(1-sm(5.2,9.2,d))
  const dip=(nod-.27*recovery)*weight
  g.head.rotateX((g.i?.072:.058)*dip+.027*s.aside*weight)
  g.neck.rotateX(.031*dip)
  g.head.rotateZ((g.i?-.029:.022)*(dip+.73*s.curiosity*weight))
  g.chest.rotateX((.026*dip+.022*(g.listen||0)*weight)*t)
  g.chest.rotateY(.013*s.direction*s.aside*t*weight)
  if(s.mirth>.005){
    const chuckle=weight*s.mirth
    g.chest.rotateX(.031*chuckle*sin(23*elapsed))
    g.head.rotateX(-.072*chuckle)
  }
  s.reaction=nod
}

// Record service before dine() consumes the refill flags, including off
// camera. Only a line that reached the audio source counts as a request.
// A glass restored on returning from the patio is not a fresh pour.
function dinnerEvents(g){
  const m=g.meal, a=g.social.table, id=g.talking
  if(a.line!==id){
    a.line=id
    if(id!=null)a.gestureLag=(g.i?.075:0)+.12*socialRand(g.social)
    if(id===12 || id===13)a.food++
    if(id===25 || id===26)a.wine++
  }
  if(!m)return
  const poured=m.pours||0
  const food=m.newFood && !a.plated
  if(food || poured!==a.pours){
    if(food){a.food=0;a.plated=true}
    if(poured!==a.pours){a.wine=0;a.pours=poured}
    if(!m.departed && !g.watch && !g.rising && g.settle===1){
      a.ackPending=true
      a.thankedFor=food?'plate':'glass'
    }
  }
  if(a.ackPending){
    // Finish the mouth contact first. A pour can complete during a bite.
    if(g.rising || m.departed || g.watch)a.ackPending=false
    else if(!m.held && (m.done || m.t>=4.95 || m.t<.16)){
      a.ackPending=false
      a.served=clock
    }
  }
}

// One gaze owner per beat. Eyes acquire a subject before the damped spine
// and neck turn. Reuse the same table frame as the cutlery and wine IK.
function dinnerPose(g,other,dt,d){
  const s=g.social,a=s.table,m=g.meal,id=g.talking
  a.subject=null
  const seated=g.settle>.77 && !g.lounge && !g.rising && !g.farewell &&
    (!g.watch || g.watch==='return') && !m?.departed && !s.upset
  if(!seated){
    a.thanks=a.strain=a.offer=a.lift=a.delight=0
    return
  }
  const line=id??other.talking
  const asking=id===12 || id===13, wine=id===25 || id===26
  const age=clock-a.served
  // The last cutlery return and chair approach can lead the first line.
  const lastBite=m && !m.secondPlate && m.food===4 && !m.sip && m.t>=5.13 && !m.paused
  const reseating=m?.wineOnly && g.settle<1 && guestGlassEmpty(g.i) && !wineExhausted()
  if(line==null && age>=1.87 && !lastBite && !reseating && !(clock<m?.checkUntil) &&
     a.food<2 && a.wine<2 && a.strain+a.offer+a.lift+a.delight<.001){
    a.thanks=a.strain=a.offer=a.lift=a.delight=0
    return
  }
  const free=!m || m.done || m.paused || m.t<0
  const available=free && !m?.held
  const speaker=id!=null, listener=!speaker && line!=null
  const voice=speaker?g.voice:other.voice
  const sec=voice.seconds
  const stress=line!=null?max(voice.art.w,.72*voice.y):0
  const side=g.i?1:-1
  const thanks=sm(.035,.31,age)*(1-sm(.82,1.87,age))
  a.thanks=thanks
  const waiting=max(a.food,a.wine)
  const pressure=clamp(((asking?a.food:wine?a.wine:waiting)-1)*.36)
  const tension=pressure*(asking||wine?.68+.32*stress:available && line==null?.35:0)
  a.strain=T.MathUtils.damp(a.strain,tension*(1-thanks),thanks?9:3.7,dt)
  // Follow the phrasing of the recordings. Let the listener catch the
  // punchline a little later, and hold their smile into the next turn.
  const phrase=sec-(listener?(g.i?.19:.24):0)
  const savor=line===2?sm(1.52,1.97,phrase):
    line===5 || line===13?1-sm(1.43,1.94,phrase):
    line===8?sm(.22,.73,phrase):line===9?1-sm(1.96,2.61,phrase):
    line===10?sm(4.12,4.66,phrase):line===25?sm(2.44,2.93,phrase):0
  const pleasure=savor*(listener?.67:.48)*(.38+.62*stress)*(1-pressure)
  a.delight=T.MathUtils.damp(a.delight,pleasure,pleasure>a.delight?7:2.65,dt)
  const question=line===8 || line===12 || line===25 || line===26 ||
    (line===13 && sec>1.72) || (line===6 && sec>1.69) || (line===9 && sec>2.28)
  const lift=(question?.48:line===3?.36:.12)*(stress+.39*max(0,voice.art.z))
  a.lift=T.MathUtils.damp(a.lift,lift*(1-.65*pressure),7,dt)
  // The first requests fire immediately. Anticipate them as cutlery goes
  // down or the chair settles. Later reminders share the scheduler's cue.
  if(!m?.held && (lastBite || reseating || (available && id==null && clock<m?.checkUntil))){
    a.subject=lastBite?'plate':reseating?'glass':m.checkItem
    a.checked=a.subject
    a.checkedAt=clock
  }
  if(age<1.1 && !m?.held && (available || m.t<.52 || m.t>=4.95)){
    a.subject=age<.105?a.thankedFor:'player'
  }else if(available){
    if(asking || wine){
      const item=wine?'glass':'plate'
      const ready=a.checked===item && clock-a.checkedAt<.7
      a.subject=(sec<(ready?.065:.29) || (id===13 && sec>1.38 && sec<1.78))?item:'player'
    }else if(id===5 || id===6 || id===9){
      const pivot=id===9?2.61:id===6?1.86:1.88
      if(sec>pivot-.48 && sec<pivot-.046)a.subject=id===5?'plate':'glass'
      else if(sec>=pivot-.046)a.subject='player'
    }else if(listener && (line===12 || line===13 || line===25 || line===26)){
      if(phrase>1.08 && phrase<1.73)a.subject='player'
    }else if((line===8 || line===10) && phrase>.91 && phrase<1.31)a.subject='plate'
  }
  // Short wrist accents yield to every reach. A nod is still possible
  // during the approach to the next bite, never at lip contact.
  const speaking=available && speaker && (asking || wine || id===2 || id===3 || id===5 || id===6 || id===8 || id===9 || id===10)
  const accentAt=id===9?2.61:id===6?1.86:id===5?1.88:id===13?1.94:0
  const handTime=sec-a.gestureLag
  const beat=sm(.12,.41,handTime)*(1-sm(.78,1.34,handTime))+
    (accentAt?.71*sm(-.08,.26,handTime-accentAt)*(1-sm(.55,.99,handTime-accentAt)):0)
  const emphasis=speaking?beat*(.38+.54*stress+.2*a.strain):0
  a.offer=T.MathUtils.damp(a.offer,emphasis*(1-thanks),emphasis>a.offer?10:6,dt)
  const mobility=m?.held?0:free || m.t>=4.95?1:1-sm(.36,1.08,m.t)
  const weight=(1-sm(5,9.3,d))*sm(.77,.98,g.settle)*mobility
  if(!weight)return
  const nod=sm(.17,.44,age)*(1-sm(.45,.79,age))-.24*sm(.59,.81,age)*(1-sm(.84,1.08,age))
  const dip=weight*((g.i?.136:.109)*nod+.046*a.offer-.023*a.lift)
  g.head.rotateX(.71*dip)
  g.neck.rotateX(.29*dip)
  g.head.rotateZ(side*weight*(.038*thanks+.057*a.lift-.033*a.strain))
  g.chest.rotateX(weight*(.039*a.offer+.026*nod+.024*a.strain))
  g.chest.rotateY(side*weight*(.032*a.offer-.018*a.delight))
}

const quietLooks=['plate','glass','fork','candle','room']
// Use the same chair-relative targets as the hand solver. The glass target
// is the centre of the bowl, not the foot on the tabletop.
function settingPoint(target,m,item){
  if(item==='glass'){
    target.copy(m.glassCenter)
    target.y+=.126
  }
  else if(item==='fork')target.set(.198,.806,m.plateCenter.z-.051)
  else target.copy(m.plateCenter)
  return target.applyMatrix4(m.frame)
}

function clearTableLife(r){
  if(r.last===-10)return
  r.look=r.line=null
  r.replyAt=r.until=r.aside=r.arch=r.soften=r.tilt=r.ease=0
  r.sharedAt=r.last=-10
}

// Short fixations have individual dwell times. One guest can catch the
// other's eye, acknowledge it, then look away first. Neither guest writes
// to the other's pose, or waits for a response to advance the meal.
function tableLife(g,other,dt,d){
  const s=g.social, a=s.table, r=s.rest, m=g.meal
  const partner=other.social.rest
  const seated=g.settle>.93 && !g.rising && !g.lounge && !g.watch && !g.farewell &&
    !m?.departed && !s.upset && !(company?.[3]?.entered && !party.exited) && d<7.5
  if(!seated || !m?.frame)return clearTableLife(r)
  const hand=!m.done && !m.paused && m.t>=-.28 && m.t<4.95
  const speaking=g.talking!=null || other.talking!=null || guests[2].talking!=null
  const busy=hand || a.subject || clock<s.until || clock<g.playerUntil ||
    clock-r.last>.3 || clock<a.served+1.32
  r.last=clock
  if(busy || speaking){
    r.look=null
    r.replyAt=r.until=0
    r.seen=partner.since
  }else{
    const together=other.active && !other.gone && other.settle>.93 && !other.rising &&
      !other.watch && !other.lounge && !other.meal?.departed
    const invited=together && partner.look==='partner' && clock-partner.last<.16
    if(invited && r.seen!==partner.since){
      r.seen=partner.since
      if(r.look!=='partner' && clock-r.sharedAt>3.8 && clock-partner.sharedAt>3.8 && socialRand(r)<(g.i?.82:.64))
        r.replyAt=clock+.16+.19*socialRand(r)
    }
    if(!invited)r.replyAt=0
    const reply=r.replyAt && clock>=r.replyAt
    if(reply || clock>=r.until || (!together && r.look==='partner')){
      const last=r.look
      r.since=clock
      r.replyAt=0
      if(reply || (together && last!=='partner' && socialRand(r)<(g.i?.62:.47))){
        r.look='partner'
        r.until=clock+(reply?.69:.96)+socialRand(r)*(g.i?.84:.67)
      }else{
        let j=Math.floor(socialRand(r)*quietLooks.length)
        if(quietLooks[j]===r.previous)j=(j+1+Math.floor(socialRand(r)*(quietLooks.length-1)))%quietLooks.length
        r.look=r.previous=quietLooks[j]
        r.until=clock+(r.look==='room'?1.13:r.look==='fork'?.49:.69)+.48*socialRand(r)
      }
    }
    if(invited && r.look==='partner' && clock-r.sharedAt>3.8 &&
        clock-max(partner.since,r.since)>.13){
      // A quick brow lift from the responder, a slower returning smile.
      r.sharedAt=clock+(partner.since<r.since?.04:.28)+socialRand(r)*.08
    }
  }
  // Leave the request glances and post-service nod entirely to dinnerPose.
  // In longer exchanges look down briefly, then reacquire the speaker.
  const line=g.talking??other.talking
  r.aside=0
  if(!busy && line!=null && (line===2 || line===3 || line===5 || line===6 || line===8 || line===9 || line===10)){
    if(r.line!==line)r.nextLook=clock+1.15+socialRand(r)*1.45
    if(clock>r.nextLook+.48)r.nextLook=clock+1.96+socialRand(r)*1.85
    const age=clock-r.nextLook
    r.aside=sm(0,.09,age)*(1-sm(.29,.48,age))
  }
  r.line=line
  const age=clock-r.sharedAt
  const warm=(1-a.strain)*(1-.76*g.anger)*(1-sm(4.8,7.5,d))
  const smile=sm(.086,.42,age)*(1-sm(.68,1.44,age))*warm
  const nod=sm(.18,.39,age)*(1-sm(.42,.74,age))*warm
  const arch=sm(0,.12,age)*(1-sm(.19,.48,age))*warm
  const interest=(r.look==='room' || r.look==='candle')?warm:0
  const taste=g.talking==null && !m.paused && !m.done ? m.taste||0 : 0
  r.ease=T.MathUtils.damp(r.ease,taste,taste>r.ease?7:2.3,dt)
  r.soften=T.MathUtils.damp(r.soften,(g.i?.42:.29)*smile+.1*interest,7,dt)
  r.arch=T.MathUtils.damp(r.arch,(g.i?.41:.33)*arch+.12*interest,12,dt)
  r.tilt=T.MathUtils.damp(r.tilt,nod+.35*interest,8,dt)
  if(m.held || nod+r.tilt+r.ease<.001)return
  const freedom=hand?1-sm(-.26,.52,m.t):!m.done && !m.paused && m.t>4 ? sm(4.95,5.44,m.t):1
  const recover=freedom*r.ease
  g.head.rotateZ((g.i?.065:-.042)*r.tilt*freedom)
  g.head.rotateX(freedom*.063*nod-.031*recover)
  g.neck.rotateX(-.015*recover)
  g.chest.rotateX(.019*recover)
}

// The hand solver owns fixation during cutting, lifting and placement.
// Glance over the glass or across the table in the gap between contacts.
// Only adjust the eyes here: the final mouth transform already drives IK.
function mealAttention(g){
  const m=g.meal,s=g.social
  if(m.paused || m.done || m.departed || m.t<-.28 || m.t>=4.95)return
  // Transfer fixation from the server back to the approaching hand
  // before the cutlery or glass leaves the table.
  const age=clock-s.table.served
  // Acquire the handle before the arm leaves the lap. Once moving,
  // follow the glass or fork in the hand solver's final frame.
  if(m.t<.72 && age>=1.1 && !s.table.subject && m.frame){
    if(m.t<0)g.lookPoint.lerp(settingPoint(playerView,m,m.sip?'glass':'fork'),sm(-.28,0,m.t))
    g.focusWeight=max(g.focusWeight,sm(-.28,.08,m.t))
    return
  }
  if(age<1.1 && m.t<.94){
    const w=sm(.05,.18,age)*(1-sm(.36,.94,m.t))*(1-sm(.76,1.1,age))
    g.lookPoint.lerp(camera.position,w)
    g.focusWeight+=(1-g.focusWeight)*w
    return
  }
  const partner=guests[1-g.i]
  const notice=clock>=s.notice && clock<s.until
  const exchange=partner.talking!=null || notice
  // On quieter beats check the other item before the next reach.
  const checkPlace=!exchange && m.rhythm<-.045
  // The last centimetres of travel are too close to focus. Look over
  // the rim or the tines, then check where the utensil is going down.
  const start=(m.sip?2.31:3.02)+.42*m.rhythm
  const end=(m.sip?4.34:4.69)+.75*m.rhythm
  if(m.t<=start || m.t>=end)return
  const gaze=sm(start,start+.20,m.t)*(1-sm(end-.21,end,m.t))
  if(checkPlace){
    settingPoint(playerView,m,m.sip?'plate':'glass')
  }else if(notice && partner.talking==null){
    playerView.copy(clock<s.objectUntil?s.object:camera.position)
  }else faceTarget(playerView,partner)
  g.lookPoint.lerp(playerView,gaze)
  // Relax near convergence as the implement disappears below the nose.
  const overLip=(exchange ? .96 : checkPlace?.52:.83)*(.22+.78*sm(3.44,3.80,m.t))
  g.focusWeight+=(overLip-g.focusWeight)*gaze
}

// First walk through the room. World landmarks stay put if the path planner
// changes lanes. Pick a fresh subject only between fixations, never mid-look.
const sights=[
  world(-2.13,1.86,-5.11), world(.05,1.03,-6.10), // spruce and hearth
  world(2.24,.87,-3.37), world(-6.94,1.04,-4.62), // sofa and decorated table
  world(-21,4.3,-6.2) // distant view through the dining windows
]
const tourOrder=[[1,0,2,5,4,3],[2,0,1,5,3,4]]
function firstLook(g,partner){
  const tour=g.arrival
  if(g.settle>=.28 || g.lounge || g.watch || g.rising || g.leaving){
    tour.done=true
    return 0
  }
  // Check the near corner of the seat as it comes into view during the pivot.
  const near=distance(g.p,g.target)
  if(near<1.09 || g.settle){
    const dx=g.seat.x-g.p.x,dz=g.seat.z+.18-g.p.z
    const side=wrap(atan2(dx,dz)-g.yaw)
    const weight=(1-sm(1.22,1.83,abs(side)))*(1-sm(.09,.26,g.settle))*(1-sm(.51,1.09,near))
    // Acknowledge the other guest across the aisle once the turn
    // has brought them into the forward field of view.
    if(tour.chair && weight<.34 && !(tour.used&32) && partner.active && canNotice(g,faceTarget(playerView,partner))){
      tour.used|=32
      tour.exchange=clock
    }
    if(tour.exchange!=null){
      const age=clock-tour.exchange
      if(age<.52){
        faceTarget(g.lookPoint,partner)
        return sm(0,.08,age)*(1-sm(.32,.52,age))
      }
      return 0
    }
    if(weight){
      g.lookPoint.set(g.seat.x,.62,g.seat.z+.18).applyMatrix4(cabinFrame)
      tour.chair=true
    }
    return weight
  }
  if(clock>=tour.until){
    if(clock<tour.next || g.wait>.14)return 0
    tour.next=clock+.16
    for(const n of tourOrder[g.i]){
      if(tour.used & (1<<n))continue
      if(n===5 && (!partner.active || partner.p.z>0 || distance(g.p,partner.p)>3.8))continue
      const subject=n===5?faceTarget(playerView,partner):sights[n]
      const local=eyeRay.copy(subject).applyMatrix4(toCabin)
      const dx=local.x-g.p.x,dz=local.z-g.p.z
      if(hypot(dx,dz)<.72 || abs(wrap(atan2(dx,dz)-g.yaw))>1.24)continue
      if(n===5 && !canNotice(g,subject))continue
      tour.used|=1<<n
      tour.subject=n
      tour.at=clock
      tour.until=clock+(n===5?.59:g.i?.94:.81)+.085*(n%3)
      tour.next=tour.until+(g.i?.17:.24)
      break
    }
  }
  if(clock>=tour.until)return 0
  const subject=tour.subject===5?faceTarget(playerView,partner):sights[tour.subject]
  const v=eyeRay.copy(subject).applyMatrix4(toCabin)
  const angle=wrap(atan2(v.x-g.p.x,v.z-g.p.z)-g.yaw)
  const gaze=sm(0,.099,clock-tour.at)*(1-sm(tour.until-.19,tour.until,clock))*(1-sm(1.25,1.68,abs(angle)))
  if(gaze)g.lookPoint.copy(subject)
  return gaze
}

// Select one subject per pose. The slower head turn is additive only when
// the scripted turns and meal IK do not already own the neck and shoulders.
function attentionPose(g,dt,t,watching,stairs,dialogueTarget) {
  const i=g.i, id=g.talking, target=g.lookPoint, m=g.meal
  const partner=i<2?guests[1-i]:null
  const santa=company?.[3]
  const social=g.social
  const dining=m && !m.departed && !m.done && !m.paused && m.t>=0 && m.t<4.95
  const inChair=t>.84 && !g.rising
  const conversing=partner && (id!=null || partner.talking!=null || m?.conversing)
  let follow=0, weight=1, pitch=0, yaw=0
  let exploring=0
  if (g.tap || g.watch==='speaker' || (i===0 && g.watch==='watch' && party.dancing() && party.interventionIn<1.15)) {
    target.copy(instrument)
    // A brief look at the dancers as he passes them, then commit to
    // the switch. Keep one gaze owner even during his spoken line.
    if(g.marchAt!=null && !g.tap){
      const age=clock-g.marchAt
      const glare=sm(.12,.36,age)*(1-sm(.52,.84,age))
      if(glare)target.lerp(faceTarget(playerView,guests[1]),.96*glare)
    }
    follow=g.tap?.92:.79
  } else if(i===1 && g.stopAt!=null && g.watch==='watch'){
    target.copy(instrument)
    if(party.stoppedByMan)target.lerp(faceTarget(playerView,partner),sm(.45,.79,clock-g.stopAt))
    follow=.86
  } else if(i===1 && g.social.retort && g.farewell){
    faceTarget(target,partner)
    weight=g.social.retort
  } else if(social?.table.subject && !g.lounge && t>.8 && !g.rising && !g.farewell){
    const subject=social.table.subject
    if(subject==='player'){
      target.copy(camera.position)
      follow=.87
    }else{
      if(m?.frame){
        settingPoint(target,m,subject)
        follow=.76
      }else faceTarget(target,partner)
    }
  } else if(dialogueTarget){
    target.copy(dialogueTarget)
  } else if(g.watch!=='return' && id===24){
    faceTarget(target,guests[2])
  } else if(mountainFace && g.patio && g.discovery!=null && g.p.z>.22){
    target.copy(mountainFace)
    // Interpolate directions, not points at radically different distances.
    if(g.peer>.01){
      const origin=playerView.copy(g.p).applyMatrix4(cabinFrame)
      origin.y+=1.58-.51*t
      const ray=faceTarget(eyeRay,partner).sub(origin).normalize()
      target.sub(origin).normalize().lerp(ray,g.peer).normalize().multiplyScalar(4).add(origin)
    }
    follow=.89
    weight=sm(0,.09,clock-g.discovery)
  } else if(santa && (watching || id===23 || id===20 || id===21 ||
        santa.entered && !santa.leaving && i<2 && !dining && g.watch!=='return')){
    if(santa.eyePosition)target.copy(santa.eyePosition)
    else faceTarget(target,santa)
    follow=watching?.67:inChair?.59:.19
    if(watching && id==null && party.dancing() && g.watchAt!=null){
      // Share a look across the room. The boy picks up her smile a
      // little later. Let their eyes move before the slower neck layer.
      const friend=i===1 ? (guests[2].watch==='watch'?guests[2]:partner) : guests[1]
      if(friend.watch==='watch'){
        const age=clock-max(g.watchAt,friend.watchAt)-(i===2?.26:i===1?.11:0)
        const look=sm(.55,.84,age)*(1-sm(1.35,1.71,age))
        if(look)target.lerp(faceTarget(playerView,friend),look)
      }
    }
  } else if(i===2 && (id===7 || id===34)){
    target.copy(camera.position)
  } else if(i===2 && inChair && clock<(g.playerUntil||0)){
    target.copy(camera.position)
    follow=.67
  } else if(i===2 && inChair && television.position && television.on){
    target.copy(television.position)
    follow=.46
  } else if(partner && !g.watch && id==null && guests[2].talking!=null &&
      !dining && guests[2].active && abs(guests[2].p.y-g.p.y)<1 && distance(g.p,guests[2].p)<4){
    faceTarget(target,guests[2])
    follow=inChair?.68:.41
  } else if(social?.upset && !stairs && !dining && !g.rising && (g.playerFocus||0)<.1 &&
      (partner.talking!=null || inChair) && distance(partner.p,g.p)<4){
    faceTarget(target,partner)
    if(social.seek>.001)target.lerp(camera.position,social.seek)
    follow=inChair?.58:.28
    weight=inChair?1:.7
  } else if(dining){
    // The fork and glass will supply their moving targets after hand IK.
    weight=0
  } else if(conversing && (!g.arrival || g.arrival.done || (g.talking??partner.talking)>1) && !g.watch && abs(partner.p.y-g.p.y)<.8 && distance(partner.p,g.p)<3.7){
    faceTarget(target,partner)
    follow=g.patio || g.playerFocus>.1 ? 0 : inChair?.48:.21
    if(social.rest.aside)target.lerp(sights[3],.83*social.rest.aside)
  } else if(social && !stairs && !g.watch && !g.farewell && !g.rising && id==null &&
      clock>=social.notice && clock<social.until){
    const subject=clock<social.objectUntil?social.object:camera.position
    target.copy(subject)
    weight=sm(0,.065,clock-social.notice)*(1-sm(social.until-.19,social.until,clock))
    follow=inChair?.72:.48
  } else if(g.arrival && !g.arrival.done && (exploring=firstLook(g,partner))){
    weight=exploring
    follow=g.arrival.chair?.74:i?.65:.59
  } else if(inChair && !g.watch && clock<(g.playerUntil||0)){
    target.copy(camera.position)
    follow=.65
  } else if(inChair && !g.watch && !g.lounge && partner && social.rest.look && m?.frame){
    const look=social.rest.look
    if(look==='partner')faceTarget(target,partner)
    else if(look==='room')target.copy(i?sights[4]:sights[0])
    else if(look==='candle')target.copy(sights[3])
    else settingPoint(target,m,look)
    follow=look==='partner'?.52:look==='room'?.68:.79
  } else if(inChair && partner && (!g.lounge || g.glance>.52)){
    faceTarget(target,partner)
    weight=g.lounge?g.glance:.32+.65*g.glance
    follow=g.lounge?.18:.42
  } else {
    weight=0
  }
  if(inChair && !g.watch && !dining && !conversing && clock>=(g.playerCheck||0) &&
    (!social || clock>=social.cooldown)){
    g.playerCheck=clock+4.6+eyeRandom(g)*5.3
    const v=g.body.worldToLocal(playerView.copy(camera.position))
    if(v.z>.32 && abs(v.x)<1.44*v.z && v.lengthSq()<8 && abs(v.y-1.2)<.85 && (!social || canNotice(g,camera.position)))
      g.playerUntil=clock+.64+eyeRandom(g)*.69
  }
  if(follow){
    const v=g.body.worldToLocal(playerView.copy(target))
    const angle=atan2(v.x,v.z)
    // Both deck chairs face out. Share the wider conversational turn
    // with the thorax so a look across the deck doesn't strain the neck.
    const range=g.patio && g.peer>.05 ? 1-sm(1.82,2.32,abs(angle)) : 1-sm(1.3,1.96,abs(angle))
    const gain=follow*weight*range*(g.watch && (id===23 || id===24)?0:1)
    yaw=clamp(angle,-.96,.96)*gain
    pitch=clamp(atan2(v.y-(i===2?1.2-.13*t:1.61-.34*t),max(.36,hypot(v.x,v.z))),-.48,.48)*gain
  }
  if(g.arrival && !g.arrival.finished){
    const a=g.arrival
    a.warm=T.MathUtils.damp(a.warm,a.chair?0:exploring,exploring?6:3.8,dt)
    a.turn=T.MathUtils.damp(a.turn,exploring?yaw:0,3.8,dt)
    if(a.done && a.warm<.001 && abs(a.turn)<.001)a.finished=true
    else{
      g.chest.rotateY(.18*a.turn)
      g.neck.rotateY(-.18*a.turn)
      g.head.rotateZ((i?.043:-.026)*a.warm)
    }
  }
  g.focusWeight=weight
  // Hold the previous orientation for the first part of a saccade.
  const lead=social?.rest.look ? sm(.044,.134,clock-social.rest.since) : 1
  g.scanYaw=T.MathUtils.damp(g.scanYaw,yaw,i===2?6.1:4.9,dt*lead)
  g.scanPitch=T.MathUtils.damp(g.scanPitch,pitch,5.6,dt*lead)
  if(abs(g.scanYaw)+abs(g.scanPitch)>.0005){
    const torso=g.patio && g.awe ? (.14+.18*t+.15*g.peer)*g.scanYaw : g.sway ? .21*g.sway*g.scanYaw : social && !g.watch && !dining && !stairs && !g.patio ? .17*t*g.scanYaw : 0
    g.chest.rotateY(torso)
    g.neck.rotateY(.31*g.scanYaw)
    g.head.rotateY(.69*g.scanYaw-torso)
    g.head.rotateX(-.79*g.scanPitch)
    g.neck.rotateX(-.21*g.scanPitch)
  }
  g.treadFocus=T.MathUtils.damp(g.treadFocus||0,stairs && !weight ? g.gait : 0,7,dt)
  if(g.treadFocus>.001)g.head.rotateX(.095*g.treadFocus)
}

function expressionPose(g,dt,d) {
  const data=g.mesh.userData, face=data.expression.value
  face.w=g.body.visible ? 1-sm(4.6,10.5,d) : 0
  if(!face.w){
    if(data.fibres)data.fibres.visible=false
    if(data.lashes){
      data.lashes.visible=false
      data.lashes.material.uniforms.lag.value=0
    }
    return
  }
  const adult=g.i<2
  const mood=moods[g.talking]
  const energy=g.voice.y
  const art=g.voice.art
  const emphasis=mood ? sm(0,.28,energy)*(.51+.49*energy) : 0
  const reaction=g.glance*.091
  let smile=mood ? mood[0]*emphasis : reaction
  let brow=mood ? mood[1]*emphasis : reaction+.07*sin(clock*1.07+g.i)
  if(g.arrival?.warm>.001 && !g.arrival.finished){
    const warmth=g.arrival.warm
    smile+=warmth*(g.i?.32:.19)
    brow+=warmth*(g.i?.23:.31)
  }
  const ease=1-Math.exp(-dt*9)
  const dismay=g.dismay||0
  const determination=g.march||0
  const dinner=g.social?.table
  const thanks=dinner?.thanks||0
  const joy=g.delight, alarm=g.awe+(g.surprise||0), anger=g.anger*(1-.81*thanks)+.38*dismay
  const affect=data.affect.value
  const laugh=(adult?.49*g.social.mirth:0)+joy*(.54+.46*sin(clock*(adult?7.7:9.4)))*sm(-.43,.43,sin(clock*2.4+g.i))
  const free=!g.releaseVoice && g.talking==null && !(g.meal && !g.meal.done && !g.meal.paused && g.meal.t>=0)
  const s=g.social
  const breathGap=adult ? min(1,5*s.phrase)*sm(.095,.21,s.quiet)*(1-sm(.26,.47,s.quiet)) : 0
  const part=free ? (adult?.16*s.shock:0)+alarm*(g.i?.29:.077)+laugh*(adult?.32:.38) : 0
  const rest=adult && free && !s.upset && d<3 ? .024*(1-sm(1.6,3,d))*sm(.52,.96,sin(clock*(g.i?1.86:1.66)+g.i))*(1-anger) : 0
  affect.x=g.talking!=null ? .052*breathGap :
    T.MathUtils.damp(affect.x,part+rest,12,dt)
  affect.y=g.talking!=null?0:T.MathUtils.damp(affect.y,free?min(.93,.69*anger+.26*determination+(adult?.33*s.upset:0)):0,8,dt)
  if(adult){
    // Fast articulators are tied to the audio clock. Slower muscle groups
    // have different attack/release rates and persist across syllables.
    const m=data.muscles
    const partner=guests[1-g.i]
    const response=moods[partner.talking]
    const listening=!mood && response && (!g.watch || g.farewell) && distance(partner.p,g.p)<4
    const attending=listening ? partner.voice.art.w : 0
    const side=g.i ? 1 : -1
    const breath=sin(clock*(g.i?1.86:1.66)+g.i*2.3)
    const accent=art.w
    const pitch=art.z
    const stress=mood ? max(emphasis,.91*accent) : 0
    const tension=max(.65*dinner.strain,(g.i?.33:.99)*s.upset,anger*.87+.17*determination,alarm*(g.i?.06:.37),mood ? max(0,-mood[1])*stress : 0)
    const spokenLaugh=mood ? max(0,mood[0])*stress : 0
    if(mood){
      // Warmth and frustration modulate different groups. Let the
      // intonation lead the brows while the lips finish a closure.
      smile=mood[0]*(.59*emphasis+.41*accent)
      brow=mood[1]*stress+.33*pitch+.17*accent*(1-tension)
      // Performance beats in the longer lines follow actual playback.
      // Surprise gives way to anger, and the polite farewell turns stern.
      const sec=g.voice.seconds
      if(g.talking===27)brow+=1.47*(1-sm(.46,1.05,sec))*stress
      if(g.talking===36){
        const farewell=1-sm(1.15,1.72,sec),stern=sm(7.9,8.65,sec)
        smile+=(.64*farewell-.48*stern)*stress
        brow-=(.51*stern-.14*farewell)*stress
      }
      if(g.talking===33)brow+=.52*stress*sm(2.29,2.62,sec)*(1-sm(3.65,4.16,sec))
    }else if(listening){
      smile+=max(-.17,response[0]*.34)*attending
      brow+=.25*attending+.095*max(0,-response[0])
    }
    const eating=!mood && !g.watch && g.meal && !g.meal.departed && !g.meal.paused && !g.meal.done
    const n=data.nuance
    const taste=eating ? g.meal.taste||0 : 0
    const bite=eating ? g.meal.pressure||0 : 0
    const swallow=eating ? g.meal.swallow||0 : 0
    const seal=eating ? g.meal.seal||0 : 0
    const feeling=1-.73*anger
    const notice=s.curiosity*feeling
    const responseBeat=s.reaction||0
    const positive=max(0,s.warmth), concern=max(0,-s.warmth)
    const recognition=notice*(g.i?.24:.14)+s.idle*.062*feeling
    const rest=s.rest
    const aftertaste=max(taste,.71*rest.ease)*feeling
    // The brow leads the smile. Keep mouth contact and speech independent
    // of the longer cheek, nostril and eyelid recovery.
    const rapport=rest.soften*feeling
    const liftBrow=rest.arch*feeling
    smile+=rapport*(1-.83*max(g.voice.z,g.voice.press.value,art.y))
    brow+=liftBrow
    smile+=recognition+s.warmth*.75+(g.i?.43:.31)*aftertaste
    brow+=notice*.31+s.idle*.14+.27*responseBeat+.16*aftertaste-.12*swallow
    // Keep the intent of a sentence through unvoiced consonants.
    if(mood){
      smile+=mood[0]*.19*s.phrase
      brow+=.15*mood[1]*s.phrase+.16*breathGap
    }
    // Acknowledgement starts in the brows, then spreads to the cheeks
    // and asymmetric lip corners. Keep the mouth free for rounded vowels.
    const {strain,delight,lift}=dinner
    const gratitude=thanks*(g.i?.74:.64)
    const warmth=gratitude+delight
    const corners=1-.62*max(g.voice.z,g.voice.press.value,art.y)
    smile+=(warmth-.56*strain)*corners
    brow+=lift+.28*thanks+.14*delight-.52*strain
    const restraint=1-.86*s.upset
    smile+=s.halfSmile*restraint-.37*s.upset
    brow+=.31*s.arch+.18*s.mirth+.16*positive*responseBeat
    if(s.upset){
      if(g.talking===36)smile+=.24*(1-sm(1.15,1.72,g.voice.seconds))
      else smile=min(smile,-.22*s.upset)
      brow+=g.i?.61*s.shock-.16*s.upset:1.18*s.shock-.32*s.upset
    }
    const smirk=side*(.33*warmth*corners-.16*strain+.63*s.halfSmile*restraint+.21*s.mirth+.24*notice+.44*positive+
      .48*rapport+.32*spokenLaugh+.35*joy+.36*aftertaste-.33*anger+.22*s.idle+.15*accent)
    const knit=.31*lift+.19*strain+(g.i?.76:-.39)*s.upset+.4*concern+.21*notice+.19*responseBeat+.29*dismay-.22*tension+.13*s.idle
    // A little effort around the eyes as weight moves onto the hands.
    // Leave speech, tasting and the outdoor startle in control of the face.
    const effort=free && !eating && g.settle ? g.pressure*(1-.85*g.awe) : 0
    brow-=(g.i?.097:.14)*effort
    const working=eating ? g.meal.cheek||0 : 0
    // The cheek retains the bite through jaw closure, then relaxes
    // asymmetrically on the breath after the swallow.
    const release=eating ? g.meal.recovery||0 : 0
    smile+=release*(g.i?.084:.054)*feeling
    brow+=.069*release-.064*bite
    // Alar dilation follows inhalation, vocal stress and jaw tension.
    const flare=.09+.09*breath+.22*breathGap+.15*stress+.085*bite+.14*rest.ease+.08*swallow+
      .087*effort+.49*tension+.23*determination+.24*s.accent+.22*s.shock
    affect.z+=(min(1,flare)-affect.z)*ease
    n.x+=(smirk-n.x)*ease
    n.y+=(knit-n.y)*ease
    n.z+=(working*(.72+.69*bite)-n.z)*(1-Math.exp(-dt*18))
    n.w+=(.40*swallow+.28*bite+.24*seal+.33*tension+.24*anger-n.w)*ease
    const excursion=bite ? .56*g.meal.grind :
      energy*(.37*side+.43*pitch+.26*sin(clock*4.11+side))*(1-g.voice.press.value)
    const asym=side*(.06*breath+(.22+.14*side)*pitch+.21*accent+.22*attending+.46*liftBrow+.15*aftertaste)
    m.x+=(side*(.27*lift+.21*warmth-.13*strain+.46*s.arch+.21*s.halfSmile)+asym+.25*dismay+.24*alarm-.17*anger+.18*joy-m.x)*ease
    const cheek=.32*warmth+.093*effort+.15*s.mirth+.28*bite+.17*swallow+.24*positive+
      .47*spokenLaugh+.34*max(0,smile)+.17*tension+.29*joy+.14*laugh+.18*aftertaste+.21*rapport
    m.y+=(cheek-m.y)*(1-Math.exp(-dt*6.1))
    m.z+=(excursion-m.z)*(1-Math.exp(-dt*14))
    m.w+=(tension-m.w)*ease
    smile+=.025*breath
    // The near brow follows a curious glance, trailing the eye.
    const glance=s.curiosity*clamp(data.gaze.value.x*290,-1,1)
    m.x+=.092*glance*ease
    brow+=.045*sin(clock*.84+g.i*3)+.051*abs(glance)
  }else{
    data.muscles.x=.18*joy*sin(clock*2.7)
    data.muscles.y=.34*joy
  }
  if(g.patio && g.awe){
    const doubt=g.i?0:g.awe*(1-g.flinch)
    brow+=.22*g.flinch-.43*doubt
    smile-=.21*doubt+.14*g.flinch
    data.muscles.x+=.24*doubt*ease
  }
  const blend=mood?.44:1
  smile+=blend*(joy*(adult?.66:.82)+.26*laugh-.53*anger+alarm*(g.i?.17:-.28))
  brow+=blend*(.51*joy-.83*anger+alarm*(g.i?.98:.64))
  if(g.i===0 && g.sway)smile+=blend*.32*g.sway*(1-anger)
  smile-=blend*.27*dismay+.23*determination
  brow-=.29*determination
  if(g.sway && joy)smile+=.11*g.sway*(.5+.5*sin(.5*g.rhythm+g.i))
  brow+=blend*.43*(g.protest||0)
  face.x+=(clamp(smile,-.9,.85)-face.x)*(adult ? 1-Math.exp(-dt*6.7) : ease)
  face.y+=(clamp(brow,-.91,1)-face.y)*ease

  // Work in the animated head frame after final neck and dining poses.
  // This also keeps the optical normals aligned through yaw, pitch and roll.
  g.head.updateWorldMatrix(true,false)
  const axes=data.headAxes.setFromMatrix4(eyeFrame.extractRotation(g.head.matrixWorld)).multiply(g.eyeBind)
  g.eyePosition.copy(g.localEyes).applyMatrix4(g.head.matrixWorld)
  // Correct the residual *after* spine lean, seated clip and speech nods.
  // Work in the scan's optical frame and leave small errors to the eyes.
  if(g.patio && mountainFace && g.focusWeight && g.awe){
    const e=axes.elements
    const ray=eyeRay.subVectors(g.lookPoint,g.eyePosition).normalize()
    const x=e[0]*ray.x+e[1]*ray.y+e[2]*ray.z
    const y=e[3]*ray.x+e[4]*ray.y+e[5]*ray.z
    const z=e[6]*ray.x+e[7]*ray.y+e[8]*ray.z
    const gain=sm(.18,.82,z)*sm(0,.36,clock-g.discovery)*(.63+.22*g.settle)
    if(gain){
      g.head.rotateOnAxis(ray.set(0,1,0).applyMatrix3(g.eyeBind),gain*clamp(atan2(x,z),-.32,.32))
      g.head.rotateOnAxis(ray.set(1,0,0).applyMatrix3(g.eyeBind),-gain*clamp(y,-.39,.39))
      g.head.updateWorldMatrix(false,false)
      axes.setFromMatrix4(eyeFrame.extractRotation(g.head.matrixWorld)).multiply(g.eyeBind)
      g.eyePosition.copy(g.localEyes).applyMatrix4(g.head.matrixWorld)
    }
  }
  g.eyeTime=clock
  if(data.fibres)updateGroom(data.fibres,g.eyePosition,camera,frustum,U.res?.value.y||1080)
  if(data.lashes){
    // The shader has already integrated away all subpixel coverage
    // beyond this range. Skip the draw on smaller viewports sooner.
    const pixels=(U.res?.value.y||1080)*camera.projectionMatrix.elements[5]
    const range=min(g.i?3.8:2.65,.00051*pixels/(g.i?.14:.22)+.11)
    data.lashes.visible=g.eyePosition.distanceToSquared(camera.position)<range*range
  }
  let horizontal=.0043*g.lead, vertical=g.gait*.00036, vergence=0
  if(g.focusWeight>0){
    const ray=eyeRay.subVectors(g.lookPoint,g.eyePosition)
    const dist=ray.length()
    // Dot with each axis of the orthonormal frame, without inverting it.
    const e=axes.elements
    const x=e[0]*ray.x+e[1]*ray.y+e[2]*ray.z
    const y=e[3]*ray.x+e[4]*ray.y+e[5]*ray.z
    const z=e[6]*ray.x+e[7]*ray.y+e[8]*ray.z
    // Project focus into the head frame. The interocular baseline
    // foreshortens off-axis. Ease out before the glass reaches the lips.
    const w=g.focusWeight*(adult ? sm(-.04,.34,z)*sm(.125,.285,dist)
                                 : sm(-.05,.41,z)*sm(.14,.38,dist))
    const lever=(adult?.0128:.014)/max(.21,dist)
    horizontal+=(clamp(x*lever,-.0041,.0041)-horizontal)*w
    vertical+=(clamp(y*lever,-.00265,.00245)-vertical)*w
    if(adult){
      const lateral=x/max(.21,dist)
      const halfSpan=(g.i?36.8:36.4)*g.scale
      vergence=min(1.02,lever*halfSpan*(1-lateral*lateral))*w
    }else vergence=min(.69,lever*30)*w
  }
  if(adult && !g.watch && !g.meal?.held && !s.upset && !s.table.subject && !s.rest.look && !s.rest.aside){
    const s=g.social
    horizontal+=.00185*s.direction*s.aside
    vertical-=.00119*s.aside
  }
  // Alternate between the listener's eyes and, occasionally, the moving
  // lips. The gaze remains binocular and the neck keeps a stable target.
  if(adult && g.focusWeight>.7 && (mood || guests[1-g.i].talking!=null || s.rest.look==='partner')){
    const partner=guests[1-g.i]
    if(g.lookPoint.distanceToSquared(partner.eyePosition)<.009){
      if(clock>=g.fixUntil){
        g.focusSide=eyeRandom(g)<.5 ? 1 : -1
        g.readLips=!mood && partner.talking!=null && eyeRandom(g)<.23
      }
      const lever=.0128/max(.6,g.eyePosition.distanceTo(g.lookPoint))
      horizontal+=lever*.032*(g.focusSide||0)
      if(g.readLips)vertical-=lever*.066
    }
  }
  // Brief fixation shifts, tiny corrections between them and occasional
  // double blinks. No timers survive a reset or run while out of view.
  if(clock>=g.fixUntil){
    g.fixUntil=clock+(adult && s.rest.look ? .32+eyeRandom(g)*.73 : .47+eyeRandom(g)*1.61)
    const range=adult && g.focusWeight>.7 ? (mood?.00032:.00024)
      : g.focusWeight>.7?.00077:.00186
    g.fixX=(eyeRandom(g)-.5)*range
    g.fixY=(eyeRandom(g)-.5)*range*.52
  }
  // Both eyes share the same small corrective saccade. During fixation
  // it decays into slow drift. Suppress the impulse while blinking.
  const nearEye=adult && d<3.6
  if(clock>=g.microUntil){
    g.microUntil=clock+.14+eyeRandom(g)*.36
    g.microX=(eyeRandom(g)-.5)*.00023
    g.microY=(eyeRandom(g)-.5)*.00015
  }
  const drift=nearEye ? (1-g.blink.value)*(.37+1.42*sm(0,.36,g.microUntil-clock)) : 1
  const iris=data.gaze.value
  const dx=clamp(horizontal+g.fixX+drift*g.microX,-.00495,.00495)-iris.x
  const dy=clamp(vertical+g.fixY+drift*g.microY,-.0032,.0032)-iris.y
  const shift=dx*dx+dy*dy
  // Fast ballistic gaze shifts followed by a softer pursuit phase. The
  // angular speed limit also bounds the correction after a missed frame.
  const rate=adult ? (g.i?28:25-5*anger)+14*sm(.00000006,.000002,shift) : 29
  const saccade=1-Math.exp(-min(adult?.06:.05,dt)*rate)
  const speed=adult && shift>1e-10 ? min(saccade,.149*dt/Math.sqrt(shift)) : saccade
  iris.x+=dx*speed
  iris.y+=dy*speed
  const focus=adult ? 1-Math.exp(-dt*13) : saccade
  data.convergence.value+=(vergence-data.convergence.value)*focus
  if(adult){
    // The upper lid trails upward pursuit and catches downward motion
    // more quickly. Do not let the lid lag a newly visible distant face.
    const lid=data.lidFollow
    lid.value+=(iris.y-lid.value)*(nearEye ? (iris.y<lid.value?saccade:focus) : 1)
    // Reuse irradiance at the actor, including switches, local flames
    // and sky bounce. Pupils constrict faster than they adapt to darkness.
    const incident=g.mesh.material.userData.incident
    const pupil=data.pupilRadius
    if(incident){
      const {fill,local}=incident
      const lux=.213*fill.x+.715*fill.y+.072*fill.z+
        .38*(.213*local.x+.715*local.y+.072*local.z)
      const response=sm(.09,1.74,lux)
      const radius=.488-.169*response-.025*data.convergence.value
        +.012*alarm+.005*emphasis-.006*anger
      pupil.value=T.MathUtils.damp(pupil.value,radius,radius<pupil.value?4.7:1.48,dt)
    }
  }
  face.z=clamp(.15*max(0,face.x)+.17*max(0,-face.y)+.14*sm(.0003,.0027,-iris.y)
    -.24*alarm-(adult?.104:.245)*joy+.082*anger+.066*laugh,-.23,.44)
  if(adult){
    // Smile, effort and a swallow gather the lower lid, while a lifted
    // brow opens the eye. Keep tension and cheek lift low-pass filtered.
    face.z=clamp(face.z+.052+.123*data.muscles.y+.041*data.muscles.w
      -.108*max(0,face.y)+.055*g.voice.press.value+.073*data.nuance.w
      -.21*s.shock+.065*s.mirth+.062*max(0,face.x)+.052*joy+.064*laugh
      +.13*s.rest.soften+.096*s.rest.ease,-.21,.45)
  }
  // Sometimes bring a due blink forward into a large gaze shift or
  // the gap after a reply. Preserve the refractory period and paired blink.
  if(adult && !g.blinkPair && g.blinkIn>g.blinkDuration && g.blinkIn<.85 &&
      (shift>11e-6 || (!mood && (g.voice.y>.12 || (s.rest.ease>.1 && g.meal?.swallow>.76)))))g.blinkIn=g.blinkDuration
  g.blinkIn-=dt
  const blink=g.blinkIn/g.blinkDuration
  const depth=g.blinkDepth??1
  // Quick descent and a slower, rounded opening. A partial blink
  // reverses immediately rather than holding an occluded eyelid.
  const release=adult ? (depth<1?.63:g.i?.60:.57) : .58
  const previousBlink=g.blink.value
  g.blink.value=sm(0,release,blink)*(1-sm(adult && depth<1?.63:.67,1,blink))*depth
  if(data.lashes){
    // A tiny signed tip lag from actual blink velocity. No per-strand state.
    const lag=data.lashes.material.uniforms.lag
    if(!data.lashes.visible || dt>.09)lag.value=0
    else if(previousBlink!==g.blink.value || lag.value){
      const speed=(g.blink.value-previousBlink)/max(.001,dt)
      lag.value=T.MathUtils.damp(lag.value,clamp(speed/20,-1,1),52,dt)
      if(abs(lag.value)<.0001)lag.value=0
    }
  }
  if(g.blinkIn<=0){
    g.blinkDuration=(adult ? (g.i?.159:.183) : .174)+eyeRandom(g)*.074
    g.blinkPair=!g.blinkPair && eyeRandom(g)<.082
    if(adult){
      // Never substitute two partial blinks in a row for a full closure.
      const partial=g.blinkDepth===1 && !g.blinkPair && eyeRandom(g)<.29
      g.blinkDepth=partial?.54+.33*eyeRandom(g):1
      if(partial)g.blinkDuration*=.82
      // A short reflex closure after a double blink begins to reopen.
      if(g.blinkPair)g.blinkDuration*=.87
    }
    g.blinkIn=g.blinkDuration+(g.blinkPair?(adult?.076+.35*g.blinkDuration:.15):1.77+eyeRandom(g)*3.68)
  }
}

// Meet halfway across the loop seam without changing the length of a stride.
function closeStride(clip) {
  const first = new T.Quaternion(),
    last = new T.Quaternion(),
    q = new T.Quaternion()
  for (const track of clip.tracks) {
    const v = track.values,
      times = track.times,
      size = track.getValueSize()
    if (times.length < 2) continue
    const end = v.length - size
    if (size === 4) {
      first.fromArray(v)
      last.fromArray(v, end)
      const middle = first.clone().slerp(last, 0.5)
      first.invert().multiply(middle)
      last.invert().multiply(middle)
    }
    const gap = Array.from(v.slice(0, size), (x, k) => v[end + k] - x)
    for (let j = 0; j < times.length; j++) {
      const start = times[j] < clip.duration / 2
      const weight = 1 - sm(0, clip.duration * 0.16, start ? times[j] : clip.duration - times[j])
      if (!weight) continue
      if (size === 4) {
        q.identity().slerp(start ? first : last, weight)
        q.premultiply(new T.Quaternion().fromArray(v, j * 4))
          .normalize()
          .toArray(v, j * 4)
      } else if (size === 3) {
        for (let k = 0; k < 3; k++) v[3 * j + k] += gap[k] * weight * (start ? 0.5 : -0.5)
      }
    }
  }
}

// Calibrate the two hinge frames in the model's unanimated bind pose.
// The scan has different bone rolls on the two sides. Use the actual child
// offsets and project the model's lateral axis onto each link. This keeps
// the skin's original roll, even when the old clip has a nearly straight leg.
function bindLeg(leg){
  const rotation=new T.Quaternion(),basis=new T.Matrix4()
  leg.hinge=leg.slice(0,2).map((bone,k)=>{
    const y=leg[k+1].position.clone().normalize()
    const x=new T.Vector3(1,0,0).applyQuaternion(bone.getWorldQuaternion(rotation).invert())
    const z=new T.Vector3().crossVectors(x,y).normalize()
    return new T.Quaternion().setFromRotationMatrix(basis.makeBasis(x.crossVectors(y,z),y,z)).invert()
  })
}

// Vertical support of the rounded heel at three measured points along
// the outsole. The sole profile is relative to the ankle height.
function heelSupport(boot,sign){
  const up=correction.set(0,1,0).applyQuaternion(ikTurn.copy(boot).invert())
  const roll=up.x*sign, pitch=up.z
  return max(up.y+.49*pitch+.13*roll,
    .972*up.y+.66*pitch+.13*roll,.944*up.y+.735*pitch)
}

// Retarget the woman's 32 walk keys once, before the live mixer binds them.
// Keep the original heel lift, boot pitch and loop seam on both feet.
const strideRatio = 0.92
function tailorWalk(model, clip, legs) {
  const mixer = new T.AnimationMixer(model)
  const bone = name => model.getObjectByName(name)
  const hips = bone('Hips'), spine = bone('Spine')
  const rest=legs.map(leg=>{
    bindLeg(leg)
    return leg[2].getWorldQuaternion(new T.Quaternion())
  })
  const soleHeight=legs.map(leg=>leg[2].getWorldPosition(new T.Vector3()).y)
  const angles=new T.Euler(0,0,0,'YXZ')
  const arms = [bone('LeftArm'),bone('RightArm')]
  const tracks = new Map(clip.tracks.map(track => [track.name,track]))
  const times = tracks.get('Hips.position').times
  const output = [hips,spine,...legs.flat(),...arms].map(joint => {
    const track = tracks.get(joint.name+'.quaternion')
    return {joint,track,keys:new Float32Array(track.values.length)}
  })
  mixer.clipAction(clip).play()
  mixer.setTime(0)
  const relaxed = arms.map(arm=>arm.quaternion.clone())
  for (const [key,time] of times.entries()) {
    mixer.setTime(time)
    model.updateMatrixWorld(true)
    const phase = time / clip.duration * 2 * PI
    const support = -cos(phase)
    const targets = legs.map(([, ,foot],side)=>{
      const target = foot.getWorldPosition(new T.Vector3())
      const sign=side?-1:1
      // Keep separate foot lanes without discarding lateral weight transfer.
      target.x = .45*target.x+sign*.049
      target.z *= strideRatio
      const boot=foot.getWorldQuaternion(new T.Quaternion())
      angles.setFromQuaternion(boot.multiply(ikTurn.copy(rest[side]).invert()))
      if(angles.x<-.36)angles.x=-easeBend(-angles.x,.36,8)
      angles.y=clamp(angles.y*.64,-.15,.15)
      angles.z=clamp(angles.z*.58,-.106,.106)
      boot.setFromEuler(angles)
      target.y=max(target.y,heelSupport(boot,sign)*soleHeight[side])
      return [target,boot.multiply(rest[side])]
    })
    // Small weight transfer over the supporting leg, balanced at the waist.
    const roll = .022 * support
    hips.position.x += .005 * support
    hips.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),roll))
    spine.rotateZ(-roll * .85)
    arms.forEach((arm,i)=>arm.quaternion.slerp(relaxed[i],.14))
    hips.updateMatrixWorld(true)
    legs.forEach((leg,i)=>{
      const [a,b,c] = leg.map(joint=>joint.getWorldPosition(new T.Vector3()))
      const [target,orientation] = targets[i]
      const pole = new T.Vector3(i?-.068:.068,0,1)
      plant(leg,target,pole,a,b,c,orientation)
    })
    for (const {joint,keys} of output) joint.quaternion.toArray(keys,key*4)
    // Position is exported separately so sampling never feeds back into itself.
    hips.position.x -= .005 * support
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(model)
  for (const {track,keys} of output) track.values.set(keys)
  const position = tracks.get('Hips.position').values
  times.forEach((time,k)=>{position[k*3] -= .005*cos(time/clip.duration*2*PI)})
}

// Sample along the route in metres so the turn is independent of grid spacing.
function bearing(g, reach) {
  let a = g.p
  for (const b of g.route) {
    const length = distance(a, b)
    if (length >= reach) {
      const f = reach / length
      return atan2(a.x - g.p.x + (b.x - a.x) * f, a.z - g.p.z + (b.z - a.z) * f)
    }
    reach -= length
    a = b
  }
  return atan2(a.x - g.p.x, a.z - g.p.z)
}
const wrap = (angle) => atan2(sin(angle), cos(angle))

// Both adult scans have hair welded into the Head skin. Add local pivots to
// the existing palette before its first upload. All three index streams
// (near, distant and depth) already share these normalized byte weights.
const bunIndex=10 // follows two five-joint face-framing locks
function hairRig(mesh,head,bindHead,i){
  const skeleton=mesh.skeleton, scalp=skeleton.bones.indexOf(head)
  const first=skeleton.bones.length, locks=[]
  const axes=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(bindHead))
  function lock(x,y,z,dx,dy,dz,frequency,decay,parent){
    // Pivot and free end in the scan's lip-relative frame, in millimetres.
    const origin=new T.Vector3(x,y,z).multiplyScalar(.001)
    const bone=new T.Bone()
    bone.name='Hair_'+locks.length
    bone.position.copy(origin).add(new T.Vector3(0,mouthHeight[i],mouthDepth[i]))
      .sub(mesh.position).divide(mesh.scale).applyMatrix4(bindHead)
    const pivot=bone.position.clone()
    if(parent){
      bone.position.sub(parent.pivot).applyQuaternion(axes.clone().invert())
    }else bone.quaternion.copy(axes)
    const anchor=parent?parent.bone:head
    anchor.add(bone)
    bone.updateMatrix()
    skeleton.boneInverses.push(bone.matrix.clone().invert().multiply(
      skeleton.boneInverses[skeleton.bones.indexOf(anchor)]))
    skeleton.bones.push(bone)
    const offset=new T.Vector3(dx,dy,dz).multiplyScalar(.001)
    const lever=offset.clone().normalize()
    const probe=origin.add(offset)
    probe.y-=i?.06685:.06825
    probe.z+=i?.0133:.024
    const section={bone,pivot,rest:bone.quaternion.clone(),offset,lever,probe,frequency,decay,target:new T.Vector3(),
      omega:Math.sqrt(frequency*frequency-decay*decay),
      angle:new T.Vector3(),rate:new T.Vector3(),position:new T.Vector3(),speed:new T.Vector3()}
    locks.push(section)
    return section
  }
  if(i){
    // Five sections down each temple, aligned to the two asymmetric
    // curls. Use absolute bind pivots even below the second generation.
    for(const side of [-1,1]){
      const tempo=side<0?.954:1.046
      const root=lock(64*side,97,-21,14*side,-30,-15,23*tempo,15)
      const temple=lock(78*side,67,-36,13*side,-27,-20,18*tempo,10,root)
      const cheek=lock(91*side,40,-56,4*side,-28,-6,14.2*tempo,7.4,temple)
      const jaw=lock(95*side,12,-62,side,-27,1,12.1*tempo,6.45,cheek)
      lock(96*side,-15,-61,-side,-31,-1,10.6*tempo,5.6,jaw)
    }
    // Centre of the tie on the back of the scan. The compact bun swings
    // as one mass, with a shorter, faster response than the loose ends.
    lock(0,147,-194,0,12,-70,17.6,8.2)
  }else{
    lock(-76,107,-111,-42,11,25,21.6,10.5)
    lock(76,109,-110,43,13,24,23.8,11.4)
    const crown=lock(0,148,-77,-22,38,68,20,10.2)
    lock(0,109,-202,-5,-12,-66,25.6,12.6)
    // The loose curl on his right hangs well below the crown.
    lock(-43,162,-14,-25,-52,9,17.7,8.2,crown)
  }
  skeleton.init()

  const {position,skinIndex,skinWeight}=mesh.geometry.attributes
  const scale=mesh.scale.x*1000, base=mesh.position
  if(i){
    // Follow connected hair surfaces across seam duplicates. All detail
    // levels and the depth mesh share this normalized skin palette.
    const mask=atob(bangWeights)
    let k=0
    for(let p=0;p<mask.length;){
      const step=mask.charCodeAt(p++)
      k+=step
      if(step===255)continue
      const total=mask.charCodeAt(p++)
      const y=position.getY(k)*scale+(base.y-mouthHeight[i])*1000
      const x=position.getX(k)*scale+base.x*1000
      const row=y>67?0:y>36?1:y>9?2:3
      const high=row===0?97:row===1?67:row===2?36:9
      const low=row===0?67:row===1?36:row===2?9:-15
      const blend=Math.round(total*clamp((high-y)/(high-low)))
      const bone=first+(x<0?0:5)+row
      skinIndex.setXYZW(k,scalp,bone,bone+1,0)
      skinWeight.setXYZW(k,(255-total)/255,(total-blend)/255,blend/255,0)
    }
    // Blend through the tie, leaving the scalp, crown and nape pinned.
    // The bun is welded to the skull. Equal bind coordinates must receive
    // identical weights on either side of a texture seam.
    const back=(base.z-mouthDepth[i])*1000, height=(base.y-mouthHeight[i])*1000
    for(let k=0;k<position.count;k++){
      const depth=-(position.getZ(k)*scale+back)
      if(depth<166 || skinIndex.getX(k)!==scalp || skinWeight.getX(k)!==1)continue
      const y=position.getY(k)*scale+height
      const rise=sm(149,203,y)
      const influence=sm(197-31*rise,245-40*rise,depth)*sm(97,133,y)
      const byte=Math.round(255*influence)
      if(!byte)continue
      skinIndex.setXYZW(k,scalp,first+bunIndex,0,0)
      skinWeight.setXYZW(k,(255-byte)/255,byte/255,0,0)
    }
  }else{
    for(let k=0;k<position.count;k++){
      if(skinIndex.getX(k)!==scalp || skinWeight.getX(k)!==1)continue
      const y=position.getY(k)*scale+(base.y-mouthHeight[i])*1000
      if(y<26)continue
      const x=position.getX(k)*scale+base.x*1000, r=abs(x)
      const z=position.getZ(k)*scale+(base.z-mouthDepth[i])*1000
      // Blend the side waves into the quiff and nape, keeping the
      // forehead, ears and the inner volume of the cut firmly attached.
      const side=sm(80,116,r)*sm(57,99,y)
      // Separate the free forelock from the brow using the gap in the
      // scan in front of the temple. The tip inherits the crown rotation.
      const fringe=x< -26 && z> -31 && y>100
        ? sm(-21-10*sm(135,160,y),-12+10*sm(115,149,y),z)
          *sm(43-17*sm(119,151,y),53,-x)*(1-sm(118,167,y)) : 0
      const crown=sm(141,195,y)
      const back=sm(202,268,-z)*sm(26,77,y)
      // Nape and forelock regions are disjoint. Reuse the fourth joint
      // slot so the original GPU skinning and depth shaders stay intact.
      const end=back+fringe
      const total=Math.round((1-(1-side)*(1-crown)*(1-end))*255)
      if(!total)continue
      const share=total/(side+crown+end)
      const wave=Math.round(share*side)
      const top=min(total-wave,Math.round(share*crown))
      skinIndex.setXYZW(k,scalp,first+(x<0?0:1),first+2,first+(fringe?4:3))
      skinWeight.setXYZW(k,(255-total)/255,wave/255,top/255,(total-wave-top)/255)
    }
  }
  return {locks,live:false,exposure:0,axes:new T.Matrix3(),turn:new T.Vector3(),advanced:0}
}

const hairPoint=new T.Vector3(),hairSpeed=new T.Vector3(),hairForce=new T.Vector3()
const torque=new T.Vector3(),swing=new T.Quaternion(),hairLocal=new T.Matrix3()
const shoulder=new T.Vector3(),collar=new T.Vector3(),tipPoint=new T.Vector3()
const localDown=new T.Vector3(), deltaAxes=new T.Matrix3(), spin=new T.Vector3()
function restHair(hair){
  if(!hair.live)return
  hair.live=false
  hair.turn.setScalar(0)
  hair.advanced=0
  for(const s of hair.locks){
    s.angle.setScalar(0)
    s.rate.setScalar(0)
    s.speed.setScalar(0)
    s.bone.quaternion.copy(s.rest)
  }
}

// Section rotations are solved in the head frame. A bend is an absolute
// direction, not another angle added to every joint below it. The stiffer
// roots lead the motion and the softer free ends lag behind.
const windResponse=[-1,1,.57,-1.13,.84]
const flexibility=[.103,.416,.91,1.09,1.2]
// Limit strain where the two curls blend into the fixed hair at the temples.
// Each value is the maximum absolute swing in radians, including overshoot.
const lockSweep=[.16,.55,1.04,1.24,1.39]
const lockArc=new T.Quaternion(),priorArc=new T.Quaternion()
const lockDelta=new T.Vector3(),strandEnd=new T.Vector3()
function easeBend(value,knee,stiffness){
  if(value<=knee)return value
  const excess=value-knee
  return knee+excess/(1+stiffness*excess)
}
// Keep the mean breeze directional. Amplify the deviations around it
// separately so sustained wind cannot hold a lock at its travel limit.
const flow=new T.Vector3(),eddyForce=new T.Vector3()
function driveLock(h,j,air,flutter){
  const side=j<5?-1:1, k=j%5, s=h.locks[j],target=s.target
  const flex=flexibility[k], response=2+2*h.exposure
  const wave=h.exposure ? (.22+.17*k)*sin(air+side*1.17-.49*k) : 0
  hairForce.applyMatrix3(hairLocal).multiplyScalar(response).add(flow).addScaledVector(eddyForce,wave)
  const weight=clamp(1+hairForce.y*.015,.8,1.25)
  const windward=side*(hairForce.x*.063+response*(localDown.x*.099-.094*spin.z))
  // Redirect a headwind around each cheek and let the two tips lift
  // independently. The shoulder and cheek cones are applied after the solve.
  const deflect=max(0,-windward)
  const forward=(response*(localDown.z*.15+.11*spin.x+.166*side*spin.y)
    +hairForce.z*.061+.47*deflect+flutter)*weight
  const out=windward*weight+.48*max(0,forward)+.042*max(0,hairForce.y)
  const gain=flex*(side<0?1.043:.957)
  const bow=easeBend(2.04*forward,.62,3.65-1.65*h.exposure)
  const spread=easeBend(2*out,.33,3.9-1.7*h.exposure)
  target.set(-max(-.15,bow)*gain,0,side*max(-.069,spread)*gain)
  if(k){
    const parent=h.locks[j-1].angle
    target.lerp(parent,.12+.035*k)
    target.x-=clamp(s.rate.x,-4,4)*(.0018*k)
  }
}

function driveBun(h,s){
  // Angular acceleration of the tie and linear acceleration at the
  // centre of mass both drive the spring. Limit the resulting torque so
  // the outer coil can bob without pulling open the back of the hairstyle.
  const response=2+2*h.exposure
  hairForce.applyMatrix3(hairLocal).addScaledVector(localDown,.46)
    .multiplyScalar(response).addScaledVector(flow,.53)
  s.target.crossVectors(s.lever,hairForce).multiplyScalar(.013)
    .addScaledVector(spin,-.046*response)
  const length=s.target.length()
  if(length>.124)s.target.multiplyScalar(easeBend(length,.124,11)/length)
}

// Sweep the strand down through the jaw and past the moving shoulder.
// The inward and backward cones follow the measured cheek and ear gaps.
// Project velocity out of contact instead of bouncing across the scalp.
function poseLock(g,s,j,detail){
  const k=j%5,side=j<5?-1:1,angle=s.angle,rate=s.rate
  if(!k){
    lockDelta.setScalar(0)
    priorArc.identity()
    const arm=g.performArms[side>0?0:1][0]
    arm.parent.updateWorldMatrix(false,false)
    collar.setFromMatrixPosition(g.neck.matrixWorld)
    shoulder.copy(arm.position).applyMatrix4(arm.parent.matrixWorld).sub(collar)
  }
  const flex=flexibility[k]
  let back=.136*flex
  let inside=-(side<0?.041:.071)*flex
  if(k>=2){
    // Compute the candidate world endpoint, including all upstream bends.
    strandEnd.copy(s.offset)
    const a=angle.length()
    if(a>1e-7)strandEnd.applyQuaternion(swing.setFromAxisAngle(torque.copy(angle).divideScalar(a),min(a,lockSweep[k])*detail))
    tipPoint.copy(strandEnd).sub(s.offset).add(lockDelta).multiplyScalar(g.scale)
      .applyMatrix3(g.mesh.userData.headAxes).add(s.position).sub(collar)
    const along=clamp(tipPoint.dot(shoulder)/max(.0001,shoulder.lengthSq()))
    tipPoint.addScaledVector(shoulder,-along)
    const contact=1-sm(.102,.141,tipPoint.length()/g.scale)
    back-=.43*contact
    inside+=.18*contact
  }
  if(angle.x>back){
    angle.x=back
    rate.x=min(0,rate.x)
  }
  // The inner wisp on her right clears the cheek by less than a
  // millimetre at rest. Guide its return around the jaw, allowing the
  // lock to drift inward only once it has swung clear of the skin.
  if(side<0)inside=max(inside,.89*angle.x)
  if(side*angle.z<inside){
    angle.z=side*inside
    rate.z=side*max(0,side*rate.z)
  }
  const length=angle.length()
  if(length>1e-7)lockArc.setFromAxisAngle(torque.copy(angle).divideScalar(length),min(length,lockSweep[k])*detail)
  else lockArc.identity()
  // A rigid arc preserves length even at the crest of a gust. Convert to
  // parent-local rotations for skinning and reuse the same pose for depth.
  s.bone.quaternion.copy(s.rest).multiply(priorArc.invert()).multiply(lockArc)
  priorArc.copy(lockArc)
  lockDelta.add(strandEnd.copy(s.offset).applyQuaternion(lockArc)).sub(s.offset)
}

// Reuse the most recent drive between the slower seated mixer samples.
// No second skeleton traversal and no extra animation or shadow pass.
function springHair(g,dt,d){
  const h=g.hair,detail=1-sm(4.8,9,d)
  for(let j=0;j<h.locks.length;j++){
    const s=h.locks[j],angle=s.angle,rate=s.rate
    // Exact underdamped response for a constant target over this interval.
    const f=s.frequency,k=s.decay,omega=s.omega
    const loss=Math.exp(-k*dt), c=loss*cos(omega*dt), v=loss*sin(omega*dt)/omega
    angle.sub(s.target)
    hairSpeed.copy(angle)
    angle.multiplyScalar(c+k*v).addScaledVector(rate,v).add(s.target)
    rate.multiplyScalar(c-k*v).addScaledVector(hairSpeed,-f*f*v)
    if(g.i===1 && j<bunIndex){
      poseLock(g,s,j,detail)
      continue
    }
    if(j===4){
      // Project the forelock out of the brow, including the crown's
      // rotation. Z travel in mm from the two bind levers (r x angle).
      const parent=h.locks[2]
      const inset=52*angle.x-25*angle.y+38*parent.angle.x-68*parent.angle.y
      if(inset>14){
        const scale=1/(52*52+25*25)
        const push=(inset-14)*scale
        const stop=max(0,52*rate.x-25*rate.y+38*parent.rate.x-68*parent.rate.y)*scale
        angle.x-=52*push
        angle.y+=25*push
        rate.x-=52*stop
        rate.y+=25*stop
      }
    }
    const length=angle.length()
    s.bone.quaternion.copy(s.rest)
    if(length>1e-7){
      const limit=j===bunIndex?.227:j===4?.416:j===2?.196:j===3?.162:.233
      torque.copy(angle).multiplyScalar(1/length)
      // Ease into the strain limit instead of flattening a gust at its peak.
      const bend=easeBend(length,.78*limit,1/(.22*limit))
      swing.setFromAxisAngle(torque,bend*detail)
      s.bone.quaternion.multiply(swing)
    }
  }
}

function moveHair(g,dt,d){
  const h=g.hair
  if(dt<=0)return
  const axes=g.mesh.userData.headAxes
  hairLocal.copy(axes).transpose()
  // Extract angular velocity in the skull frame, including small turns
  // about a stationary pivot. Avoid yaw wrap and spikes after a pause.
  const continuous=h.live && dt<=.12
  if(continuous){
    const a=deltaAxes.multiplyMatrices(hairLocal,h.axes).elements
    spin.set(a[7]-a[5],a[2]-a[6],a[3]-a[1]).multiplyScalar(.5/dt).clampLength(0,4.2)
    // Sample the filtered rotation within this interval. Using only its
    // end value makes low-rate animation samples lead the spring response.
    const sample=1-Math.exp(-dt*27)
    torque.copy(h.turn)
    h.turn.lerp(spin,sample)
    spin.lerpVectors(torque,h.turn,.6)
  }else{
    h.turn.setScalar(0)
    spin.setScalar(0)
  }
  h.axes.copy(axes)
  localDown.set(0,-9.81,0).applyMatrix3(hairLocal)
  localDown.y+=9.81
  const outside=sm(-.2,.46,g.p.z)
  h.exposure=h.live?T.MathUtils.damp(h.exposure,outside,outside>h.exposure?6:4,dt):outside
  let gust=0,crosswind=0,lift=0,flutter=0,phase=0,updraft=0
  if(g.i===1){
    flow.setScalar(0)
    eddyForce.setScalar(0)
  }
  if(h.exposure>.001){
    // Use the canopy's two phases at eye height and the +X/+Z cloud
    // drift. Smaller eddies travel downwind and lift the loose ends.
    const t=U.tm.value,p=g.eyePosition
    const wave=sin(p.x*.22+p.z*.29+t*1.12)
    const eddy=cos(p.y*1.76+p.x*.41+t*1.003)
    const air=t-.158*p.x-.043*p.z
    const pulse=sin(4.31*air+.94*wave+.66*eddy)
    gust=h.exposure*(6.8+2.6*wave+2.1*pulse)
    crosswind=gust*(.275+.42*eddy+.31*sin(2.73*air+.85*wave))
    lift=gust*(.42+.31*pulse)
    flutter=gust*.35*sin(13.2*air+2.35*pulse+eddy)
    if(g.i===1){
      const e=h.exposure
      phase=12.4*air+2.35*pulse+eddy
      // Four times the gust variation around the prevailing airflow.
      const mean=6.8*e
      flow.set(max(.8*e,4*gust-3*mean),4*lift-3*.42*mean,4*crosswind-3*.275*mean)
        .applyMatrix3(hairLocal)
      eddyForce.set(3.4,4.8,5.6).multiplyScalar(e).applyMatrix3(hairLocal)
      updraft=.022*lift+.07*flutter
    }
  }
  const filter=1-Math.exp(-dt*19)
  for(let j=0;j<h.locks.length;j++){
    const s=h.locks[j],target=s.target
    // Track the undeformed probe after neck gestures, eye tracking and IK.
    hairPoint.copy(s.probe).multiplyScalar(g.scale).applyMatrix3(axes).add(g.eyePosition)
    hairSpeed.subVectors(hairPoint,s.position).multiplyScalar(1/dt)
    if(!continuous || hairSpeed.lengthSq()>36){
      hairSpeed.setScalar(0)
      s.speed.setScalar(0)
    }
    s.position.copy(hairPoint)
    hairForce.subVectors(s.speed,hairSpeed).multiplyScalar(filter/dt).clampLength(0,12)
    s.speed.lerp(hairSpeed,filter)
    hairForce.addScaledVector(s.speed,-1.36)
    if(g.i===1){
      if(j===bunIndex)driveBun(h,s)
      else driveLock(h,j,phase,updraft)
      continue
    }
    // The two side waves catch opposite eddies. The crown deflects
    // lift into the nape, which trails the head with a shorter lever.
    const curl=j===4,crown=j===2,wave=j<2
    const ripple=flutter*windResponse[j]
    hairForce.x+=gust+.45*ripple
    hairForce.y+=lift+ripple
    hairForce.z+=crosswind+.82*ripple
    hairForce.applyMatrix3(hairLocal)
    hairForce.addScaledVector(localDown,curl?1.26:1)
    target.crossVectors(s.lever,hairForce)
      .multiplyScalar(curl?.064:wave?.032:crown?.027:.015)
      .addScaledVector(spin,curl?-.102:wave?-.09:crown?-.064:-.036)
    if(wave)target.z+=(j?1:-1)*lift*.018
    if(curl)target.x+=.060*spin.y
    if(j===3)target.x+=.004*localDown.z
    target.clampLength(0,curl?.32:wave?.196:crown?.15:.108)
  }
  springHair(g,min(.08,max(0,dt-h.advanced)),d)
  h.advanced=0
  h.live=true
}

async function prepare() {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => resources[url] || url)
  const basis = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(gl)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
  const detailMaps=facialMaps()
  const rig = new T.Group()
  rig.applyMatrix4(cabinFrame)
  const people = []
  try {
    for (const i of [0, 1, 2]) {
      const [{ scene: model, animations }, data] = await Promise.all([
        loader.loadAsync('family' + i + '.glb'),
        fetch(resources['family' + i + '.lod']).then((r) => r.arrayBuffer()),
      ])
      const mixer = new T.AnimationMixer(model)
      const walkClip = T.AnimationClip.findByName(animations, 'human_000089')
      const hips = walkClip.tracks.find((t) => t.name === 'Hips.position')
      // Keep vertical bob and lateral weight shifts. Route distance drives phase.
      const stride = hips.values.at(-1) - hips.values[2]
      for (let k = 2; k < hips.values.length; k += 3)
        hips.values[k] -= (stride * hips.times[(k - 2) / 3]) / walkClip.duration
      closeStride(walkClip)
      const legs = ['Left', 'Right'].map((side) =>
        ['UpLeg', 'Leg', 'Foot'].map((name) => model.getObjectByName(side + name)),
      )
      if (i === 1) tailorWalk(model, walkClip, legs)
      const walk = mixer.clipAction(walkClip).play()
      const seatClip = T.AnimationClip.findByName(animations,'human_000056')
      closeStride(seatClip)
      const sit = mixer.clipAction(seatClip).play()
      sit.weight = 0
      const mesh = model.getObjectByProperty('isSkinnedMesh', true)
      mesh.frustumCulled = false
      cabinSkin(mesh.material, null)
      const textures=await detailMaps
      if(i===0){
        gl.initTexture(eyeAtlas())
        gl.initTexture(textures.regions)
        gl.initTexture(textures.patch)
        gl.initTexture(textures.fibres)
      }
      if(i<2)openLips(mesh,i)
      const high = mesh.geometry
      const {low,depthMesh}=guestGeometry(high,data,MeshoptDecoder)
      for (const t of [mesh.material.map, mesh.material.normalMap, mesh.material.roughnessMap])
        if (t) gl.initTexture(t)
      const body = new T.Group()
      const scale = [0.965, 0.9, 0.72][i]
      model.scale.multiplyScalar(scale)
      body.add(model)
      body.visible = false
      rig.add(body)
      const head = model.getObjectByName('Head'),
        chest = model.getObjectByName('Spine2')
      // The animation mixer skips unchanged tracks. Restore the clip pose
      // before adding a fresh layer of gaze, breathing and stair correction.
      const arm = model.getObjectByName(i === 0 ? 'RightForeArm' : 'LeftForeArm')
      const swingArms = ['LeftArm','RightArm'].map(name=>model.getObjectByName(name))
      const spine=model.getObjectByName('Spine'), neck=model.getObjectByName('Neck')
      const hipsBone=model.getObjectByName('Hips')
      // A relaxed midpoint between the two opposite arm swings. This is
      // sampled once, so a stop never freezes a raised arm mid-stride.
      const restArms=swingArms.map(bone=>{
        const track=walkClip.tracks.find(k=>k.name===bone.name+'.quaternion')
        const sample=track.createInterpolant()
        const a=new T.Quaternion().fromArray(sample.evaluate(0))
        return a.slerp(new T.Quaternion().fromArray(sample.evaluate(.5*walkClip.duration)),.5)
      })
      const performArms=['Left','Right'].map(side=>['Arm','ForeArm','Hand'].map(name=>model.getObjectByName(side+name)))
      const toes=['LeftToeBase','RightToeBase'].map(name=>model.getObjectByName(name))
      const pose = [head,neck,chest,spine,hipsBone,...performArms.flat(),...swingArms.map(b=>b.parent),...legs.flat()].map((bone) => ({
        bone,
        rotation: bone.quaternion.clone(),
      }))
      if(i===1)for(const bone of toes)pose.push({bone,rotation:bone.quaternion.clone()})
      const p = local(0, 0, 0)
      const place = places[guestSeats[i]]
      const side = place?.side
      const seat = place ? point(-6.948+side*(i ? .888 : .892), -5.128+place.row*.941, .48) : point(-.98,-9.11,3.6)
      const target = place ? point(i ? -6.135 : -7.775,seat.z+.827) : point(-.96,-8.64,3.13)
      const lipPoint = new T.Vector3(0,mouthHeight[i],mouthDepth[i])
        .sub(mesh.position).divide(mesh.scale).applyMatrix4(mesh.bindMatrix)
        .applyMatrix4(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head)])
      const bindHead=new T.Matrix4().multiplyMatrices(
        mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head)],mesh.bindMatrix)
      const localEyes=new T.Vector3([-.0002,.0003,0][i],mouthHeight[i]+[.06825,.06685,.08135][i],
        mouthDepth[i]-[.024,.0133,.025][i]).sub(mesh.position).divide(mesh.scale).applyMatrix4(bindHead)
      people.push({
        hair:i<2?hairRig(mesh,head,bindHead,i):null,
        social:i<2?socialState(i):null,
        digits:performArms.map((arm,j)=>fingerPoses(arm,pose,j,i<2)),
        localEyes,eyePosition:new T.Vector3(),lookPoint:new T.Vector3(),
        eyeBind:new T.Matrix3().setFromMatrix4(new T.Matrix4().extractRotation(bindHead)),
        eyeSeed:19733+38131*i,fixUntil:0,microUntil:0,playerCheck:3+i*1.73,
        scanYaw:0,scanPitch:0,blinkDuration:.202+i*.009,
        lipPoint, breathe: guestBreath(scene,U.skyRatio),
        i,
        legs, toes, toeRest:i===1?toes.map(b=>b.quaternion.clone()):null,
        arm, swingArms, restArms, hipsBone, spine, neck, performArms,
        awe:0, flinch:0, peer:0, delight:0, anger:0, hands:0,
        legSpan: legs.map(([hip,knee,foot])=>{
          const a=hip.getWorldPosition(legA),b=knee.getWorldPosition(legB)
          return a.distanceTo(b)+b.distanceTo(foot.getWorldPosition(ankle))
        }),
        soles: legs.map(([, , foot]) => foot.getWorldPosition(new T.Vector3()).y),
        voice: speechMaterial(mesh, i, textures),
        blink: mesh.userData.blink,
        boots: legs.map(([, , foot]) =>
          body
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(foot.getWorldQuaternion(new T.Quaternion())),
        ),
        seat, side,
        target,
        p,
        body,
        model,
        mesh,
        low, depthMesh,
        high,
        scale,
        mixer,
        walk,
        sit,
        head,
        chest,
        pose,
        yaw: PI,
        turnRate: 0,
        lead: 0,
        speed: 0,
        travel: 0,
        cycle: stride * scale * (i === 1 ? strideRatio : 1),
        elapsed: 0,
        settle: 0,
        wait: 0, retryAt: 0,
        rest: 0,
        stance: legs.map(() => ({ anchor: new T.Vector3(), toe: new T.Vector3(), cycle: -1 })),
        blinkIn: 1.3 + i * .84,
        active: false,
        bounds: new T.Sphere(new T.Vector3(), 1.25),
        route: [
          point(3.24, 13),
          point(3.67, 8),
          point(3.7, 6),
          point(3.7, 3.43),
          point(1.65, 1.76),
          point(0, 0.95),
          point(0, -0.48),
        ],
      })
    }
  } finally {
    basis.dispose()
  }
  nav = navigation(1.55)
  scene.add(rig)
  // Retain decoded rigs and clips, never a live route or a meal from the old day.
  initialGuests=people.map(g=>({
    ...g,p:g.p.clone(),route:g.route.slice(),pose:g.pose.slice()
  }))
  guests = people
  if (DEBUG) Object.assign(window, { family: guests, advanceFamily, television, guestInWay })
}

export function familyProgress(final) {
  if(dialogueStage===22)return
  preloadVoices()
  requested ||= final
  if (!loading)
    loading = prepare().catch((e) => {
      loading = null
      console.error('Family preload', e)
      if (requested && retries++ < 2) setTimeout(() => familyProgress(true), 1800)
    })
}
let boyContact = false
export function familyBlocks(p, h, playerStep = false) {
  const boy = guests?.[2]
  if (
    playerStep &&
    dialogueStage<12 && !boyContact &&
    boy?.settle === 1 &&
    abs(h - boy.p.y) < 0.35 &&
    distance(p, boy.p) < 0.46
  ) {
    boyContact = true
    exchange([boy], 4)
  }
  return (company||guests)?.some((g) => g.active && abs(g.p.y - h) < 1.4 &&
    (distance(g.p,p) < (g.action ? 1.19 : .46) || (g.shins && distance(g.shins,p) < .39)))
}
// Test the swept step, including the space a guest is moving into at a chair.
export const movingFamily = () => requested ? (company||guests) : null
export function guestInWay(p, x, z) {
  if (!requested || !guests) return false
  for (const g of company||guests) {
    if (!g.active || abs(g.p.y - p.y) > .65) continue
    const d = hypot(x - g.p.x, z - g.p.z)
    if (d < (g.action ? 1.17 : .44) && d < distance(p, g.p)) return true
    if (g.shins) {
      const gap = hypot(x - g.shins.x, z - g.shins.z)
      if (gap < .36 && gap < distance(p,g.shins)) return true
    }
  }
  return false
}

// A stationary player can block the approach before the indoor grid starts.
// Try a short passing lane, checking both sides against the trail and rails.
function passOutside(g, player) {
  const p = g.p
  if (p.z < 1.4 || distance(p, player) > .65 || g.bypass) return
  const direction=g.leaving?1:-1
  for (const sign of [-1,1]) {
    const end = point(player.x + sign * .79, player.z + direction*.48)
    const start = point(end.x, p.z)
    let clear = true
    for (let j = 1; j <= 14 && clear; j++) {
      const q = j <= 7 ? p.clone().lerp(start,j/7) : start.clone().lerp(end,(j-7)/7)
      if (distance(q,player) < .49) clear = false
      if (q.z > 6) {
        const w = world(q.x,0,q.z)
        if (rounds.some(o => hypot(w.x-o.x,w.z-o.z) < o.r+.3)) clear = false
      } else if (q.z > 3.43) {
        if (q.x < 2.55 || q.x > 5.02) clear = false
      } else if (q.x > 4.6 || q.x < -.8 || obstacles.some(o =>
        o.hi > 0 && o.low < 1.6 && abs(q.x-o.x)<o.w+.27 && abs(q.z-o.z)<o.d+.27)) clear = false
    }
    if (!clear) continue
    while (g.route.length > 1 && (g.route[0].z-end.z)*direction<=0) g.route.shift()
    g.route.unshift(start,end)
    g.bypass = end
    break
  }
}
let deck, sofaTime
const threshold=point(0,-.48)
function patioRoute(g,avoid) {
  const indoors=g.p.z<-.54
  const approach=indoors ? nav.path(g.p,threshold,n=>n.y>0 || avoid?.(n)) : []
  if(indoors&&!approach.length&&distance(g.p,threshold)>.22)return false
  deck ??= deckPlanner(placements,obstacles)
  const outside=deck(indoors?threshold:g.p,g.target,avoid)
  if(!outside.length)return false
  g.route=approach.concat(outside)
  return true
}
function leaveSofa(g) {
  const [x,z,yaw]=placements[g.i?1:2]
  const along=(r,y=0)=>point(x+r*sin(yaw),z+r*cos(yaw),y)
  g.riseAt=null
  g.rising=false
  g.patio=true
  g.chairYaw=yaw
  g.seat=along(.076,.34)
  g.target=along(.87)
  g.shins=null
  g.anchor=null
  g.speed=g.wait=g.retryAt=0
  for(const foot of g.stance)foot.cycle=-1
  g.waitingPath=!patioRoute(g)
}
// Plan across the same deck/indoor seam in reverse. Leave the current
// route intact if a temporary blocker prevents a complete replacement.
function diningRoute(g,avoid){
  const outside=g.p.z>-.42
  const approach=outside ? deck(g.p,threshold,avoid) : []
  if(outside && !approach.length)return false
  const inside=nav.path(outside?threshold:g.p,g.target,n=>n.y>0 || avoid?.(n))
  if(!inside.length)return false
  g.route=approach.concat(inside)
  return true
}
function leavePatio(g,player,h){
  g.returning=true
  g.patio=g.lounge=g.rising=false
  g.riseAt=g.anchor=g.shins=null
  // Keep the meal closed until seated. Reuse the exact assigned chair and aisle point.
  g.seat=initialGuests[g.i].seat
  g.target=initialGuests[g.i].target
  g.speed=g.wait=g.retryAt=0
  for(const foot of g.stance)foot.cycle=-1
  g.waitingPath=!diningRoute(g,n=>abs(h-n.y)<1.45 && distance(n,player)<(n.z>0 ? .518 : .56)) && !diningRoute(g)
}
// Reuse the seated approach in reverse. The audience leaves the doorway
// clear and is spaced along the west side of the living room.
const watching=[[-1.56,-1.76],[-.67,-2.48],[-.51,-.88]]
// World-space snow corridor beyond the property. Keep the three walkers
// on the same side of the boulders before turning behind the spruce stand.
const forestExit=[[0,0],[.98,4.3],[2.55,7.85],[4.32,11.6],[5.22,16.2],
  [4.85,19.8],[5.18,22.6],[7.95,24],[9.1,27],[8.65,30]]
function visitRoute(g,avoid){
  const toSpeaker=g.watch==='speaker'
  if(toSpeaker)g.target=point(3.32,-1.12)
  const restrict=n=>avoid?.(n) || (toSpeaker && (hypot(n.x-1.28,n.z+1.12)<1.43 ||
    guests.some(o=>o!==g && o.active && o.p.y<1 && distance(o.p,n)<.66))) || (g.i!==2 && (n.y>0 || (n.x>-4.49 && n.x<-3.48 && n.z<-1.93)))
  if(g.leaving){
    const indoors=g.p.z<0 && (abs(g.p.x)>.57 || g.p.z<-.7)
    const approach=indoors ? nav.path(g.p,threshold,restrict) : []
    if(indoors && !approach?.length)return false
    const exit=g.path.slice().reverse().filter(q=>q.z>g.p.z+.08 && q.z>0)
    if(g.farewell)for(const [x,z] of forestExit)exit.push(local(x,0,z))
    else exit.push(local(0,0,0),point(1.4,24),point(1.2,29))
    g.target=exit.at(-1)
    g.route=approach.concat(exit)
    g.inside=g.p.z<0
    return true
  }
  if(g.santa)g.target=g.atSpeaker?point(1.28,-1.12):point(3.32,-1.12)
  const path=nav.path(g.p,g.target,restrict)
  if(!path?.length && distance(g.p,g.target)>.21)return false
  g.route=path||[]
  g.inside=true
  return true
}
function walkHome(g){
  if(!g.rising || g.settle>0)return
  g.anchor=g.shins=g.riseAt=null
  g.rising=false
  g.leaving=true
  g.path=initialGuests[g.i].route
  g.wait=g.speed=g.retryAt=0
  g.waitingPath=!visitRoute(g)
}

function departure(){
  const [man,woman,boy]=guests
  if(dialogueStage===12 && guests.every(g=>!g.watch && g.settle===1 && g.talking==null &&
      (!g.meal || (!g.meal.held && (g.meal.done || g.meal.t<0))))){
    dialogueStage=13
    for(const g of guests){
      g.farewell=true
      g.watch='farewell'
      if(g.meal)g.meal.departed=true
    }
    Promise.resolve(exchange([man],28)).then(()=>{
      if(guests[0]!==man)return
      dialogueStage=14
      for(const g of guests)g.riseAt=clock+[.32,0,.12][g.i]
      Promise.resolve(exchange([woman],29)).then(()=>{
        if(guests[0]===man)dialogueStage=15
      })
    })
  }
  // Start on the indoor walk. Keep the response in the same audio queue
  // entry so it follows the actual end of his clip regardless of door position.
  if(dialogueStage===15 && man.leaving && woman.leaving){
    dialogueStage=17
    Promise.resolve(exchange([man,woman],30)).then(()=>{
      if(guests[0]===man)dialogueStage=18
    })
  }
  // Reserve the next free dialogue slot on the final step, independently
  // of the adults' progress. Keep the longer outdoor farewell behind it.
  if(boy.leaving && boy.p.y>0 && boy.p.z< -1.98)boy.descendingHome=true
  if(boy.descendingHome && boy.p.y===0 && !boy.goodbyeQueued){
    boy.goodbyeQueued=true
    Promise.resolve(exchange([boy],37)).then(()=>{boy.goodbyeDone=true})
  }
  if(dialogueStage===18 && boy.goodbyeDone && woman.leaving && woman.p.z>=.42){
    dialogueStage=19
    Promise.resolve(exchange([woman],36)).then(()=>{
      if(guests[0]===man && dialogueStage===19)return exchange([man],38)
    }).then(()=>{
      if(guests[0]===man)dialogueStage=20
    })
  }
}
function audience(g,dtStep){
  if(g.tap && !party.dancing()){
    g.tap=min(1.34,g.tap+dtStep)
    if(g.tap<1.34)return
    g.tap=0
  }
  if(g.i<2 && g.watch==='watch' && party.state==='LEAVING' && !party.exited)return
  if(party.dancing()){
    if(!g.watch && g.settle===1 && (g.i===2 || (g.returning && (g.meal?.wineOnly || g.meal?.departed) &&
       (g.meal.done || g.meal.t<0) && !g.meal.held))){
      g.watch='react'
      g.riseAt=clock+[.14,2.17,.55][g.i]
    }
    if(g.watch==='react' && g.rising && !g.settle){
      g.riseAt=g.anchor=g.shins=null
      g.rising=false
      g.watch='approach'
      g.target=point(...watching[g.i])
      g.speed=g.wait=g.retryAt=0
      g.waitingPath=!visitRoute(g)
    }
    if(g.watch==='approach' && !g.waitingPath && !g.route.length)g.watch='watch'
  }else if(g.watch && g.watch!=='return'){
    // An interrupted rise reverses in the same chair, even on frame one.
    g.riseAt=null
    g.rising=false
    g.watch='return'
    g.target=initialGuests[g.i].target
    if(!g.settle){
      g.anchor=null
      g.route=[]
      g.speed=g.wait=g.retryAt=0
      g.waitingPath=!visitRoute(g)
    }
  }
  if(g.watch==='return' && g.settle===1)g.watch=null
}
function routeInside(g, avoid) {
  if(g.santa || g.watch)return visitRoute(g,avoid)
  if(g.returning)return diningRoute(g,avoid)
  if(g.patio)return patioRoute(g,avoid)
  const path = nav.path(g.p, g.target, g.lounge
    ? n => n.y > 0 || (n.x > -4.49 && n.x < -3.48 && n.z < -1.93) || avoid?.(n)
    : avoid)
  if (!path.length) return
  g.route = path
  g.inside = true
}
function floor(p) {
  if (p.z > 6) {
    const w = world(p.x, 0, p.z)
    return ground(w.x, w.z)
  }
  if (p.z > 3.95) return -(p.z - 3.95) * 0.43
  if (p.z < -6.46 && p.x > -4.5) return 3.125
  if (p.x < -3.48 && p.x > -4.49 && p.z < -1.98) return clamp((-p.z - 1.98) / 4.5) * 3.125
  return p.z < -3.1 && p.x < -5.4 ? 0.021 : 0
}
// Shared scratch space. Updating only the end joint refreshes its ancestors
// once, even on frames where the walk clip and the IK layer both run.
const ankleFrame=new T.Quaternion(),bootFrame=new T.Quaternion(),soleFrame=new T.Quaternion()
const legA=new T.Vector3(),legB=new T.Vector3(),ankle=new T.Vector3(),footGoal=new T.Vector3()
const travelAxis=new T.Vector3(),correction=new T.Vector3(),toeOffset=new T.Vector3()
function readChain(chain, aligned=false) {
  if (aligned) chain[2].updateWorldMatrix(true,false)
  else chain[2].getWorldQuaternion(bootFrame)
  legA.setFromMatrixPosition(chain[0].matrixWorld)
  legB.setFromMatrixPosition(chain[1].matrixWorld)
  ankle.setFromMatrixPosition(chain[2].matrixWorld)
}
// Analytic two-link leg correction. Plant alternating boots on actual tread
// centers and clear each riser during the swing portion of the walk clip.
function climb(g, inside) {
  const run = inside ? 0.265 : 0.379,
    rise = inside ? 3.125 / 17 : 0.156
  const progress = ((inside ? -1.98 : 5.837) - g.p.z) / run
  const steps = inside ? 17 : 5
  const weight = sm(0,.76,min(progress,steps-progress))
  if (!weight) return
  g.model.position.y -= 0.06 * weight
  const forward=travelAxis.set(0,0,1).applyQuaternion(g.body.getWorldQuaternion(ankleFrame))
  const origin=toeOffset.setFromMatrixPosition(g.body.matrixWorld)
  for(let side=0;side<2;side++){
    const leg=g.legs[side]
    readChain(leg)
    const a=legA,b=legB,c=ankle
    const descending=cos(g.yaw)>0
    const phase = ((descending?steps-progress:progress) + side + 2) % 2
    const lift = clamp(phase - 1)
    const clearance = sin(PI * lift)
    const planted = progress + (descending?-1:1)*(-phase + 0.5 + 2 * lift * lift * (3 - 2 * lift))
    const target = footGoal.copy(c)
      .addScaledVector(forward, (planted - progress) * (descending?-run:run) - 0.04 - correction.subVectors(c,origin).dot(forward))
    target.y = (inside ? 0 : -5 * rise) + (planted + 0.5) * rise + g.soles[side] + .124 * clearance*clearance
    target.lerp(c, 1 - weight)
    plant(leg, target, forward, a, b, c, bootFrame)
  }
}
// The arm and leg chains are direct, uniformly scaled children. Solve both
// links in their parent frames. No traversal of a freshly rotated skeleton
// or allocation of temporary matrices between the two links.
const ikAxis=new T.Vector3(),ikUpper=new T.Vector3(),ikFrom=new T.Vector3()
const ikParent=new T.Quaternion(),ikTurn=new T.Quaternion(),ikFrame=new T.Matrix4()
const hingeAxis=new T.Vector3(),hingeNormal=new T.Vector3(),hingeFrame=new T.Quaternion()
function linkFrame(link,bind){
  link.normalize()
  hingeNormal.crossVectors(hingeAxis,link)
  return hingeFrame.setFromRotationMatrix(ikFrame.makeBasis(hingeAxis,link,hingeNormal)).multiply(bind)
}
function plant(chain, target, forward, a, b, c, orientation) {
  const [hip,knee,foot]=chain
  const thigh=a.distanceTo(b), shin=b.distanceTo(c)
  const axis=ikAxis.subVectors(target,a)
  const length=clamp(axis.length(),abs(thigh-shin)+.001,thigh+shin-.001)
  if(axis.lengthSq()<1e-12)return
  axis.normalize()
  const along=(thigh*thigh-shin*shin+length*length)/(2*length)
  const upper=ikUpper.copy(forward).addScaledVector(axis,-forward.dot(axis))
  if(upper.lengthSq()<1e-10)return
  upper.setLength(Math.sqrt(max(0,thigh*thigh-along*along))).addScaledVector(axis,along)
  const lower=axis.multiplyScalar(length).sub(upper)
  // Sampling the endpoint already updated the entire chain above it.
  const parent=ikParent.setFromRotationMatrix(ikFrame.extractRotation(hip.parent.matrixWorld)).invert()
  if(chain.hinge){
    // Both bones rotate about the same lateral hinge. Solving absolute
    // frames removes any inherited twist from the blended walk/sit pose.
    hingeAxis.crossVectors(upper,lower).normalize()
    hip.quaternion.multiplyQuaternions(parent,linkFrame(upper,chain.hinge[0]))
    parent.copy(hingeFrame).invert()
    knee.quaternion.multiplyQuaternions(parent,linkFrame(lower,chain.hinge[1]))
    foot.quaternion.copy(hingeFrame).invert().multiply(orientation)
    return
  }
  const from=ikFrom.copy(knee.position).applyQuaternion(hip.quaternion).normalize()
  hip.quaternion.premultiply(ikTurn.setFromUnitVectors(from,upper.applyQuaternion(parent).normalize()))
  parent.premultiply(ikTurn.copy(hip.quaternion).invert())
  from.copy(foot.position).applyQuaternion(knee.quaternion).normalize()
  knee.quaternion.premultiply(ikTurn.setFromUnitVectors(from,lower.applyQuaternion(parent).normalize()))
  foot.quaternion.copy(ikTurn.copy(knee.quaternion).invert().multiply(parent).multiply(orientation))
}
// Two short side steps into the gap, then hold both boots in cabin space
// while the hips move back. Offsets are measured from the cushion center.
// The oak top starts at 683 mm, leaving only ~145 mm between
// the tucked cushion and its edge. Open a passage before stepping
// sideways. Scoot back in only after both thighs clear the underside.
const passage=[.272,.249]
function chairPull(i,phase){
  // The rail must follow the *second* boot into the table, never
  // overtake a planted heel. Reverse the same order when pulling out.
  return passage[i]*sm(0,.155,phase)*(1-sm(.825,1,phase))
}
// Divide the final yaw into short alternating steps. One sole keeps its
// heading and anchor through each arc while the other clears the rug.
// Preserve the measured ankle when interpolating a foot target. Mutating
// that sample before plant() changes the apparent length of the shin.
const supportFoot=new T.Vector3()
const pivotAxis=new T.Vector3(0,1,0),pivotFrame=new T.Quaternion()
// The sofa's front roll begins at cabin X = 1.942. Leave room for the
// boot and folded trouser cuff even on a long swing into or out of the
// pivot. Shorten along the stride, preserving the width of the stance.
function atSofa(g){
  return g.i===1 && g.lounge && g.p.x>1.15 && abs(g.p.z+4.08)<.97
}
function sofaClearance(g,target,facing){
  const x=correction.copy(target).applyMatrix4(toCabin).x
  if(x<=1.686)return
  const excess=x-easeBend(x,1.686,16)
  const dx=sin(g.yaw)
  const stride=correction.set(0,0,1).applyQuaternion(facing)
  target.addScaledVector(stride,-excess*dx/max(.18,dx*dx))
}
function clearSole(g,index,target,boot){
  const side=index?-1:1
  const rotation=soleFrame.copy(boot).multiply(ikTurn.copy(g.boots[index]).invert())
  const heel=g.soles[index]*heelSupport(rotation,side)
  // When leaving a pivot, the boot and the toe unroll at different
  // rates. Check the tread and the curved tip in the toe's own frame.
  const toe=g.toes[index]
  const base=correction.copy(toe.position).applyQuaternion(boot).y*g.scale
  const bind=ikTurn.copy(g.boots[index]).multiply(g.toeRest[index])
  rotation.copy(boot).multiply(toe.quaternion).multiply(bind.invert())
  const up=correction.set(0,1,0).applyQuaternion(rotation.invert())
  const pad=.019*up.y-.030*side*up.x-.006*up.z
  const tip=.005*up.y-.020*side*up.x-.071*up.z
  const tread=.014*up.y-.030*side*up.x-.041*up.z
  target.y=max(target.y,g.p.y+max(heel,max(pad,tread,tip)-base))
}
function turnAtChair(g){
  const error=wrap(g.yaw-(g.patio?g.chairYaw:g.lounge?-PI/2:-g.side*PI/2))
  const amount=abs(error)/.55
  const nearSofa=atSofa(g)
  const settle=nearSofa ? sm(.31,.91,amount) : 1
  const rest=nearSofa ? sm(0,.94,g.rest) : g.rest
  const facing=g.body.getWorldQuaternion(ankleFrame)
  for(let j=0;j<2;j++){
    const odd=j===(g.i?1:0)?1:0
    const base=2*Math.floor((amount+odd)/2)-odd
    const step=sm(0,1,amount-base)
    const heading=base<0 ? 0 : base===0 ? step : base-1+2*step
    const offset=(error<0?-1:1)*heading*.55*settle-error
    const q=pivotFrame.copy(facing).multiply(soleFrame.setFromAxisAngle(pivotAxis,offset))
    const sign=j?-1:1
    const lift=base<0?0:.041*sin(PI*step)*settle
    const leg=g.legs[j]
    readChain(leg)
    const target=footGoal.set((g.lounge?.135*g.scale:.112)*sign,g.soles[j]+lift,(g.lounge?.06*g.scale:.032)*sign).applyQuaternion(q)
      .add(correction.setFromMatrixPosition(g.body.matrixWorld)).lerp(ankle,1-rest)
    const forward=travelAxis.set(0,0,1).applyQuaternion(q)
    if(leg.hinge){
      if(nearSofa)sofaClearance(g,target,facing)
      // The knee leads slightly outboard and follows part of the boot's
      // pivot. Blend in from the walk instead of inheriting the whole turn.
      forward.lerp(correction.set(.068*sign,0,1).applyQuaternion(facing),1-.48*rest)
      if(settle<1)forward.lerp(correction.set(.068*sign,0,1).applyQuaternion(q),1-settle)
    }
    bootFrame.slerp(q.multiply(g.boots[j]),rest)
    if(nearSofa)clearSole(g,j,target,bootFrame)
    plant(leg,target,forward,legA,legB,ankle,bootFrame)
  }
}
const chairBoots=[new T.Vector3(),new T.Vector3()]
function chairSteps(g, phase) {
  const facing = g.body.getWorldQuaternion(ankleFrame)
  const forward = travelAxis.set(.055*g.adjust,0,1).applyQuaternion(facing)
  let lower=0
  for(let side=0; side<2; side++){
    const lead = side === (g.side > 0 ? 1 : 0)
    const start = lead ? 0.025 : 0.135
    const first = sm(lead?.004:start, start + 0.11, phase),
      second = sm(start + 0.22, start + 0.33, phase)
    const stride = 0.5 * (first + second)
    const lift = sin(PI * first) + sin(PI * second)
    const lateral = g.side * (side ? -1 : 1)
    const z = g.anchor.z + (g.seat.z - g.anchor.z) * stride + lateral * 0.112
    // Lift one boot at a time as the chair slides in. Keep the earlier
    // sidesteps independent of the travelling cushion.
    const scoot=lead?sm(.71,.835,phase):sm(.835,.96,phase)
    const reach=(g.i?.28:.31)+(lead?.025:-.025)-passage[g.i]*(1-scoot)
    const height=g.p.y+g.soles[side]+.067*lift+.034*sin(PI*scoot)
    const target=chairBoots[side].set(g.seat.x-g.side*reach,height,z).applyMatrix4(cabinFrame)
    // Use the stricter of the two leg lengths to keep both knees soft
    // at maximum stride. Only the approach can exceed the leg span.
    if(phase<.56){
      const hip=g.legs[side][0].getWorldPosition(legA)
      const dx=target.x-hip.x,dz=target.z-hip.z
      const span=g.legSpan[side]-.009
      const excess=hip.y-target.y-Math.sqrt(max(0,span*span-dx*dx-dz*dz))
      lower=max(lower,excess)
    }
  }
  if(lower>0)g.model.position.y-=min(.055,lower)*sm(0,.065,phase)*(1-sm(.465,.56,phase))
  for(let side=0;side<2;side++){
    const leg=g.legs[side],target=chairBoots[side]
    const lateral=g.side*(side?-1:1)
    const blend=sm(0,lateral<0?.066:.12,phase)
    readChain(leg,blend===1)
    const a=legA,b=legB,c=ankle
    if(blend<1 && g.rest>.001){
      const sign=side?-1:1
      const support=correction.set(g.anchor.x-g.side*.032*sign,g.p.y+g.soles[side],g.anchor.z+.112*lateral).applyMatrix4(cabinFrame)
      supportFoot.copy(c).lerp(support,g.rest)
      bootFrame.slerp(soleFrame.copy(facing).multiply(g.boots[side]),g.rest)
    }
    target.lerp(g.rest>.001 && blend<1?supportFoot:c, 1 - blend)
    const sole=soleFrame.copy(facing).multiply(g.boots[side])
    plant(leg, target, forward, a, b, c, blend===1 ? sole : bootFrame.slerp(sole,blend))
  }
}
// Measurements of the walk clip put flat support at .35-.59 and the last
// loaded toe at .73, half a cycle apart. Transfer the pin from heel to toe
// before releasing it. Never hold a world-space anchor across a sharp pivot.
function groundStride(g,d) {
  const facing=g.body.getWorldQuaternion(ankleFrame)
  const forward=travelAxis.set(0,0,1).applyQuaternion(facing)
  const detail=1-sm(7.5,10,d)
  const nearSofa=atSofa(g)
  for(let index=0;index<2;index++){
    const contact=g.travel+(index?.17:.67)
    const cycle=Math.floor(contact),phase=contact-cycle
    const load=sm(0,.055,phase)*(1-sm(.32,.417,phase))
    if(!load && g.rest<.001 && !nearSofa)continue
    const leg=g.legs[index], state=g.stance[index]
    readChain(leg)
    const a=legA,b=legB,c=ankle,orientation=bootFrame
    const toe=toeOffset.copy(g.toes[index].position).multiplyScalar(g.scale).applyQuaternion(orientation)
    if(state.cycle!==cycle){
      state.cycle=cycle
      state.anchor.copy(c)
      state.toe.copy(toe)
    }
    const lift=sm(.235,.34,phase)
    correction.subVectors(state.anchor,c).addScaledVector(state.toe,lift).addScaledVector(toe,-lift)
    correction.y=0
    const weight=load*(1-sm(.055,.16,correction.length()))*detail
    const target=footGoal.copy(c).addScaledVector(correction,weight)
    const flat=leg.hinge?sm(.04,.09,phase):1
    target.y+=clamp(g.p.y+g.soles[index]-c.y,-.008,.008)*flat*weight*(1-lift)
    if(g.p.z>6 && load>0){
      const slope=ground(target.x,target.z)-g.p.y
      target.y+=clamp(slope,-.095,.095)*weight
    }
    if(g.rest>.001){
      const neutral=correction.set((index?-.135:.135)*g.scale,g.soles[index],(index?-.06:.06)*g.scale)
        .applyMatrix4(g.body.matrixWorld)
      target.lerp(neutral,g.rest*detail)
      orientation.slerp(soleFrame.copy(facing).multiply(g.boots[index]),g.rest*detail)
    }
    if(leg.hinge){
      if(nearSofa){
        sofaClearance(g,target,facing)
        clearSole(g,index,target,orientation)
      }
      forward.set(index?-.068:.068,0,1).applyQuaternion(facing)
    }
    plant(leg,target,forward,a,b,c,orientation)
  }
}
// Reverse the actual chair approach, including the alternating foot plants.
// Reserve the deeper sofa place for the first guest through the narrow aisle.
function leaveTable(g) {
  g.lounge = true
  g.anchor = null
  g.model.position.x = 0
  g.seat = point(g.i ? 2.225 : 2.265, g.i ? -4.08 : -2.88, .455)
  g.target = point(1.60, g.seat.z)
  g.speed = g.wait = g.retryAt = 0
  for (const foot of g.stance) foot.cycle = -1
  routeInside(g)
}

// As the pelvis retreats to the cushion, keep the heels on the rug.
// Set one foot a little farther forward and let the knees open slightly.
// Compression and pelvis travel use a single support curve. The cushion
// starts to unload before the hips rise and rebounds once after landing.
function cushionLoad(g){
  const p=g.settle
  if(g.rising)return sm(.6,.93,p)
  return sm(.665,.855,p)+.17*sm(.74,.85,p)*(1-sm(.85,.99,p))
}
// The walk key at the instant the path finishes is arbitrary. Replace
// its pelvis translation during the load transfer. The hips travel back
// over the heels before the centre of mass drops to the cushion. On the
// way up the torso leans first, then the pelvis moves over the ankles.
function sofaSupport(g,phase){
  const blend=sm(0,.16,phase)
  const rest=sm(0,.94,g.rest)
  const contact=(rest+(1-rest)*blend)*(1-sm(.68,.844,phase))
  if(!contact)return
  const pelvis=g.hipsBone, offset=g.model.position
  const midpoint=correction.copy(g.legs[0][0].position).lerp(g.legs[1][0].position,.5)
    .applyQuaternion(pelvis.quaternion).add(pelvis.position).multiplyScalar(g.scale).add(offset)
  // Allow for the longest rear placement and the small hip roll as the
  // opposite foot lifts. Keep a few degrees of flexion in the loaded knee.
  const neutral=min(g.legSpan[0]+g.soles[0],g.legSpan[1]+g.soles[1])-.032
  const depth=sm(.24,.82,phase)
  const height=neutral+(g.seat.y-g.p.y+.107-neutral)*depth
  const retreat=sm(0,.848,phase)
  const hipX=phase?g.anchor.x+(g.seat.x-g.anchor.x)*retreat:g.p.x
  offset.z+=(g.p.x-hipX-midpoint.z)*contact
  offset.y+=(height-midpoint.y)*contact
}
function sofaPose(g, phase) {
  const facing = g.body.getWorldQuaternion(ankleFrame)
  const rest=g.i===1 && !g.patio ? sm(0,.94,g.rest) : g.rest
  if(g.i===1 && !g.patio){
    // Continue the last planted pivot in cabin space while the residual
    // few degrees of pelvis yaw settle above the feet.
    facing.multiply(pivotFrame.setFromAxisAngle(pivotAxis,wrap(-PI/2-g.yaw)))
  }
  for(let index=0;index<2;index++){
    const sign = index ? -1 : 1
    const leg=g.legs[index]
    readChain(leg)
    const a=legA,b=legB,c=ankle
    const shift = index === g.i ? 0 : .12
    const weight = shift ? sm(.145,g.patio?.316:.284,phase) : sm(0,.145,phase)
    // Draw each foot back under the knees before loading it. Lift only
    // the moving boot. Keep the opposite foot planted during the transfer.
    const tuck=g.rising ? 1-sm(.84-shift,.99-shift,phase) : 0
    const spread=leg.hinge ? .068+.052*weight : .12
    const forward = travelAxis.set(spread * sign+.075*g.adjust, 0, 1).applyQuaternion(facing)
    // A paused walk key may have the thigh pointing *behind* the planted
    // ankle. Keep the bend plane continuous with the final pivot instead.
    if (weight < 1 && !leg.hinge) forward.lerp(correction.subVectors(b,a).normalize(), 1-weight)
    const height=g.p.y + g.soles[index] + .042 * sin(PI*weight)
    const target=footGoal
    if(g.patio){
      const yaw=g.chairYaw, reach=.588-.24*shift-.036*tuck
      target.set(g.seat.x+sin(yaw)*reach+cos(yaw)*sign*.134,
        height+.018*sin(PI*tuck),g.seat.z+cos(yaw)*reach-sin(yaw)*sign*.134)
    }else{
      // Both calves must clear the sofa's rounded front roll, even on
      // the shorter rear step when drawing the heels underneath the hips.
      const reach=(g.i?.454:.507)-.16*shift-(index===g.i?.041:.022)*tuck
      target.set(g.seat.x-reach,height+.023*sin(PI*tuck),g.seat.z+sign*(g.i?.123:.16))
    }
    // During the handoff from walking, the supporting boot stays on the
    // floor at the approach anchor while the other follows a short arc.
    if(weight<1){
      const stand=correction.set(sign*.135*g.scale,g.soles[index],sign*.06*g.scale)
        .applyQuaternion(facing).add(supportFoot.copy(g.anchor).applyMatrix4(cabinFrame))
      supportFoot.copy(c).lerp(stand,rest)
      target.y+=.032*sin(PI*weight)*(1-weight)
    }
    target.applyMatrix4(cabinFrame)
    if(weight<1)target.lerp(supportFoot,1-weight)
    const lock=weight+(1-weight)*rest
    const q = bootFrame.slerp(soleFrame.copy(facing).multiply(g.boots[index]), lock)
    plant(leg, target, forward, a, b, c, q)
  }
}

const toCabin=cabinFrame.clone().invert()
// Story beats use the existing encounter clock. Advance even for a culled
// actor so turning back to a guest never restarts a surprise or applause.
function reactions(g,dt){
  const i=g.i, santa=company?.[3]
  if(!g.march && !g.dismay && !g.social?.upset && !santa && !g.patio && !g.awe && !g.anger && !g.delight && !g.hands)return
  const outside=mountainFace && g.patio && g.p.z>.22
  if(outside){
    g.discovery??=clock-dt
    const age=clock-g.discovery
    const seated=sm(.29,.85,g.settle)
    if(seated>.5 && age>=0)g.inChairAt??=clock
    const beat=clock-(g.inChairAt??clock)
    // A second, smaller response when they can take in the full figure.
    const startle=i ? sm(.04,.31,age)*(1-sm(.49,1.65,age))
      : sm(.23,1.05,age)*(1-sm(1.38,2.57,age))
    const recognition=seated*sm(0,.46,beat)*(1-sm(.61,2.84,beat))
    g.awe=min(1,sm(0,.22,age)*(.34+.21*seated)+.42*startle+.37*recognition)
    g.flinch=min(1,startle+(i?.65:.41)*recognition*sm(.4,1,age))
    // Brief exchanges only. A whole line of dialogue can last several seconds.
    const glanceAt=beat-(i?1.09:1.34)
    const sec=g.talking===(i?16:17)?g.voice.seconds:0
    const glance=max(sm(0,.35,glanceAt)*(1-sm(.63,1.07,glanceAt)),
      sm(1.9,2.21,sec)*(1-sm(2.46,2.95,sec)))
    g.peer=T.MathUtils.damp(g.peer,seated*glance,9,dt)
  }else if(g.awe || g.flinch){
    g.peer*=Math.exp(-dt*5)
    g.awe*=Math.exp(-dt*4.1)
    g.flinch*=Math.exp(-dt*6)
    if(g.awe<.001)g.awe=g.flinch=g.peer=0
  }
  const dancing=santa && party.dancing()
  if(dancing)g.danceAt??=clock
  const watching=g.watch==='watch' && dancing
  if(watching)g.watchAt??=clock
  const reaction=santa?.entered && !santa.leaving && (i!==2 || g.p.y<.35)
  if(reaction || g.delight || g.anger || g.social?.upset){
    if(i===0){
      // Even after the room quiets down, he remains visibly put out.
      let anger=g.danceAt!=null ? .54 : reaction?.12:0
      if(dancing)anger=.10+.84*max(sm(1.45,7.8,clock-(g.watchAt??clock)),
        1-sm(.5,3.6,party.interventionIn))
      else if(g.social.upset && (g.danceAt!=null || g.farewell))
        anger=.41+.57*g.social.upset-.29*g.social.shock
      g.anger=T.MathUtils.damp(g.anger,anger,2.4,dt)
      if(!anger && g.anger<.001)g.anger=0
    }else{
      const joy=reaction ? dancing ? santa.action===2?1:.73:.24 : 0
      g.delight=T.MathUtils.damp(g.delight,joy,joy?4.6:2.6,dt)
      if(!joy && g.delight<.001)g.delight=0
    }
  }
  if(i===0 && (dancing || g.march)){
    const going=g.watch==='speaker'
    if(going)g.marchAt??=clock
    const intent=going?1:watching ? 1-sm(.1,.94,party.interventionIn):0
    g.march=T.MathUtils.damp(g.march||0,intent,intent?8:4.7,dt)
    if(g.march<.001)g.march=0
  }
  if(watching || g.hands || g.dismay){
    musicReaction(g,watching,dt)
  }
}

// Add torso movement before solving contact points. No root displacement
// on the stairs or during a drink. The gait clock still drives both soles.
function actingPose(g,t,stairs,inhale){
  const i=g.i
  if(g.awe){
    const impulse=g.flinch*(.35+.65*t)
    const shift=g.awe*t
    const lean=i ? .073*shift-.065*impulse : -.098*shift-.116*impulse
    g.spine.rotateX(lean)
    g.chest.rotateX(.56*lean)
    g.neck.rotateX(-.044*impulse)
    g.head.rotateZ((i?.09:-.043)*shift)
    g.chest.rotateY((i?-.051:.039)*impulse)
    const breath=shift*sin(clock*(i?3.2:2.65)+i)*.013
    g.chest.rotateX(breath)
    for(let j=0;j<2;j++){
      const shoulder=g.performArms[j][0].parent
      shoulder.rotateX((i?.11:.16)*impulse)
      shoulder.rotateZ((j?-1:1)*((i?.115:.07)*impulse+breath))
    }
  }
  if(g.anger){
    const strength=g.anger
    const age=clock-(g.danceAt??clock)
    const shake=(1-g.social.upset)*sm(.55,.96,sin(1.55*age-.4))
    const sigh=sm(.52,.99,sin(age*.99))*(1-g.voice.y)
    const imbalance=stairs||g.tap ? 0 : strength*(1-t)*sin(1.78*clock+.39*sin(clock*2.7))
    g.spine.rotateZ(.046*imbalance)
    g.neck.rotateZ(-.021*imbalance)
    g.chest.rotateX(strength*(.04+.063*sigh-.021*inhale))
    g.head.rotateX(strength*(.067*sigh-.042))
    g.head.rotateY(strength*.115*shake*sin(10*age))
    g.head.rotateZ(-.037*strength)
    for(let j=0;j<2;j++)g.performArms[j][0].parent.rotateX(.085*strength*(1-sigh))
  }else if(g.delight){
    const joy=g.delight, boy=i===2
    const beat=g.sway ? g.rhythm*2 : clock*(boy?9.6:8.1)+.38*sin(clock*2.1)
    const laugh=joy*sm(-.25,.88,sin(clock*2.4+i))
    g.chest.rotateX(.031*laugh*sin(beat*1.7)-.037*joy)
    g.head.rotateX(-.05*laugh+.023*joy*cos(beat))
    g.head.rotateZ(joy*(boy?-.043:.057)*sin(1.77*clock))
  }
}

// A9 track, 128 BPM. Follow the media clock even if music was already
// playing. Carry the last impulse through silence, ignoring the seek to 0.
const beatRate=128/60
function musicReaction(g,watching,dt){
  const woman=g.i===1,boy=g.i===2
  if(watching){
    const sample=(speakerTime()-.12)*beatRate
    if(g.musicBeat==null)g.musicBeat=sample
    else{
      const next=g.musicBeat+beatRate*dt
      // Keep the nearest eight-beat phrase through a loop or media stall.
      const error=sample-next
      g.musicBeat=next+(error-8*Math.round(error/8))*(1-Math.exp(-dt*12))
    }
  }else if(g.stopAt==null){
    g.stopAt=clock
    g.lastBeat=g.musicBeat
    g.lastSway=g.sway
  }
  const age=watching?0:clock-g.stopAt
  const time=clock-g.watchAt
  const dancing=woman||boy?1:1-sm(.21,.88,g.anger)
  g.sway=watching ? sm(0,.65,time)*dancing :
    g.lastSway*(1-sm(0,woman?.68:.48,age))
  const beat=watching?g.musicBeat:g.lastBeat+.21*beatRate*(1-Math.exp(-age/.21))
  g.rhythm=PI*(beat-(woman?.085:boy?.023:.16))+(woman?0:PI)
  if(boy){
    g.surprise=watching?0:sm(.04,.24,age)*(1-sm(.34,.62,age))
    g.dismay=watching?0:sm(.17,.54,age)*(1-sm(.75,1.82,age))
  }
  const respond=woman && g.watch==='watch' && !watching
  if(woman){
    g.surprise=respond ? sm(.03,.23,age)*(1-sm(.46,1.32,age)) : 0
    g.protest=respond ? sm(.31,.98,age)*(1-sm(2.18,3.57,age)) : 0
    g.dismay=T.MathUtils.damp(g.dismay||0,respond?sm(.28,1.09,age):0,3.6,dt)
    if(g.dismay<.001)g.dismay=0
  }
  const release=respond ? sm(2.34,3.47,age) : sm(0,.52,age)
  if(watching)g.handLift=sm(0,.56,time)
  g.hands=g.handLift*(1-release)
  if(!watching && !g.hands)g.sway=0
}

// Shift the pelvis between the boots before the existing two-link leg
// solve. The shoulders counter-rotate and the head follows a little later.
function danceBody(g){
  const woman=g.i===1, boy=g.i===2, p=g.rhythm, ask=g.protest||0, catchBeat=g.surprise||0
  // The downbeat compresses the supporting knee. Lag the hip turn and
  // let the shoulders catch up on the offbeat over an eight-beat phrase.
  const phrase=sin(.25*p+.42*sin(clock*.87+g.i))
  const energy=g.sway*(.87+.13*phrase)
  const shift=cos(p-(woman?.27:boy?.17:.38))
  const side=energy*shift*(1.19-.19*shift*shift)
  const turn=energy*sin(p-.56+.16*phrase)
  const pulse=cos(2*p-.19)
  const down=energy*(.5+.5*pulse)*(boy?1.32:woman?1:.86)
  const accent=energy*sin(2*p-.87)*(.63+.37*phrase)
  const shrug=ask*(.73+.27*sin(5.4*clock))
  g.model.position.x+=(woman?.071:boy?.032:.052)*side
  g.model.position.y-=(woman?.054:boy?.042:.041)*down+.018*energy
  g.model.position.z+=.018*turn+.008*accent-.023*catchBeat
  g.hipsBone.rotateZ((woman?.092:.058)*side)
  g.hipsBone.rotateY((woman?.15:.103)*turn)
  g.spine.rotateZ((woman?-.136:-.086)*side-.041*ask)
  g.spine.rotateX(.081*down-.08*catchBeat+.061*ask)
  g.chest.rotateY((woman?-.26:boy?-.14:-.23)*turn+.09*ask+.043*accent)
  g.chest.rotateX(-.041*energy-.049*shrug)
  g.neck.rotateZ(.033*side+.087*ask)
  g.head.rotateX(.048*energy*cos(2*p-.79)-.05*catchBeat)
  g.head.rotateZ(.043*turn+.065*ask)
  for(let j=0;j<2;j++){
    const sign=j?-1:1
    const shoulder=g.performArms[j][0].parent
    shoulder.rotateZ(sign*(.095*shrug+.038*catchBeat)+.047*side)
    shoulder.rotateX(.084*turn*sign-.047*down+.052*accent)
    shoulder.rotateY(sign*(.039*side-.046*accent))
  }
}

// The stride phase is distance driven. Compress under each heel on the
// same phase as the footstep, with a little extra load on the left boot.
function marchPose(g,cycle,d){
  const intent=g.march, stride=g.gait*intent*(1-g.rest)
  const pace=2*PI*cycle
  const support=cos(pace-.24)
  const impact=stride*sm(.16,1,cos(2*pace-.62))*(.84+.16*support)
  const recoil=g.tap && party.stoppedByMan ? sm(.68,.8,g.tap)*(1-sm(.83,1.23,g.tap)) : 0
  const lean=stride*(.112+.014*support)-.068*recoil
  g.model.position.y-=.013*impact
  g.model.position.x-=.012*stride*support
  g.hipsBone.rotateZ(-.026*support*stride)
  g.spine.rotateX(lean)
  g.chest.rotateX(.036*stride+.043*impact)
  g.neck.rotateX(-.74*lean)
  g.chest.rotateY(-.073*stride*support)
  g.head.rotateZ(.047*recoil-.018*support*stride)
  const effort=intent*(1-sm(6,10,d))
  for(let j=0;j<2;j++){
    const sign=j?-1:1, arm=g.performArms[j]
    arm[0].parent.rotateZ(sign*(.117*intent+.038*impact))
    arm[0].parent.rotateX(.081*intent-.068*recoil)
    arm[0].rotateZ(-sign*.07*intent)
    arm[0].rotateX(.098*stride*sin(pace-.24)*sign)
    arm[1].rotateZ(sign*(.18*intent+.065*stride*sign*support))
    if(effort)articulateHand(g,j,effort,1.19+.074*impact,0)
  }
}

// Seated palm support. Work in the solved hip-to-knee frame, in metres.
// The contact band on each scan is measured over the clothed thigh, not
// the joint centre. +Y is along the digits and +Z faces out of the palm.
const lapAxis=new T.Vector3(),lapUp=new T.Vector3(),lapSide=new T.Vector3()
const lapHip=new T.Vector3(),lapGoal=new T.Vector3(),lapForward=new T.Vector3()
const lapTurn=new T.Quaternion(),lapTwist=new T.Quaternion()
// Left/right wrist clearance and palm slope over the trousers. Values
// include the skin below each wrist joint and the curled finger pads.
// Different seat heights change which part of the thigh supports the hand.
const lapProfiles=[
  {radius:[.147,.149],offset:.039,
    chair:{reach:0,    pad:[.008,.007],pitch:[-.065,-.065]},
    sofa: {reach:.062, pad:[.033,.035],pitch:[.109,.095]},
    patio:{reach:.106, pad:[.045,.047],pitch:[.183,.179]}},
  {radius:[.117,.119],offset:.026,
    chair:{reach:.050, pad:[.020,.018],pitch:[.004,.033]},
    sofa: {reach:.091, pad:[.032,.032],pitch:[.116,.135]},
    patio:{reach:.106, pad:[.038,.037],pitch:[.168,.180]}}
]
const palmX=new T.Vector3(), palmY=new T.Vector3(), palmZ=new T.Vector3()
const lapY=new T.Vector3(0,1,0)
function fingerPoses(arm,pose,j,seated){
  const fingers=[]
  const side=j?'Right':'Left',sign=j?-1:1
  for(const [digit,name] of ['Index','Middle','Ring','Pinky','Thumb'].entries()){
    for(let joint=0;joint<3;joint++){
      const bone=arm[2].getObjectByName(side+'Hand'+name+(joint+1))
      if(!bone)continue
      pose.push({bone,rotation:bone.quaternion.clone()})
      if(!seated){
        fingers.push({bone})
        continue
      }
      const thumb=digit===4
      const bend=thumb ? [-.07,.12,.10][joint] : (.086+digit*.021)*[.77,1.28,.84][joint]
      const spread=joint?0:sign*(thumb?.47:(1.48-digit)*.048)
      const rest=new T.Quaternion().setFromEuler(new T.Euler(bend,0,spread))
      const flex=rest.clone().multiply(new T.Quaternion().setFromAxisAngle(
        new T.Vector3(1,0,0),thumb?.055:.033+digit*.009))
      fingers.push({bone,rest,flex})
    }
  }
  return fingers
}
function seatedHands(g,leftGrip=0,sip=false,rightGrip=leftGrip){
  const phase=g.settle
  const lounge=g.lounge,deck=g.patio,woman=g.i===1
  const blend=sm(0,.40,phase)
  if(!blend || (!sip && leftGrip>=.94 && rightGrip>=.94))return
  const face=g.body.getWorldQuaternion(ankleFrame)
  const forward=lapForward.set(0,0,1).applyQuaternion(face)
  const shape=lapProfiles[g.i]
  const support=deck?shape.patio:lounge?shape.sofa:shape.chair
  const interval=woman?1.11:.94
  const accent=clamp((g.beat||0)+.55*(g.followBeat||0))
  for(let j=0;j<2;j++){
    const grip=j?rightGrip:leftGrip
    const weight=blend*(sip&&!j?1:1-sm(.12,.94,grip))
    if(!weight)continue
    const sign=j?-1:1,arm=g.performArms[j],leg=g.legs[j]
    const wave=sin(clock*interval+j*3.74+g.i*1.26+.39*sin(clock*.61+j))
    const change=sm(.78,1,wave)
    const reposition=g.freeSide===j ? g.reseat*(deck?1:sm(.78,1,phase))*(1-grip) : 0
    const emphasis=accent*(j===g.i?1:.42)
    const brace=g.pressure
    // Stagger the palms. On the push up, keep the brace in contact
    // through the transfer to the feet. Leave the patio rails distinct.
    const loadPhase=phase+(j===g.i?.013:-.013)+.043*brace
    const contact=deck ? sm(.42,.75,phase) :
      lounge ? sm(.385,.67,loadPhase) : sm(.475,.743,loadPhase)
    const shift=(.005*wave+.011*change+.009*emphasis+.012*brace+
      (lounge?.024:.011)*reposition)*contact
    const offer=!lounge && j===g.i && !g.rising ? g.social.table.offer*(1-grip) : 0
    const protest=j && !woman && !lounge && !grip ? g.social.gesture*sm(.89,1,phase) : 0
    const guardHand=deck && woman && j===0 ? .057*g.flinch : 0
    const lift=.002*brace+contact*(.004*change+.007*emphasis+.087*protest+guardHand+.052*offer+
      .004*reposition+.021*reposition*(1-reposition))*(1-brace)
    // A tangent plane through the upper trouser seam. Follow each leg
    // separately through chair travel, heel plants and sloping seats.
    leg[1].getWorldPosition(lapAxis)
    lapHip.setFromMatrixPosition(leg[0].matrixWorld)
    lapAxis.sub(lapHip).normalize().lerp(forward,1-contact).normalize()
    lapSide.crossVectors(lapY,lapAxis)
    if(lapSide.lengthSq()<.01)lapSide.set(1,0,0).applyQuaternion(face)
    else lapSide.normalize()
    lapUp.crossVectors(lapAxis,lapSide).normalize()
    const height=shape.radius[j]+support.pad[j]+lift
    const goal=lapGoal.copy(lapHip).addScaledVector(lapAxis,support.reach+shift)
      .addScaledVector(lapUp,height).addScaledVector(lapSide,sign*shape.offset)
    if(!lounge){
      // Limit forward travel including the full length of the fingers.
      const depth=correction.subVectors(goal,footGoal.setFromMatrixPosition(g.body.matrixWorld)).dot(forward)
      goal.addScaledVector(forward,-max(0,depth-(woman?.112:.105)))
    }
    // Lift clear of the furniture while stepping in, then settle on the
    // thighs. Reversing the same arc lets the palms push off on rising.
    if(contact<1){
      const guard=footGoal.set(sign*(woman?.263:.283),(woman?.985:1.058)-.13*phase,
        lounge?.244:.147-.18*sm(.51,.8,phase)).applyMatrix4(g.body.matrixWorld)
      if(!lounge){
        const balance=sm(.08,.36,phase)*(1-sm(.44,.72,phase))
        guard.y+=balance*(j===g.i?.039:.016)
        guard.addScaledVector(lapSide,sign*.023*balance)
      }
      goal.lerp(guard,1-contact)
      goal.y+=(lounge?.097:.071)*sin(PI*contact)
    }
    const slope=support.pitch[j]+.006*change-.28*protest-.16*offer
    palmY.copy(lapAxis).addScaledVector(lapSide,-sign*(.19+.02*wave))
      .addScaledVector(lapUp,-slope*contact-.25*(1-contact)).normalize()
    palmZ.copy(lapUp).lerp(lapY,1-contact).negate().addScaledVector(lapSide,-sign*((lounge?.038:.015)+.28*offer)*contact)
    // Chair-local targets on the two horizontal oak arm boards. Keep
    // wrists fixed as the pelvis travels, then lift over the thigh.
    let rail=0
    if(deck && phase>.29 && (phase<1 || reposition)){
      const lag=j===g.i?0:.032
      const on=sm(.31+lag,.595+lag,phase)
      const off=sm(.804+lag,.965+lag,phase)
      // A resting hand already on the rail can press directly into
      // the rise, without swinging back to the lap for a single frame.
      rail=on*(1-off*(1-reposition))
      if(rail>0){
        const yaw=g.chairYaw, x=sign*(woman?.372:.356),z=woman?.222:.177
        const wrist=footGoal.set(g.seat.x+cos(yaw)*x+sin(yaw)*z,
          g.anchor.y+(woman?.637:j?.652:.649),g.seat.z-sin(yaw)*x+cos(yaw)*z).applyMatrix4(cabinFrame)
        goal.lerp(wrist,rail)
        goal.y+=.051*4*rail*(1-rail)
        palmY.lerp(correction.set(-sign*.05,-.04,1).applyQuaternion(face),rail).normalize()
        palmZ.lerp(correction.set(0,-1,0),rail).normalize()
      }
    }
    palmX.crossVectors(palmY,palmZ).normalize()
    palmZ.crossVectors(palmX,palmY)
    soleFrame.setFromRotationMatrix(ikFrame.makeBasis(palmX,palmY,palmZ))
    readChain(arm,weight===1)
    const pole=travelAxis.set(sign*(deck?.47+.12*rail:.63),-.9+.52*rail,-.69-.28*rail).applyQuaternion(face)
    if(weight<1){
      goal.lerp(ankle,1-weight)
      // Sweep around the outside of the thigh before the fingers turn down.
      const swing=sm(0,g.rising?.114:.081,phase)*(1-sm(.165,.34,phase))
      if(swing){
        const side=correction.subVectors(goal,footGoal.setFromMatrixPosition(g.body.matrixWorld)).dot(lapSide)*sign
        goal.addScaledVector(lapSide,sign*swing*max(0,(woman?.339:.333)-side))
      }
      pole.lerp(correction.subVectors(legB,legA).normalize(),1-weight)
      soleFrame.slerp(bootFrame,1-weight)
    }
    plant(arm,goal,pole,legA,legB,ankle,soleFrame)
    const twist=.72*arm[2].quaternion.y*arm[2].quaternion.w*weight
    arm[1].rotateY(twist)
    arm[2].quaternion.premultiply(lapTwist.setFromAxisAngle(lapY,-twist))
    const flex=.2*rail+(1-rail)*clamp(.2+.16*change+.3*emphasis+.24*(1-contact)+.59*protest-.13*offer-.13*brace+.06*g.adjust*sign)
    const fingers=g.digits[j]
    for(let n=0;n<fingers.length;n++){
      const {bone,rest,flex:curled}=fingers[n]
      const target=weight===1?bone.quaternion:lapTurn
      const curl=flex+reposition*(1-rail)*(n<3?-.067:n>=9?.094:.026)
      target.copy(rest).slerp(curled,clamp(curl))
      if(weight<1)bone.quaternion.slerp(target,weight)
    }
  }
}

const tapPoint=world(3.843,1.284,-.886)
const tapFrame=new T.Quaternion().setFromEuler(new T.Euler(PI/2+.09,0,0))
const knuckle=new T.Quaternion()
function articulateHand(g,j,weight,curl,spread,tapping=false,trail=0){
  const fingers=g.digits[j]
  if(!fingers || weight<.001)return
  const mirror=j?1:-1
  for(let k=0;k<fingers.length;k++){
    const digit=Math.floor(k/3), joint=k%3
    const flex=tapping && !digit ? .089 : (curl+trail*(.026*digit-.03))*(.68+.11*digit)
    const angle=digit===4 ? .16+.24*curl : flex*(joint===1?1.12:joint===0?.78:.59)
    const splay=joint?0:mirror*(digit===4 ? -.29-.21*spread : spread*(digit-1.4)*.061)
    // Only the proximal joint spreads. Avoid building Euler rotations
    // and blending against the idle pose while the hand is fully driven.
    const x=sin(.5*angle), w=cos(.5*angle)
    const jointQ=fingers[k].bone.quaternion
    const q=weight===1?jointQ:knuckle
    if(splay){
      const z=sin(.5*splay), c=cos(.5*splay)
      q.set(x*c,-x*z,w*z,w*c)
    }else q.set(x,0,0,w)
    if(weight!==1)jointQ.slerp(q,weight)
  }
}

// All three rigs extend along local +Y, with thumbs on opposing X sides.
// Roll the upper arm into the elbow plane. Carry pronation on the forearm,
// leaving just flexion and a little side deviation at the wrist.
const armBase=new T.Quaternion(), elbowBase=new T.Quaternion(), wristBase=new T.Quaternion()
const elbowRoll=new T.Quaternion(), palmAngles=new T.Euler(0,0,0,'ZXY')
function danceArm(g,arm,sign,facing,weight,roll,flex,deviation,open){
  const upper=arm[0].quaternion, elbow=arm[1].quaternion, wrist=arm[2].quaternion
  arm[0].updateWorldMatrix(true,false)
  if(weight<1){
    armBase.copy(upper)
    elbowBase.copy(elbow)
    wristBase.copy(wrist)
  }
  // Solve directly in the shoulder frame. The rig has uniform scale,
  // so neither the forearm nor the wrist needs a world-matrix update.
  const parent=ikParent.setFromRotationMatrix(ikFrame.extractRotation(arm[0].parent.matrixWorld)).invert()
  const axis=footGoal.applyMatrix4(g.body.matrixWorld).sub(legA.setFromMatrixPosition(arm[0].matrixWorld))
  const a=arm[1].position.y*g.scale, b=arm[2].position.y*g.scale
  const span=a+b
  // Soften the last few centimetres of reach to keep a stable elbow plane.
  const length=clamp(easeBend(axis.length(),span*.82,15),abs(a-b)+.001,span-.001)
  axis.normalize().applyQuaternion(parent)
  const pole=travelAxis.set(sign*(.56+.21*open),-1,-.45).applyQuaternion(facing).applyQuaternion(parent)
  const along=(a*a-b*b+length*length)/(2*length)
  palmZ.crossVectors(pole,axis).normalize().multiplyScalar(sign)
  palmY.copy(pole).addScaledVector(axis,-pole.dot(axis))
    .setLength(Math.sqrt(max(0,a*a-along*along))).addScaledVector(axis,along).normalize()
  palmX.crossVectors(palmY,palmZ)
  upper.setFromRotationMatrix(ikFrame.makeBasis(palmX,palmY,palmZ))
  const bend=sign*Math.acos(clamp((length*length-a*a-b*b)/(2*a*b),-1,1))
  elbow.setFromEuler(palmAngles.set(0,sign*roll,bend))
  wrist.setFromEuler(palmAngles.set(flex,0,sign*deviation))
  if(weight<1){
    upper.slerp(armBase,1-weight)
    elbow.slerp(elbowBase,1-weight)
    wrist.slerp(wristBase,1-weight)
  }
}

function gestureHands(g,d){
  const boy=g.i===2, man=g.i===0
  const weight=(1-sm(9,13,d))*g.hands
  if(weight<.001)return
  const fine=g.body.visible ? weight*(1-sm(4,7,d)) : 0
  const facing=g.body.getWorldQuaternion(ankleFrame)
  const p=g.rhythm, energy=g.sway, ask=g.protest||0
  const fold=man?sm(.34,.85,g.anger)*sm(.05,.85,party.interventionIn)*sm(.56,1,g.hands):0
  const phrase=sin(.25*p-.37)
  const clap=boy?sm(-.37,.55,phrase)*energy:0
  const close=clap*(.5+.5*cos(2*p-.44))
  for(let j=0;j<2;j++){
    const sign=j?-1:1
    const swing=sign*energy*cos(p-.73-.13*j)
    const pulse=energy*sin(2*p-.73-j*.21)
    const lift=energy*(.5+.5*sin(.5*p+sign*1.3+.31*sin(clock)))
    let curl,spread,roll,flex,deviation
    if(boy){
      // Gather the hands on the backbeat, then open up to bounce again.
      footGoal.set(sign*(.16+.025*swing),.866+.041*pulse+.058*lift,.186+.026*clap-.022*swing)
      footGoal.lerp(correction.set(.065*sign,.925,.198),close)
      curl=.29-.17*clap+.047*pulse
      spread=.48-.32*clap
      roll=.08+.18*swing-.38*clap
      flex=.08-.29*close
      deviation=.12+.04*pulse
    }else if(man){
      // Small, low punches give way to a folded, protective stance.
      footGoal.set(sign*(.263+.038*swing),1.172+.079*swing+.027*pulse+.087*lift,
        .222+.046*lift-.031*swing)
      footGoal.lerp(correction.set(-sign*.076,1.184+.079*sign,.254+.026*sign),fold)
      footGoal.y+=.103*sign*sin(PI*fold)
      footGoal.z+=.061*sin(PI*fold)
      roll=.045+.25*swing+.14*pulse+.78*fold
      flex=.095+.085*swing+.14*fold
      deviation=.11+.087*pulse-.12*fold
      curl=.55+.083*swing+.07*pulse+.27*g.anger-.44*fold+.12*energy
      spread=.14
    }else{
      const question=ask*(.85+.15*sin(clock*5.4-.57*j))
      const rise=.299*lift+.083*swing+.022*pulse
      footGoal.set(sign*(.24+.08*lift+.052*swing+.102*question),
        1.084+rise+(.072+.047*sign)*question+.05*g.surprise,
        .204+.043*lift-.032*swing+.068*question)
      roll=-.19+.32*swing+.31*lift-1.14*question
      flex=.078+.14*energy*sin(p-1.1)+.035*pulse-.23*ask
      deviation=.115+.116*swing+.039*pulse-.074*ask
      curl=(.33+.089*pulse-.078*lift)*(1-.64*ask)
      spread=.47+.26*lift+.43*ask
    }
    danceArm(g,g.performArms[j],sign,facing,weight,roll,flex,deviation,ask)
    if(fine)articulateHand(g,j,fine,curl,spread,false,energy*sin(p-1.21-j*.32))
  }
}


function update(g, dt, player, h, slide, cat, robot) {
  if (g.meal?.departed && !g.returning && !g.lounge && !g.settle) leaveTable(g)
  if(!g.watch && g.rising && !g.settle){
    if(g.patio)leavePatio(g,player,h)
    else leaveSofa(g)
  }
  if(g.waitingPath && clock>=g.retryAt){
    g.waitingPath=!routeInside(g)
    g.retryAt=clock+.5
  }
  const { p, i, body, seat } = g
  const nearPlayer = (q) => abs(q.y - h) < 1.45 && distance(q, player) < 0.49
  if (!g.active) {
    p.y = floor(p)
    if (clock < 1.65 * i || nearPlayer(p) || familyBlocks(p, p.y)) return
    g.active = true
  }
  if(i<2 && !g.arrival && !g.meal && !g.lounge && !g.watch && !g.leaving && p.z<-.08 && !g.settle)
    g.arrival={used:0,until:0,next:clock+(i?.12:0),warm:0,turn:0}
  if(g.arrival && !g.arrival.done && g.settle>=.28)g.arrival.done=true
  if(!g.santa)reactions(g,dt)
  const travelBefore=g.travel
  let next = g.route[0]
  if (next && distance(next, p) < (g.route.length === 1 ? 0.035 : g.inside ? 0.081 : 0.19)) {
    if (next === g.bypass) g.bypass = null
    g.route.shift()
    if (!g.route.length && !g.inside && !g.leaving) g.waitingPath=!routeInside(g) && !g.route.length
    next = g.route[0]
  }
  const stair = p.x < -3.48 && p.x > -4.49 && p.z < -1.93 && p.z > -6.5
  const porch = p.z > 3.95 && p.z < 5.94
  const gap = next ? distance(next, p) : 0
  const atA9=g.watch==='speaker'&&!next
  const watchingNow=atA9||g.watch==='watch'||(g.watch==='approach'&&!next)
  const adult = i<2
  const guest = !g.santa
  let blockedChair=false
  // On return from the patio the meal stays marked departed until seated.
  const standingUp = g.riseAt != null || (g.meal?.departed && !g.returning)
  if(guest && adult && !g.lounge && !next && !g.leaving && !watchingNow &&
     (standingUp ? g.settle>.745 : g.settle<.155)){
    const sweep=correction.set(seat.x+g.side*(passage[i]+.025),0,seat.z)
    blockedChair=nearPlayer(sweep) || (cat && cat.y<.65 && distance(cat,sweep)<.43) ||
      (robot && distance(robot,sweep)<.41)
  }
  const anticipation = guest ? (i===2?.39:.48)+.21*g.speed : .6
  const heading = atA9 ? PI/2 : g.farewell && g.leaving && !next ? g.yaw : watchingNow ? atan2(1.28-p.x,-1.12-p.z) : g.santa && !next ? (g.leaving?0:-PI/2) : next ? bearing(g, stair || porch ? 0.32 : anticipation) : (g.patio ? g.chairYaw : g.lounge ? -PI / 2 : i === 2 ? .43 : -g.side * PI / 2)
  const delta = wrap(heading - g.yaw)
  // Damped yaw. The head leads the shoulders into the bend.
  const rate = guest ? 2.65*Math.tanh((adult?2.4:2.65)*delta) : clamp(7 * delta, -2.65, 2.65)
  g.turnRate = T.MathUtils.damp(g.turnRate, rate, adult ? 12 : 14, dt)
  g.yaw += g.turnRate * dt
  g.lead = T.MathUtils.damp(g.lead, clamp(delta, -0.6, 0.6), 9, dt)
  if (next) {
    const basePace = stair ? 0.72 : porch ? 0.9 : g.farewell ? (p.z>0 ? 1.26 : i===2 ? 1.38 : .99) : i===0 ? 1.32 : i===1 ? 1.26 : i===2 ? 1.14 : 1.245
    const hesitant=i===0 && g.anger && g.watch==='return' && p.x < -5.1
    const march=g.watch==='speaker' && !stair && !porch ? g.march : 0
    let pace=adult ? basePace*1.17 : basePace
    if(march)pace*=1+march*(.176+.035*sin(2*PI*g.travel))
    else if(hesitant)pace*=1-g.anger*(.032+.025*sin(clock*2.43))
    const steering = g.bypass ? atan2(next.x-p.x,next.z-p.z) : bearing(g, min(gap * 1.5, stair || porch ? 0.085 : g.inside ? 0.132 : 0.32))
    const bend = abs(wrap(heading - steering))
    const turn = 1 - 0.39 * sm(0.18, 1.2, bend) - 0.35 * sm(0.45, 1.55, abs(delta))
    const braking = g.inside ? 0.26 + 0.74 * sm(0.04, 0.66, distance(p, g.target)) : 1
    const dx = sin(steering), dz = cos(steering)
    // Project each obstacle onto the direction of travel. Brake before
    // contact, but permit a separating step even if already crowded.
    let free = Infinity
    function check(other, radius, y = other?.y || 0) {
      if (!other || abs(p.y - y) > 1.25) return
      const x = other.x - p.x, z = other.z - p.z
      const along = x * dx + z * dz
      const lateral = x * dz - z * dx
      if (along > 0 && abs(lateral) < radius)
        free = min(free, max(0, along - Math.sqrt(radius * radius - lateral * lateral)))
    }
    check(player, .51, h)
    check(cat, .43)
    check(robot, .41)
    for (const other of company||guests) {
      if (other === g || !other.active) continue
      check(other.p, other.action ? 1.32 : other.i === 2 || i === 2 ? .53 : .61)
      if (other.shins) check(other.shins, .40)
    }
    if ((g.patio || g.leaving) && slide < .85 && p.z<0 && dz>0)free=min(free,max(0,-p.z-.42))
    if (!g.patio && !g.leaving && slide < .85 && p.z >= 0) free = min(free, max(0, p.z - .54))
    const pivot = 1 - sm(.65, 1.6, abs(delta))
    // Let the boy catch up after descending the loft stairs.
    let groupPace=1
    if(g.farewell && p.z>0){
      for(const other of guests)if(other!==g && other.active)
        groupPace=min(groupPace,1-.78*sm(2.1,4.2,p.z-max(0,other.p.z)))
    }
    const desired = min(pace * groupPace * turn * braking * pivot, Math.sqrt(4.6 * free))
    if(guest){
      // Ease into cruising speed, retaining a hard clearance cap below.
      const goal = g.route.length===1 ? min(desired,Math.sqrt(4.6*gap)) : desired
      const change = T.MathUtils.damp(g.speed,goal,goal>g.speed?6:10,dt)-g.speed
      g.speed += clamp(change,-3.9*dt,(adult?2.65+.78*march:2.48)*dt)
    }else g.speed += clamp(desired - g.speed, -3.6 * dt, 2.15 * dt)
    const step = min(gap, dt * g.speed, free)
    if (free < .015) {
      g.wait += dt
      if (g.wait > .65 && (!g.inside || (g.leaving && abs(p.z)<1.5)) && clock >= g.retryAt) {
        if((g.santa || g.farewell) && abs(player.z)<.45 && abs(player.x)<.58 && abs(p.z)<1.5 && !g.bypass){
          // Pass a stationary observer in the open half of the slider.
          const side=player.x>0?-.55:.55
          const direction=g.leaving?1:-1
          const end=point(side,player.z+direction*.66)
          while(g.route.length && direction*(g.route[0].z-end.z)<0)g.route.shift()
          // Back off the player radius before stepping sideways across the doorway.
          const entryZ=p.z-direction*.18
          g.route.unshift(point(side,entryZ),end)
          g.bypass=end
        }else passOutside(g,player)
        g.retryAt = clock + .7
      }
      if (g.wait > (cat && distance(p,cat)<.48 ? 1.5 : .55) && g.inside && !stair && clock >= g.retryAt) {
        routeInside(g, n => (abs(n.y - h)<1.45 && distance(n,player)<((g.patio || g.returning) && n.z>0 ? .518 : .56)) ||
          (cat && abs(n.y - cat.y) < .7 && distance(n, cat) < .49) ||
          (robot && n.y < .7 && distance(n, robot) < .47) ||
          (company||guests).some(o => o !== g && o.active && abs(n.y - o.p.y) < 1.25 &&
            (distance(n,o.p) < (o.action?1.36:.66) || (o.shins && distance(n,o.shins) < .45))))
        g.retryAt = clock + .7
      }
    } else {
      g.wait = 0
      const oldY=p.y
      p.x += dx * step
      p.z += dz * step
      if (!g.leaving && (g.lounge || g.returning)) {
        // Skip stair height on the living room side and ease up onto the rug.
        p.y = p.x < -5.4 ? .021 * sm(-3.1,-3.35,p.z)
          : .03 * sm(-2.2,-2.1,p.x) * sm(-1.8,-1.9,p.z) * sm(-5.6,-5.5,p.z)
      } else p.y = floor(p)
      if(guest && !stair && !porch)g.travel += abs(g.turnRate)*dt*.16*(1-pivot)/g.cycle
      const phase = g.travel
      const strideDistance = guest && p.z>6 ? Math.hypot(step,clamp(p.y-oldY,-step,step)) : step
      g.travel += strideDistance / (stair ? 0.53 : porch ? 0.758 : g.cycle)
      if (
        (p.z>6 ? Math.floor((phase+.11)*2)!==Math.floor((g.travel+.11)*2) : Math.floor(phase*2)!==Math.floor(g.travel*2)) &&
        g.bounds.center.distanceTo(camera.position) < 9
      )
        walkSound(p.z <= 6, world(p.x, p.y, p.z),march*(.89+.11*cos(2*PI*g.travel)))
    }
  } else if (g.santa || g.leaving || watchingNow) {
    g.speed=0
    if(!g.action)g.travel+=abs(g.turnRate)*dt*.16/g.cycle
  } else if (g.riseAt != null) {
    const clear=!nearPlayer(g.anchor) && !(cat && abs(cat.y-p.y)<.65 && distance(cat,g.anchor)<.47)
      && !(robot && distance(robot,g.anchor)<.43)
      && !guests.some(other=>other!==g && other.active && abs(other.p.y-p.y)<1 && distance(other.p,g.anchor)<.62)
    if(clock>=g.riseAt && clear && !blockedChair && dt>0){
      if(!g.rising){
        g.rising=true
        if(i===1 && !g.patio && !g.watch)exchange([g],15)
      }
      g.settle=max(0,g.settle-dt*(i ? .46 : .42))
      p.lerpVectors(g.anchor,seat,g.watch?(i===2?sm(0,1,g.settle):sm(.035,.455,g.settle)):sm(.09,.86,g.settle))
      p.y=g.anchor.y
    }
  } else if (g.meal?.departed && !g.returning && !g.lounge) {
    // Don't step sideways into an occupied aisle.
    const clear = !nearPlayer(g.anchor) &&
      !(cat && abs(cat.y-p.y)<.65 && distance(cat,g.anchor)<.47) &&
      !(robot && distance(robot,g.anchor)<.43) &&
      !guests.some(other => other!==g && other.active && abs(other.p.y-p.y)<1 && distance(other.p,g.anchor)<.6)
    if (clock >= g.departAt && clear && !blockedChair) {
      // The first clear aisle starts the shared departure, even if the
      // other adult is still waiting. Never gate movement on audio.
      if (dialogueStage === 6 && dt > 0) {
        dialogueStage = 7
        exchange([guests[0]], 14)
      }
      g.settle = max(0, g.settle - dt * (i ? .36 : .395))
      p.lerpVectors(g.anchor, seat, sm(.035,.455,g.settle))
      p.y = g.anchor.y
    }
  } else if (g.settle < 1 && !g.waitingPath) {
    if (!g.anchor) g.anchor = p.clone()
    // Keep a small footprint at the knees when the root moves into the sofa.
    if (g.lounge && !g.shins) g.shins = g.patio ? point(seat.x+.5*sin(g.chairYaw),seat.z+.5*cos(g.chairYaw)) : point(1.76,seat.z)
    if (!g.settle) g.travel += (abs(g.turnRate) * dt * 0.175) / g.cycle
    const occupied = nearPlayer(seat) ||
      (cat && abs(cat.y - p.y) < .65 && distance(cat, seat) < .43) ||
      (robot && p.y < .7 && distance(robot, seat) < .41)
    if (abs(delta) < 0.15 && !occupied && !blockedChair && (g.settle > .46 ||
        !nearPlayer({x:(g.anchor.x+seat.x)/2, y:p.y, z:(g.anchor.z+seat.z)/2})))
      g.settle = min(1, g.settle + dt * (g.lounge ? (i ? .47 : .51) : i === 2 ? 0.74 : i === 0 ? 0.39 : 0.315))
    const t = g.settle * g.settle * (3 - 2 * g.settle)
    p.lerpVectors(g.anchor, seat, g.lounge ? sm(.09,.86,g.settle) : i === 2 ? t : sm(0.035, 0.455, g.settle))
    p.y = g.anchor.y
  }
  if(adult && !g.santa){
    if(!g.settle && g.satAt!=null)g.satAt=null
    const pull=g.lounge ? 0 : chairPull(i,g.settle)
    if(g.pull!==pull){
      places[guestSeats[i]].pull?.(pull)
      g.pull=pull
    }
    if(g.lounge && !g.patio && U.seatPressure)
      U.seatPressure.value.setComponent(i,cushionLoad(g))
  }
  if(g.leaving && p.z>=0)g.inside=false
  if(g.santa){
    poseSanta(g,dt,clock,frustum)
    const print=p.z>6?plantCrossing(travelBefore,g.travel):-1
    if(print>=0)printBoot(g,print,toCabin,U.tm.value)
    return
  }
  {
    const speed=next && dt>0 ? min(g.speed,(g.travel-travelBefore)*g.cycle/dt) : 0
    g.gait=T.MathUtils.damp(g.gait||0,sm(0,adult?1.5:1.15,speed),10,dt)
    if(!next)g.speed=0
  }
  const chairTurn=adult && !g.lounge && (!g.watch || g.watch==='return' || g.watch==='react') &&
    !next && !g.leaving && !g.waitingPath && g.settle<.19
  const sofaStand=adult && g.lounge && !next && !g.waitingPath && g.settle<.33
  g.rest = T.MathUtils.damp(g.rest, chairTurn || sofaStand || watchingNow || (g.leaving && !next) || next && g.wait > .08 && !stair && !porch ? 1 : 0, 9, dt)
  const phase = g.settle
  const dining = i < 2 && !g.lounge && phase > 0
  const t = g.lounge ? sm(.23,.84,phase) : dining ? sm(0.49, 0.87, phase) : phase * phase * (3 - 2 * phase)
  const brace = dining ? sm(0.34, 0.62, phase) * (1 - sm(0.72, 1, phase)) : 0
  body.position.copy(p)
  body.rotation.y = g.yaw
  const center = g.bounds.center.copy(p).applyMatrix4(cabinFrame)
  center.y += 0.8
  body.visible = frustum.intersectsSphere(g.bounds)
  const period=i===0?3.78:i===1?3.39:3.07
  const breathing=clock/period+i*.37+.038*sin(clock*.73+i)
  g.breathe(g,breathing,period,body.visible && p.z>.22 && center.distanceToSquared(camera.position)<196)
  g.elapsed += dt
  const d = center.distanceTo(camera.position)
  if(g.hair?.live && (!body.visible || d>=9))restHair(g.hair)
  // Sample the audio clock independently of the skeleton LOD. A line can
  // start while walking or settling, including line zero on first arrival.
  const speaking=g.talking!=null
  g.voice.mandible=-1
  if(speaking){
    g.releaseVoice=true
    g.voice.press.value=g.voice.z=g.voice.w=0
    g.voice.x=voicePose(g)
    g.voice.y=T.MathUtils.damp(g.voice.y,g.voice.x,g.voice.x>g.voice.y?22:6,dt)
  }else if(g.releaseVoice){
    const decay=Math.exp(-dt*35)
    const eating=g.meal && !g.meal.paused && !g.meal.done && g.meal.t>=0
    if(!eating){
      g.voice.x*=decay
      g.voice.z*=decay
      g.voice.w*=decay
    }
    g.voice.press.value*=decay
    g.voice.art.multiplyScalar(decay)
    g.voice.y*=Math.exp(-dt*8)
    if(g.voice.y<.001)g.voice.y=0
    if(g.voice.press.value<.001)g.voice.press.value=0
    if(!eating && g.voice.x+g.voice.z+g.voice.w<.001)g.voice.x=g.voice.z=g.voice.w=0
    if(!g.voice.y && !g.voice.press.value && (eating || !(g.voice.x+g.voice.z+g.voice.w))){
      g.voice.art.setScalar(0)
      g.releaseVoice=false
    }
  }
  if(adult && (g.social.upset || g.farewell || guests[0].talking===27))argument(g,guests[0],dt)
  if(adult)dinnerEvents(g)
  const refill = g.meal?.seconds && (g.meal.newFood || g.meal.newWine)
  const strike=p.z>6 ? plantCrossing(travelBefore,g.travel) : -1
  g.castVisible=body.visible || shadowInView(g,frustum)
  g.shadowTime=clock
  if (strike<0 && !g.castVisible && g.talking !== 38 && g.talking !== 36 && g.talking !== 37 && g.talking !== 35 && g.talking !== 34 && g.talking !== 11 && g.talking !== 14 && g.talking !== 15 && g.talking !== 16 && g.talking !== 17 && !refill && (g.talking === 27 || g.watch || !g.meal || g.meal.done || g.meal.paused)) return
  const handling = d < 4 && g.meal && !g.meal.done && g.meal.t >= 0
  // Keep slow listener poses on the seated cadence. Reserve full-rate
  // updates for short startle, blink, speech and contact movements.
  const closeAction=(g.awe>0 && clock-g.discovery<.36) || d<5.5 && (speaking || handling || g.blinkIn<.29 ||
    (adult && g.social.shock>.14))
  const interval = !body.visible ? .095 : d>14 ? .05 : d>9 || (phase===1 && !closeAction) ? .032 : 0
  if (strike<0 && g.elapsed < interval) {
    if(g.hair?.live && d<4.8){
      springHair(g,dt,d)
      g.hair.advanced+=dt
    }
    return
  }
  const step = Math.min(.14,g.elapsed)
  g.elapsed = 0
  g.poseVersion=(g.poseVersion||0)+1
  if(d>9.6)g.mesh.geometry=g.low
  else if(d<8.7)g.mesh.geometry=g.high
  const cycle = g.travel % 1
  g.walk.time =
    (dining ? cycle + (Math.ceil(cycle * 2) * 0.5 - cycle) * sm(0, 0.22, phase) : cycle) *
    g.walk.getClip().duration
  g.walk.weight = 1 - t
  g.sit.weight = t
  g.sit.time = (clock + i * 0.21) % g.sit.getClip().duration
  // Skip unchanged mixer channels, especially the fingers between grips.
  for (const { bone, rotation } of g.pose) if(!bone.quaternion.equals(rotation))bone.quaternion.copy(rotation)
  g.mixer.update(0)
  for (const { bone, rotation } of g.pose) rotation.copy(bone.quaternion)
  g.model.position.x=0
  g.model.position.z = 0.22 * t * g.scale
  g.model.position.y = t * (seat.y - p.y - 0.51 * g.scale)
  if(adult && phase){
    // Load the hands just before the hips leave the support. The meal
    // departure uses departAt rather than the later riseAt cue.
    const release=g.lounge?.97:.95
    g.pressure=standingUp || g.rising ? sm(g.lounge?.31:.47,.67,phase)*(1-sm(.76,release,phase)) : 0
    g.adjust=0
    if(phase<.74){
      g.satAt=null
      g.reseat=0
    }
    if(phase===1 && g.satAt==null){
      g.satAt=clock
      g.reseat=0
      g.freeSide=g.patio?1-i:i
      g.shiftAt=clock+(g.patio?(i?2.59:1.56):i?1.93:1.17)
    }
    if(g.satAt!=null && phase>.74){
      const age=clock-g.satAt
      const beat=age*(i?.96:.81)+i*1.57
      // Short, irregular changes of support separated by longer rests.
      // Preserve the last hand choice as a rise begins, then let the
      // ordinary transfer take over before the next step.
      if(phase===1){
        const elapsed=clock-g.shiftAt
        const hold=g.patio?2.7:g.lounge?1.83:1.27
        g.reseat=sm(0,i?.66:.79,elapsed)*(1-sm(hold,hold+.76,elapsed))
        if(elapsed>hold+.76){
          g.freeSide=1-g.freeSide
          g.shiftAt=clock+(i?3.21:4.15)+1.45*sin(beat)
        }
      }
      const roll=(g.freeSide?1:-1)*g.reseat
      const sway=sin(beat)*sm(.32,.98,sin(.56*beat+.61))
      g.adjust=sm(.74,1,phase)*sm(.38,1.1,age)*(.74*sway+.61*roll)
    }
  }
  if (dining) {
    const align = sm(0.035, 0.455, phase)
    const cushion = sm(0.8, 0.87, phase) * (1 - sm(0.87, 0.98, phase))
    const open=passage[i]
    g.model.position.z+=((g.i?.235:.26)-open)*align*(1-t)-g.pull*t
    g.model.position.z+=(i?.012:.042)*t
    g.hipsBone.rotateY(g.side*.054*brace)
    g.spine.rotateX(.055*t)
    g.model.position.y += (i?.020:.008)*t - .027 * brace * (1-sm(.68,.86,phase)) - .004 * cushion - 0.016 * sin(phase * PI * 9) ** 2 * (1 - align)
    // Transfer weight onto each supporting leg before lowering onto the seat.
    const sway = (i ? -1 : 1) * sin(phase * PI * 9) * sm(0,.06,phase) * (1-sm(.35,.49,phase))
    // Soften the supporting knee during the lateral step, especially
    // as the trailing boot passes the front corner of the chair.
    g.model.position.y-=(i?.039:.024)*sm(.03,.12,phase)*(1-sm(.16,.23,phase))
    g.model.position.y-=(i?.033:.028)*sm(.195,.337,phase)*(1-sm(.374,.475,phase))
    g.model.position.x = .022 * sway
    g.chest.rotateZ(-.035 * sway)
    // Hips start the descent, shoulders follow, then unload after contact.
    const sink=sm(.41,.67,phase)*(1-sm(.69,.91,phase))
    const relax=sm(.83,1,phase)
    const rebound=sm(.76,.86,phase)*(1-sm(.86,.99,phase))
    g.spine.rotateX(.086*sink-(i?.026:.047)*relax)
    g.chest.rotateX((i?.245:.218)*brace+.041*rebound)
    g.neck.rotateX(-.034*sink-.023*rebound)
    g.chest.rotateY(g.side*(.056*sink+.022*relax))
    g.chest.rotateZ((i?-.017:.012)*relax)
    for(let j=0;j<2;j++){
      const sign=j?-1:1
      const release=sm(j===i?.73:.81,.98,phase)
      g.performArms[j][0].parent.rotateZ(sign*(.049*sink-.027*release))
    }
    g.head.rotateX(-0.15 * brace + 0.075 * sm(0.15, 0.39, phase) * (1 - t))
    if (g.rising || g.watch==='react' || (g.meal?.departed && !g.returning)) {
      const rise = sm(.49,.775,phase) * (1-sm(.775,.965,phase))
      g.spine.rotateX(.21*rise)
      g.head.rotateX(-.11*rise)
      g.model.position.z += .024*rise
    }
  } else if (g.lounge && phase) {
    const push=g.rising
    const lead=i?.032:0
    const lean=push ? sm(.045,.41,phase)*(1-sm(.65-lead,.99,phase)) :
      sm(.035,.4,phase)*(1-sm(.51,.94,phase))
    const support=g.patio?0:cushionLoad(g)
    const transfer=sm(.02,.21,phase)*(1-sm(.23,.53,phase))
    const load=(i?-.014:.018)*lean+(i?.019:-.023)*transfer
    {
      const brace=lean*(push?1:.65)*(g.patio?.84:1)
      g.chest.rotateY((i?.052:-.068)*brace)
      g.neck.rotateX(-.069*brace)
      g.hipsBone.rotateY((i?.06:-.074)*transfer)
      for(let j=0;j<2;j++){
        const shoulder=g.performArms[j][0].parent
        shoulder.rotateX(.098*brace)
        shoulder.rotateZ((j?-1:1)*.055*brace)
      }
    }
    g.model.position.y-=(i?.02:.01)*sm(0,.095,phase)*(1-sm(.21,.32,phase))
    g.model.position.x+=load
    g.hipsBone.rotateZ(.93*load)
    g.spine.rotateZ(-1.75*load)
    g.hipsBone.rotateY((i?-.044:.039)*lean)
    if(!g.patio){
      g.model.position.z+=(i?.004:.016)*t
      g.model.position.y+=(i?.027:.008)*t-.016*support
      // Settle the thorax after contact, not the whole skeleton through
      // the cushion. Keep one shoulder a little farther back at rest.
      const recline=sm(.74,.98,phase)
      const release=(i?-.044:.052)*recline
      g.chest.rotateY(release)
      g.neck.rotateY(-.55*release)
      g.chest.rotateX(-.046*recline)
      g.head.rotateX(.034*recline)
    }
    const settle = (push?0:1)*sm(.72,.86,phase) * (1-sm(.86,1,phase))
    // The patio planks slope up 22% under the thigh. Keep the contact
    // height under the load-bearing part of the leg, with no cushion sink.
    if(g.patio){
      g.model.position.z+=(i?.067:.08)*t
      g.model.position.y+=.22*(i?.17:.18)*t+.011*sm(.56,.75,phase)*(1-sm(.76,.98,phase))
      // Clear the raised front rail as the shins draw back under load.
      if(push)g.model.position.y+=.032*sm(.57,.721,phase)*(1-sm(.79,.94,phase))
    }
    g.model.position.y -= .045*lean*(g.patio?1:1-sm(.59,.8,phase)) + (g.patio?0:.004)*settle
    g.model.position.z += (g.rising?.086:.061)*lean
    g.spine.rotateX((g.rising?.39:.315)*lean - .095*t)
    g.chest.rotateX(.16*lean)
    g.head.rotateX(-.19*lean + .055*t)
  }
  // Distribute weight through the pelvis before the leg solve. Hands and
  // boots are constrained afterwards, including when reversing out of a seat.
  const inhale=sin(2*PI*breathing)
  if(adult && phase){
    const brace=g.pressure, shift=g.adjust
    const calm=1-.52*g.awe-.38*g.anger
    const drift=shift*calm
    // The lower spine initiates the breath. Clavicles lag the ribs,
    // with the neck counterbalancing the small pitch of the torso.
    if(phase>.74){
      const support=sm(.74,1,phase)
      const ribs=support*(.78*inhale+.22*sin(4*PI*breathing-.46))
      const breath=support*sin(2*PI*breathing+.52)
      const relax=g.lounge && !g.patio ? 1.26 : 1
      g.spine.rotateX(-.014*breath+.024*drift*relax)
      g.chest.rotateX(-.018*ribs*relax)
      g.neck.rotateX(.016*ribs-.013*drift)
      g.neck.rotateY((i?.033:-.038)*drift)
      g.head.rotateZ((i?.034:.024)*drift*relax)
    }
    // Hunch slightly against the cold on the inhale, without redirecting
    // the eyes or interfering with the brace and the troll reaction.
    const cold=g.patio ? sm(.83,1,phase)*(.63+.26*inhale+.11*drift)*(1-g.flinch) : 0
    if(cold){
      g.chest.rotateX(.041*cold)
      g.neck.rotateX(-.041*cold)
    }
    g.hipsBone.rotateZ(.012*drift)
    g.spine.rotateZ(-.033*drift)
    g.chest.rotateY(.039*drift)
    g.neck.rotateZ(.018*drift)
    g.head.rotateX(.017*drift-.025*brace)
    for(let j=0;j<2;j++){
      const shoulder=g.performArms[j][0].parent
      shoulder.rotateX(.058*brace+(j?.033:-.029)*drift+.063*cold)
      shoulder.rotateZ((j?-1:1)*(.012*t*inhale*calm+.026*brace+.045*cold))
    }
  }
  const shiftTime=clock*(i===0?.69:i===1?.77:.92)+i*2.27
  const balance=sin(shiftTime+.52*sin(shiftTime*.47))*g.rest*(1-t)
  if(g.rest>.001){
    g.model.position.x+=.018*balance
    g.hipsBone.rotateZ(.021*balance)
    g.spine.rotateZ(-.034*balance)
    g.neck.rotateZ(.011*balance)
    g.chest.rotateX(.012*inhale*g.rest)
  }
  const moving = 1 - sm(0, 0.31, phase)
  g.head.rotateY(0.52 * g.lead * moving)
  g.chest.rotateY(0.23 * g.lead * moving)
  g.chest.rotateZ(-0.022 * g.turnRate * moving)
  if(moving>0){
    // Counterbalance the loaded hip with the shoulders before planting the boots.
    const gait=g.gait*(1-g.rest)*moving, support=cos(2*PI*cycle)*gait
    const lean=g.turnRate*gait*.009
    g.model.position.x+=lean-.007*support
    g.hipsBone.rotateZ(-.016*support)
    g.spine.rotateZ(.012*support)
    g.neck.rotateY(-.014*support)
    const drop=(i===2?.018:.011)*gait*sin(4*PI*cycle-.71)
    g.neck.rotateX(-.009*gait*sin(4*PI*cycle)-.75*drop)
    g.chest.rotateY(.028*support-.014*g.turnRate*gait)
    g.chest.rotateX(.032*gait+drop)
    g.head.rotateX(-.024*gait)
    g.head.rotateZ(.014*g.turnRate*gait)
    // Counter-rotation trails the heel strike; the boy takes lighter strides.
    const swing=(i===0?.044:i===1?.035:.051)*sin(2*PI*cycle-(i===2?.35:.25))*gait
    g.swingArms[0].rotateX(swing)
    g.swingArms[1].rotateX(-swing)
    if(g.rest>.001){
      const weight=g.rest*moving
      g.swingArms[0].quaternion.slerp(g.restArms[0],weight)
      g.swingArms[1].quaternion.slerp(g.restArms[1],weight)
      g.swingArms[0].rotateZ(.023*balance)
      g.swingArms[1].rotateZ(.019*balance)
    }
  }
  if(!adult && phase>0){
    // Weight comes forward before the knees extend, then settles back.
    // The boy's shorter legs hang free once his weight reaches the cushion.
    const fold=sm(.03,.39,phase)*(1-sm(.48,.91,phase))
    g.spine.rotateX(.28*fold-.05*t)
    g.neck.rotateX(-.15*fold)
    g.model.position.z+=.069*fold
    g.model.position.y-=.024*fold+.009*sm(.7,.88,phase)*(1-sm(.88,1,phase))
    g.swingArms[0].rotateZ(-.05*fold)
    g.swingArms[1].rotateZ(.05*fold)
  }
  if(g.awe || g.delight || g.anger)actingPose(g,t,stair||porch,inhale)
  if(adult && g.social.upset)argumentPose(g,stair||porch)
  if(g.sway || g.protest || g.surprise)danceBody(g)
  if(g.march)marchPose(g,cycle,d)
  if(atSofa(g) && (phase || g.rest>.001))sofaSupport(g,phase)
  if(i===1 && (phase || g.rest>.001)){
    // The captured toe-off belongs to the gait, never to a planted sole.
    const flat=max(g.rest,sm(0,.13,phase))
    for(let j=0;j<2;j++)g.toes[j].quaternion.slerp(g.toeRest[j],flat)
  }
  if (stair || porch) climb(g, stair)
  else if((chairTurn || sofaStand) && !phase && d<10)turnAtChair(g)
  else if (!phase && d < 10) groundStride(g,d)
  if(strike>=0)printBoot(g,strike,toCabin,U.tm.value)
  const u = clock + i * 2
  if (t>.7 && clock>=(g.nextGlance||0)){
    g.glanceEnd=clock+.8+eyeRandom(g)*1.44
    g.nextGlance=g.glanceEnd+1.33+eyeRandom(g)*3.25
  }
  const glancing=i<2 && !speaking && !g.meal?.conversing && clock<g.glanceEnd ? 1 : 0
  const glance=g.glance=T.MathUtils.damp(g.glance || 0,glancing,8,step)
  if(adult && body.visible && d<9.6){
    socialPose(g,guests[1-i],step,t,stair||porch,d)
    dinnerPose(g,guests[1-i],step,d)
    tableLife(g,guests[1-i],step,d)
  }else if(adult){
    clearTableLife(g.social.rest)
    const a=g.social.table
    a.subject=null
    a.thanks=a.strain=a.offer=a.lift=a.delight=0
  }
  if (t>0) {
    const shift=t*sm(.59,.98,sin(u*.48))*sin(u*.24)
    g.spine.rotateZ(.022*shift)
    g.neck.rotateZ(-.015*shift)
  }
  // Let the seated clip carry the pose. Add small, asynchronous changes
  // of support at the shoulders and a responsive nod from the listener.
  if(t>0){
    const listening=adult && guests[1-i].talking!=null && !speaking && !g.watch && !g.lounge
    const receive=g.listen=T.MathUtils.damp(g.listen||0,listening?1:0,5.5,step)
    if(receive>.001){
      g.head.rotateZ(.017*receive*sin(shiftTime)*t)
    }
    g.chest.rotateY(.014*t*sin(shiftTime*.59))
    if(!adult){
      const fidget=.038*t*sm(.18,.86,sin(shiftTime*.68))
      g.legs[0][1].rotateX(fidget*sin(u*2.91))
      g.legs[1][1].rotateX(-fidget*sin(u*2.91+.58))
    }
  }
  g.head.rotateY(((adult?.11:.054) - (adult?.091:0)*glance) * sin(u * .71) * t)
  g.head.rotateX(-.026 * glance * t)
  g.chest.rotateX(.007 * (sin(u * (i ? 1.63 : 1.45))-inhale) * t)
  g.chest.rotateZ(.009 * sin(u*.83) * t)
  if (t>0 || g.attention>.001) {
    const reacting = i === 2 && (g.talking === 7 || g.talking === 34)
    const chatting = i < 2 && (g.meal?.conversing || guests[1].talking === 5 || guests[0].talking === 6)
    g.attention = T.MathUtils.damp(g.attention || 0, t>.8 && (reacting || chatting) ? 1 : 0, 5, step)
    if (g.attention > .001) {
      const focus = g.attention * sm(.38,.95,t)
      if (i === 2) {
        const direction = body.worldToLocal(playerView.copy(camera.position))
        const yaw = clamp(atan2(direction.x,direction.z),-.93,.93)
        g.look = T.MathUtils.damp(g.look || 0,yaw,6,step)
        g.head.rotateY(.82*g.look*focus)
        g.chest.rotateY(.18*g.look*focus)
        g.head.rotateX(-.18*focus)
      } else {
        g.head.rotateY(-.115*sin(u*.71)*focus)
        g.head.rotateX(focus*(.024*sin(3*u)+.03*g.voice.y))
        g.chest.rotateX(.026*focus)
        if (g.meal && !g.meal.done) {
          const nod = sin(2.7*u + .36*sin(u)) * focus
          g.head.rotateX(.018*nod + (i ? -.036 : .036)*focus)
          g.head.rotateZ(.021*sin(u*1.17)*focus)
          g.chest.rotateY(.017*nod)
        }
      }
    }
  }
  // Look back briefly, then yield to the existing chair and walking turns.
  if (g.talking === 14) g.farewellTime = (g.farewellTime || 0) + step
  if(g.talking===37)g.goodbyeTime=(g.goodbyeTime||0)+step
  const asking = g.talking === 12 || g.talking === 13
  const tableFocus=adult && g.social.table.subject && dining && !g.rising && !g.farewell
  const addressing = i===2 ? g.talking===37 && g.goodbyeTime<1.45 : !tableFocus && ((g.talking === 14 && g.farewellTime < 1.55) ||
    g.talking === 11 || asking || (g.talking >= 25 && g.talking!==35 && (g.talking!==38 || g.voice.seconds<1.82)))
  let dialogueTarget=null
  if (addressing || g.playerFocus > 0) {
    const focus = T.MathUtils.damp(g.playerFocus || 0, addressing ? 1 : 0, 6, step)
    g.playerFocus = focus < .001 ? 0 : focus
    const other=(i<2 && g.farewell && g.talking>=29 && g.talking!==36) || g.talking===32 || g.talking===33 ? guests[1-i] : null
    const view = body.worldToLocal(other ? playerView.copy(other.p).applyMatrix4(cabinFrame) : playerView.copy(camera.position))
    if(other)view.y=1.6
    if(addressing){
      dialogueTarget=g.lookPoint
      if(other)faceTarget(dialogueTarget,other)
      else dialogueTarget.copy(camera.position)
    }
    const range = hypot(view.x,view.z)
    // Retain the previous side when the player crosses directly behind.
    let yaw = atan2(view.x,view.z)
    if (abs(yaw)>2.55 && g.playerYaw) yaw = Math.sign(g.playerYaw)*abs(yaw)
    const pitch = clamp(atan2(view.y - (1.22 + .43*(1-t)),max(.45,range)), -.19, .31)
    g.playerYaw = T.MathUtils.damp(g.playerYaw || 0,clamp(yaw,-1.08,1.08),5,step)
    g.playerPitch = T.MathUtils.damp(g.playerPitch || 0,pitch,6,step)
    g.chest.rotateY(.2*g.playerYaw*focus)
    if (g.talking===27 || g.talking===28 || g.talking===30) {
      g.chest.rotateX(.045*focus)
      g.head.rotateY(.075*focus*(1-g.social.upset)*sin(u*7.2))
    }
    g.head.rotateY((.8*g.playerYaw-.13*sin(u*.71)*t)*focus)
    g.head.rotateX((-.78*g.playerPitch+.022*sin(u*3.1))*focus)
    g.head.rotateZ(.026*sin(u*1.8)*focus)
  }
  if ((g.talking === 27 || g.watch || !g.meal || g.meal.done || g.meal.paused) && g.voice?.y) {
    const emphasis = g.voice.y
    g.head.rotateX(0.052 * emphasis * sin(u * 5.2))
    g.head.rotateY((i === 0 ? -1 : 1) * 0.075 * emphasis * (1 - t))
    g.chest.rotateX(0.037 * emphasis)
    g.arm.rotateX(-0.11 * emphasis * t)
  }
  if (g.lounge && t) {
    const ease = sm(.25,.91,phase), side = i ? 1 : -1
    g.chest.rotateZ(.028 * ease * sin(u * .41))
    if(!g.patio)g.head.rotateY(side * .34 * glance * ease)
    g.head.rotateZ(.035 * ease * sin(u * .53))
  }
  if(g.patio && t){
    const partner=guests[1-i]
    const speaking=g.talking===16 || g.talking===17
    const listening=partner.talking===16 || partner.talking===17
    const yaw=wrap(atan2(partner.p.x-p.x,partner.p.z-p.z)-g.yaw)
    const attention=clamp(yaw,-1.05,1.05)*(speaking ? 1 : listening ? .76 : 0)
    g.patioLook=T.MathUtils.damp(g.patioLook||0,attention,4.5,step)
    const focus=g.patioLook*t*(1-sm(0,.21,g.awe))

    g.head.rotateY(.74*focus)
    g.chest.rotateY(.26*focus)
    g.head.rotateZ(.037*focus*sin(u*2.1))
    const chill=sm(.75,1,sin(u*.48))*t
    g.chest.rotateX(t*.013*sin(2*PI*breathing)+.062*chill)
    g.head.rotateX(.037*chill)
    g.chest.rotateY(.025*t*sin(u*.37))
  }
  attentionPose(g,step,t,watchingNow,stair||porch,dialogueTarget)
  // Resolve both boots after all torso, pelvis and balance layers.
  // Later root offsets used to drag a planted dining foot across the rug.
  if (dining) chairSteps(g,phase)
  else if (g.lounge && phase) sofaPose(g,phase)
  // Follow actual playback, not the time the exchange entered the queue.
  const speakingAtLanding = g.watch !== 'return' && (g.talking === 23 || g.talking === 24)
  if (speakingAtLanding || g.landingLook || g.landingPitch) {
    const target = i === 2 ? company?.[3]?.p : guests[2].p
    const looking = speakingAtLanding && target
    const yaw = looking ? clamp(wrap(atan2(target.x-p.x,target.z-p.z)-g.yaw),-1.17,1.17) : 0
    const pitch = looking ? (i === 2 ? -.065 : .19) : 0
    const ease = (from,to) => {
      const value=T.MathUtils.damp(from || 0,to,6,Math.min(step,.08))
      return abs(value)<.0001 ? 0 : value
    }
    const focus = g.landingLook = ease(g.landingLook,yaw)
    g.landingPitch = ease(g.landingPitch,pitch)
    g.chest.rotateY(.32*focus)
    g.head.rotateY(.68*focus)
    g.head.rotateX(g.landingPitch)
  }
  if(g.tap){
    // Match the release phase when a manual stop reverses this reach.
    const progress=clamp(min(g.tap/.67,(1.34-g.tap)/.58))
    const reach=sm(0,.94,progress)
    // Transfer weight through the spine so the shorter arm reaches the rim
    // without stretching the elbow or shifting the planted feet.
    g.spine.rotateX(.185*reach)
    g.chest.rotateX(.29*reach)
    g.head.rotateX(-.21*reach)
    const arm=g.performArms[1]
    readChain(arm)
    // Land index first and lift clear of the rim before drawing back.
    const press=sm(.82,1,progress)
    footGoal.copy(tapPoint)
    footGoal.y-=.061*press
    footGoal.lerp(ankle,1-reach)
    travelAxis.set(-.42,-1,-.24).transformDirection(body.matrixWorld)
    travelAxis.lerp(correction.subVectors(legB,legA).normalize(),1-reach)
    body.getWorldQuaternion(soleFrame).multiply(tapFrame)
    plant(arm,footGoal,travelAxis,legA,legB,ankle,bootFrame.slerp(soleFrame,reach))
    // Share axial rotation with the forearm, preserving the index
    // fingertip's world transform through contact and withdrawal.
    const wrist=arm[2].quaternion
    const twist=atan2(wrist.y,wrist.w)*2
    elbowRoll.setFromAxisAngle(lapY,wrap(twist)*reach)
    arm[1].quaternion.multiply(elbowRoll)
    wrist.premultiply(elbowRoll.invert())
    articulateHand(g,1,reach,.71,0,true)
  }
  if(g.hands && !g.tap && d<13)gestureHands(g,d)
  if(watchingNow){
    g.head.rotateY(.053*sin(u*.89)*g.rest)
    g.head.rotateX((.033+.024*sin(u*2.5))*g.rest)
    g.chest.rotateX(.022*sin(u*1.75)*g.rest)
    g.chest.rotateZ(.028*sin(u*.83)*g.rest)
  }
  // Keep the speech layer above walking and below the table and wrist IK.
  // Damping the low-frequency accent avoids driving the head at syllable rate.
  if(adult && body.visible && d<9.6 &&
      (speaking || guests[1-i].talking!=null || g.beat>.001 || g.followBeat>.001 || g.reply>.001)){
    // Accent, delayed acknowledgement and soft release. Keep these above
    // the body mixer but before the meal solver, so the glass meets the lips.
    const other=guests[1-i]
    const listener=!speaking && other.talking!=null && (!g.watch || g.farewell) && distance(g.p,other.p)<4
    const accent=g.voice.art.w
    const pitch=g.voice.art.z
    const attention=listener ? other.voice.art.w : 0
    g.beat=T.MathUtils.damp(g.beat||0,accent,7.4,step)
    g.reply=T.MathUtils.damp(g.reply||0,attention,4.3,step)
    g.followBeat=T.MathUtils.damp(g.followBeat||0,g.reply,3.8,step)
    const amount=(1-sm(5.3,9.6,d))*(g.tap ? .19 : g.gait>.5 ? .58 : 1)
    const tilt=(i?.028:-.022)*(g.beat+g.followBeat)
    const nod=(.041*g.beat-.029*pitch+.10*(g.reply-g.followBeat))*amount
    g.head.rotateZ(tilt*amount)
    g.head.rotateX(nod)
    g.neck.rotateX(-.31*nod)
  }
  if (g.voice.y>0) {
    const accent=g.voice.y
    g.neck.rotateX(.027*accent*sin(4.1*u))
    g.neck.rotateZ(.019*accent*cos(2.7*u))
  }
  const returningFromParty = party.replying || (party.state==='LEAVING' && !party.exited)
  const usingProps=!g.watch && g.meal && !g.meal.departed && !returningFromParty &&
    dine(g,step,plant,seatedHands)
  if(adult && phase && !usingProps)seatedHands(g)
  if(adult && g.meal && !g.watch && !speaking)mealAttention(g)
  expressionPose(g,step,d)
  if(i<2 && body.visible && d<10.5){
    const meal=g.meal
    poseMouth(g.mesh,g.voice,g.talking==null && !g.watch && meal && !meal.done && !meal.departed && !meal.paused?meal:null)
  }
  if(g.hair && body.visible && d<9)moveHair(g,step,d)
}
export function bottleDiscarded() {
  if (requested) queueDisposal(guests?.[0], performance.now()/1000)
}

function finishedSeconds(g) {
  const m=g.meal
  return m?.secondPlate && m.done && !m.newWine && !m.paused && !m.conversing && g.talking == null
}

export let firstDinnerFinished = false
let titleAnimation
async function showEndTitle(visit){
  const art=document.getElementById('endTitle')
  try { await art.decode() } catch { return }
  if(guests!==visit || dialogueStage!==21)return
  titleAnimation=art.animate([
    {opacity:0,offset:0,easing:'ease-in-out'},
    {opacity:1,offset:.2},
    {opacity:1,offset:.8,easing:'ease-in-out'},
    {opacity:0,offset:1}
  ],10000)
}

export function advanceFamily(dt, player, h, slide, cat, robot) {
  updateBootprints(U.tm.value,camera.position)
  if (!requested || !guests) return false
  const arrival=party.spawn(initialGuests[0],player)
  if(arrival)company=[...guests,arrival]
  if (boyContact && (h < 3 || distance(player, guests[2].p) > 0.67)) boyContact = false
  clock += dt
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  if(company){
    party.tick(dt,guests,visitRoute,frustum,player,h,cat,robot)
    const santa=company[3]
    if(!santa.active)company=null
    else {
      if(santa.delay>0){
        santa.delay-=dt
        poseSanta(santa,dt,clock,frustum)
      }else update(santa,min(.04,dt),player,h,slide,cat,robot)
    }
  }
  setGuestCasters(company||guests)
  for (const g of guests){
    if(g.gone)continue
    if(g.farewell)walkHome(g)
    else if(company||g.watch)audience(g,dt)
    update(g, min(0.04, dt), player, h, slide, cat, robot)
  }
  if (dialogueStage === 0 && guests[0].active && guests[0].p.z <= 0) {
    dialogueStage = 1
    exchange(guests, 0)
  }
  if (dialogueStage === 1 && guests[0].settle === 1 && guests[1].settle === 1) {
    dialogueStage = 2
    Promise.resolve(exchange(guests, 2)).then(() => {if(guests[0]===man)guests.slice(0,2).forEach(startDining)})
    // Reserve the next queue slot before TV reactions can intervene.
    exchange([guests[2]],34)
  }
  const [man,woman,boy] = guests
  advanceEvening(man,woman,dt)
  if (man.meal?.done && woman.meal?.done) firstDinnerFinished=true
  const meal = man.meal
  if(dialogueStage>=12){
    departure()
    if(dialogueStage===20)for(const g of guests){
      if(!g.gone && g.p.z>32 && !g.body.visible && g.bounds.center.distanceToSquared(camera.position)>225){
        g.gone=true
        g.active=g.castVisible=false
        g.breathe(g,0,1,false)
      }
    }
    if(dialogueStage===20 && guests.every(g=>g.gone)){
      dialogueStage=21
      showEndTitle(guests)
    }
    return guests.some(g=>g.active && abs(g.p.z)<1.9 && abs(g.p.x)<1.5)
  }
  playDisposal(man, exchange)
  if (meal?.paused === 'second' && !meal.secondBitePlayed) {
    meal.secondBitePlayed = meal.conversing = true
    Promise.resolve(exchange([man], 10)).finally(() => {
      meal.paused = meal.conversing = false
      man.voice.set(0, 0, 0, 0)
    })
  }
  if (woman.meal?.paused === 'middle' && meal?.paused === 'middle' && !woman.meal.midPlayed) {
    const pair = [woman, man]
    for (const g of pair) g.meal.midPlayed = g.meal.conversing = true
    Promise.resolve(exchange(pair, 8)).finally(() => {
      for (const g of pair) {
        g.meal.paused = g.meal.conversing = false
        g.voice.set(0, 0, 0, 0)
      }
    })
  }
  if (dialogueStage >= 2 && dialogueStage <= 5) requestSeconds(guests,clock)
  if (dialogueStage === 2 && woman.meal?.done) {
    dialogueStage = 3
    Promise.resolve(exchange([woman],5)).then(() => { if(guests[1]===woman)dialogueStage = 4 })
  }
  if (dialogueStage === 4 && man.meal?.done) {
    dialogueStage = 5
    Promise.resolve(exchange([man],6)).then(()=>{ if(guests[0]===man) man.meal.seconds = woman.meal.seconds = true })
  }
  if (dialogueStage === 5 && finishedSeconds(man) && finishedSeconds(woman) && !servingGuest()) {
    dialogueStage = 6
    man.meal.departed = woman.meal.departed = true
    woman.departAt = clock
    man.departAt = clock + 1.7
  }
  if(dialogueStage===7 && man.lounge && woman.lounge && man.settle===1 && woman.settle===1){
    sofaTime ??= clock
    if(clock-sofaTime>=2){
      dialogueStage=8
      woman.riseAt=clock
      man.riseAt=clock+2.15
    }
  }
  if(dialogueStage===8 && man.patio && woman.patio && man.settle===1 && woman.settle===1){
    dialogueStage=9
    // Both lines occupy one queue slot. Only the audio end event releases
    // the pair, and an old visit cannot move the newly reset characters.
    Promise.resolve(exchange([woman,man],16)).then(()=>{
      if(dialogueStage!==9 || guests[0]!==man || guests[1]!==woman)return
      dialogueStage=10
      man.riseAt=clock
      woman.riseAt=clock+.58
    })
  }
  if(dialogueStage===10){
    // Fire on the same doorway crossing as the troll countdown, before seating.
    if(!patioAsked && man.returning && woman.returning && man.active && woman.active &&
       man.p.z<=-.42 && woman.p.z<=-.42){
      patioAsked=true
      for(const guest of [man,woman]){
        const i=guest.i
        // Separate queue entries let a pour cancel just the pending speaker.
        const needsWine=()=>guests[i]===guest && guest.active && !guest.watch &&
          guestGlassEmpty(i) && !wineExhausted()
        if(needsWine())exchange([guest],25+i,needsWine)
      }
    }
    for(const guest of [man,woman]){
      if(!guest.watch && guest.returning && guest.settle===1 && guest.meal.departed)resumeWine(guest.meal)
    }
    if(man.meal?.wineOnly && woman.meal?.wineOnly)dialogueStage=11
  }
  // Undefined on first sitting, then react only to a falling power edge.
  if (dialogueStage === 11 && party.exited && !party.replying) {
    requestWine ??= wineDialogue(exchange, guestGlassEmpty, wineExhausted, actor=>{
      if(guests[0]===actor)dialogueStage=12
    })
    requestWine(guests, clock)
  }
  if (boy.settle === 1) {
    if (!television.on && boy.tvOn !== false && !boy.pendingTV && clock >= (boy.nextTV || 0)) {
      boy.pendingTV = true
      Promise.resolve(exchange([boy],7,()=>!television.on)).finally(()=>{
        boy.pendingTV = false
        boy.nextTV = clock + 20
      })
    }
    boy.tvOn = television.on
  }
  return (company||guests).some((g) => g.active && abs(g.p.z) < 1.9 && abs(g.p.x) < 1.5)
}

function releaseSeats(){
  mountainFace=null
  U.seatPressure?.value.set(0,0)
  for(const id of guestSeats)places[id].pull?.(0)
}
export function endVisit(){
  releaseSeats()
  titleAnimation?.cancel()
  titleAnimation=undefined
  party.dispose()
  company=null
  requested=boyContact=false
  dialogueStage=22
  setGuestCasters(null)
  for(const g of guests || []){
    g.active=g.body.visible=g.castVisible=false
    g.gone=true
    g.breathe(g,0,1,false)
    if(g.meal)leaveSetting(g.meal)
  }
  // Invalidate continuation checks on outstanding guest conversations.
  guests=guests?.map(g=>({...g}))
}
export function resetFamily(){
  releaseSeats()
  titleAnimation?.cancel()
  titleAnimation=undefined
  party.dispose()
  party=christmasVisit()
  company=null
  setGuestCasters(null)
  requested=boyContact=firstDinnerFinished=false
  patioAsked=false
  requestWine=undefined
  requestSeconds=servingDialogue(exchange)
  sofaTime=undefined
  clock=dialogueStage=retries=0
  if(!initialGuests)return
  guests=initialGuests.map((base,i)=>{
    const g=guests[i]
    if(g.meal){
      g.meal.morsel.removeFromParent()
      g.meal.morsel.material.dispose()
    }
    g.breathe(g,0,1,false)
    g.body.visible=false
    g.model.position.setScalar(0)
    g.mixer.stopAllAction()
    if(g.hair)restHair(g.hair)
    g.mesh.skeleton.pose()
    g.walk.reset().setEffectiveWeight(1).play()
    g.sit.reset().setEffectiveWeight(0).play()
    g.mixer.setTime(0)
    g.voice.press.value=0
    g.voice.art.setScalar(0)
    g.voice.seconds=0
    g.voice.mandible=-1
    g.mesh.userData.muscles.setScalar(0)
    g.mesh.userData.nuance.setScalar(0)
    g.mesh.userData.affect.value.setScalar(0)
    g.voice.setScalar(0)
    g.mesh.userData.gaze.value.set(0,0)
    g.mesh.userData.convergence.value=0
    g.mesh.userData.pupilRadius.value=.38
    g.mesh.userData.lidFollow.value=0
    g.blink.value=0
    if(g.mesh.userData.lashes)g.mesh.userData.lashes.material.uniforms.lag.value=0
    g.mesh.userData.expression.value.set(0,0,0,1)
    if(g.mesh.userData.mouth)poseMouth(g.mesh,g.voice,null)
    return {...base,social:i<2?socialState(i):null,p:base.p.clone(),route:base.route.map(pt=>pt.clone()),
      pose:base.pose.map(({bone})=>({bone,rotation:bone.quaternion.clone()})),
      stance:base.legs.map(()=>({anchor:new T.Vector3(),toe:new T.Vector3(),cycle:-1}))}
  })
  if(DEBUG)window.family=guests
}
