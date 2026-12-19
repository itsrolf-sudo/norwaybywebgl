// Inside of the stemware lathe, in mm. The same profile drives the fill
// integral, the moving contact line and the angle at which wine reaches the lip.
export const servingML=125
export const bowl = [
  [94,0],[95,9],[97,18],[100,26],[103,31],[107,36],[113,40.9],
  [121,43.8],[130,45.2],[142,45.5],[154,45],[166,43.9],[180,42.1],
  [215,36.5],[219.75,36.35]
]
export const [rim, radius] = bowl.at(-1)
const {sqrt,acos,PI,cos,sin,min,max} = Math
const frustum = (h,a,b)=>PI*h*(a*a+a*b+b*b)/3

// Horizontal section of a tilted bowl. The liquid is on the x <= cut
// side of a circular disc. Integrate only the partially filled interval by
// quadrature, even if it is a fraction of a mm high on a nearly level glass.
function segment(r,cut) {
  if(cut<=-r)return 0
  if(cut>=r)return PI*r*r
  return r*r*acos(-cut/r)+cut*sqrt(r*r-cut*cut)
}
const sections=bowl.slice(1).map(([top,b],i)=>{
  const [y,a]=bowl[i],dy=top-y
  return {y,a,top,b,dy,full:frustum(dy,a,b)}
})
export function volume(h,c,s){
  let v=0
  for(let k=0;k<sections.length;k++){
    const {y,a,top,b,dy,full}=sections[k]
    const p=h-c*y,q=h-c*top
    // After the widest point the clearance can only decrease again.
    if(p<=-s*a && q<=-s*b){
      if(q+s*b<=p+s*a)break
      continue
    }
    if(p>=s*a && q>=s*b){
      v+=full
      continue
    }
    if(s<1e-8){
      const t=p/(p-q)
      v+=frustum(dy*t,a,a+(b-a)*t)
      continue
    }
    let lo=0,hi=1
    const l=p-s*a,r=q-s*b
    if(l>0 || r>0){
      const t=l/(l-r),d=a+(b-a)*t
      if(l>0){lo=t;v+=frustum(dy*t,a,d)}
      else {hi=t;v+=frustum(dy*(1-t),d,b)}
    }
    const u=p+s*a,w=q+s*b
    if(u<0)lo=u/(u-w)
    else if(w<0)hi=u/(u-w)
    const mid=(lo+hi)*.5,span=(hi-lo)*.5,dr=b-a
    const rm=a+dr*mid,cut=(p+(q-p)*mid)/s
    const off=.77459666924*span,dx=(q-p)*off/s
    v+=dy*span/9*(8*segment(rm,cut)+5*(segment(rm-dr*off,cut-dx)+segment(rm+dr*off,cut+dx)))
  }
  return v*.001
}

export function surfaceHeight(ml,c=1,s=0){
  let low=Infinity,high=rim*c-radius*s
  for(let i=0;i<bowl.length;i++)low=min(low,bowl[i][0]*c-bowl[i][1]*s)
  // The upper bound is the lowest point on the rim. Seven microns or
  // better at normal fill levels. Overflow is handled by the outflow step.
  for(let k=0;k<15;k++){
    const mid=(low+high)*.5
    if(volume(mid,c,s)<ml)low=mid
    else high=mid
  }
  return (low+high)*.5
}

const rad=PI/180
const retention=Float32Array.from({length:65},(_,i)=>{
  const a=(40+i)*rad
  return volume(rim*cos(a)-radius*sin(a),cos(a),sin(a))
})
export function retained(angle){
  const t=max(0,angle/rad-40)
  if(t>=retention.length-1)return 0
  const j=Math.floor(t)
  return retention[j]+(t-j)*(retention[j+1]-retention[j])
}
export function sipAngle(ml){
  let lo=0,hi=retention.length-1
  while(hi-lo>1){
    const j=(lo+hi)>>1
    if(retention[j]>ml)lo=j
    else hi=j
  }
  return (40+lo+(retention[lo]-ml)/(retention[lo]-retention[hi]))*rad
}
