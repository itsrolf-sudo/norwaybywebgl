// Deck coordinates in cabin metres. Build only on the first patio trip.
// Keep the path around the fire clear of the slanted arms and chair backs.
export function deckPlanner(chairs, obstacles) {
  const cells=[], grid=new Map(), step=.12
  const solid=obstacles.filter(b=>b.z>=0 && b.low<1.8 && b.hi>0 &&
    !chairs.some(([cx,cz])=>cx===b.x && cz===b.z))
  for(let i=-35;i<=10;i++)for(let j=-4;j<=31;j++){
    const x=i*step,z=j*step
    if(z<.48 && Math.abs(x)>.48)continue
    if(chairs.some(([cx,cz,a])=>{
      const u=x-cx,v=z-cz,c=Math.cos(a),s=Math.sin(a)
      return Math.abs(u*c-v*s)<.74 && Math.abs(u*s+v*c)<.8
    }))continue
    if(Math.hypot(x+5,z-2.68)<1.1)continue
    if(solid.some(b=>Math.abs(x-b.x)<b.w+.29 && Math.abs(z-b.z)<b.d+.29))continue
    const cell={x,y:0,z,i,j,links:[]}
    grid.set(i+j*64,cell)
    cells.push(cell)
  }
  for(const c of cells)for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    const k=c.i+c.j*64
    if(!(a||b)||!grid.has(k+a)||!grid.has(k+b*64))continue
    const n=grid.get(k+a+b*64)
    if(n)c.links.push(n)
  }
  return (start,end,avoid)=>{
    const nearest=p=>{
      const d=q=>(q.x-p.x)**2+(q.z-p.z)**2
      return cells.reduce((best,c)=>d(c)<d(best)?c:best)
    }
    const first=nearest(start),last=nearest(end)
    const queue=[first],prev=new Map([[first,null]])
    for(const c of queue){
      if(c===last)break
      for(const n of c.links)if(!prev.has(n)&&!avoid?.(n)){
        prev.set(n,c)
        queue.push(n)
      }
    }
    if(!prev.has(last))return []
    const path=[end]
    for(let n=last;n!==first;n=prev.get(n))path.push({x:n.x,y:0,z:n.z})
    return path.reverse()
  }
}
