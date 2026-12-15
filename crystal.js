// Probe and analytic light images in linear colour. Only used on small glass
// surfaces. The cabin windows keep their cheaper single-sample path.
export const crystal = `
float glassF(float cosine){
  float t=1.-clamp(cosine,0.,1.);
  return .04258+.95742*t*t*t*t*t; // n = 1.52
}
vec3 cabinAxis(vec3 d){
  return vec3(.924909*d.x+.380188*d.z,d.y,.924909*d.z-.380188*d.x);
}
float reflectedLight(vec3 d,vec3 r,float focus){
  float d2=max(.001,dot(d,d));
  float align=max(0.,dot(d,r))*inversesqrt(d2);
  float width=1.+focus*(1.-min(align,1.));
  return 1./((.12+d2)*width*width);
}
vec3 cabinReflection(vec3 w,vec3 ray,vec2 lights,vec3 sky,float time){
  vec3 p=cabinAxis(w-vec3(6.32,0.,-19.6)),r=cabinAxis(ray);
  float kitchen=1.-smoothstep(-5.1,-3.8,p.x);
  float on=mix(lights.x,lights.y,kitchen);
  // Broad reflections of wood and snow, interrupted by narrow window rails.
  float band=1.-smoothstep(.024,.084,abs(abs(r.x)-.64));
  float pane=smoothstep(-.38,.1,r.y)*(1.-smoothstep(.55,.83,r.y));
  vec3 ambient=sky*vec3(.75,.86,1.)*(.08+pane*(.22+1.75*band));
  vec3 warm=vec3(1.,.59,.31);
  ambient+=warm*on*(.095+.15*r.y*r.y+.64*band);
  vec3 d=p-vec3(-6.938,.976,-5.07);
  if(dot(d,d)<12.){
    vec3 lamp=vec3(-6.928,1.96,-6.083+.996*clamp(round((p.z+6.083)/.996),0.,2.));
    ambient+=warm*on*7.*reflectedLight(lamp-p,r,24.);
    // Candle reflections stay independent of the electric light switches.
    vec3 dz=vec3(0.,0.,.431);
    float flame=reflectedLight(dz-d,r,54.)+reflectedLight(-dz-d,r,54.);
    ambient+=vec3(1.,.44,.13)*(.99+.045*sin(time*7.))*(1.65*flame+.066/(.32+dot(d,d)));
  }
  return ambient;
}
`
