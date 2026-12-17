"""Offline asset bake. Requires numpy, scipy. Run from the project root."""
import gzip, struct, zlib
from math import sin, cos, pi, sqrt, exp, hypot
from random import Random
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter

rng = np.random.default_rng(750)
rand = Random(301).uniform


def atlas():
    # Four linear 256px swatches. XY normal, relief tint, perceptual roughness.
    def noise(width):
        n = gaussian_filter(rng.normal(size=(256, 256)), width, mode='wrap')
        return n / n.std()

    def tile(height, value, rough):
        dz, dx = np.gradient(height)
        normal = np.sqrt(1 + dx*dx + dz*dz)
        return np.stack([.5-.5*dx/normal, .5+.5*dz/normal, value, rough], axis=-1)

    grain, pock, mince, broad = [noise(s) for s in (.53, 1.25, 3, 9)]
    crust = .45*broad+.35*mince+.21*pock+.11*grain
    patty = tile(2.5*crust+.09*grain, .51+crust*.34, .375+.055*mince-.07*pock)
    pepper = np.maximum(0, -pock-1.78)
    meat = tile(.08*grain+.21*mince-.45*pepper,
                .56+.086*grain+.091*mince-.85*pepper, .39+.045*pock)
    potato = tile(.047*grain+.18*pock+.58*broad,
                  .54+.04*broad+.024*mince, .41+.03*mince)
    glaze = tile(.018*grain+.08*mince, .5+.012*broad, .25+.013*mince)
    img = np.vstack((np.hstack((patty, meat)), np.hstack((potato, glaze))))
    img = np.round(img.clip(0, 1)*63).astype(np.uint8)*4
    # KTX2 VK_FORMAT_R8G8B8A8_UNORM, KTX_SS_ZLIB. Mips generated on upload.
    pack = struct.pack
    samples = b''.join(pack('<HBB4xII', i*8, 7, channel, 0, 255)
                       for i, channel in enumerate([0, 1, 2, 15]))
    dfd = pack('<IIHH4B4xB7x', 92, 0, 2, 88, 1, 0, 1, 0, 4)+samples
    data = zlib.compress(img.tobytes(), 9)
    head = b'\xabKTX 20\xbb\r\n\x1a\n'+pack('<13I2Q', 37, 1, 512, 512, 0, 0, 1, 0, 3,
                                              104, len(dfd), 0, 0, 0, 0)
    Path('dinner.ktx2').write_bytes(head+pack('<3Q', 104+len(dfd), len(data), img.nbytes)+dfd+data)


# Coordinates in mm with +Z facing the aisle. Colour values are sRGB.
points, faces = [], []
ivory, roast, cut, yellow, wet, herbs, case = 51, 52, 53, 54, 55, 56, 0


def vertex(x, y, z, material, colour, u, v):
    tile = {roast: 0, cut: 1, yellow: 2, case: 1}.get(material, 3)
    points.append([x, y, z, material, *colour,
                   (tile % 2 + .05 + .9*u)/2, (tile//2 + .05 + .9*v)/2])


def loft(n, rows, fn):
    for j, row in enumerate(rows):
        start = len(points)
        for i in range(n):
            fn(2*pi*i/n, *row)
            if j:
                a, b = start+i, start+(i+1) % n
                faces.extend([(a-n, b-n, a), (a, b-n, b)])


def tint(rgb, f):
    return [min(255, c*f) for c in rgb]


def oval(x, y, z, width, high, deep, colour, m, n, count, yaw=0, lumps=0):
    phase = rand(0, 6)
    def pt(t, r, h):
        k = 1 + lumps*(.52*sin(t*4+phase)*r+.32*sin(6*h+t*3)*r+.24*cos(9*r))
        a, b = width*sin(t)*r*k, deep*cos(t)*r*k
        vertex(x+a*cos(yaw)+b*sin(yaw), y+h*high*k, z-a*sin(yaw)+b*cos(yaw),
               m, colour, .5+.46*sin(t)*r, .5+.46*cos(t)*r)
    loft(n, [(max(.002, sin(j*pi/count)), -cos(j*pi/count)) for j in range(count+1)], pt)


# Rolled rim, shallow well and a recessed underside inside the foot ring.
loft(72, [(0, 4), (73, 3), (74, 0), (79, 0), (80, 3), (93, 5), (116, 11),
          (136, 19), (140, 22), (140, 24), (139.4, 24.8), (138.6, 25.2), (137.5, 25.25), (136, 24.8), (132, 23), (119, 17),
          (104, 12), (91, 9.5), (78, 9), (54, 9), (0, 9)],
     lambda t,r,y: vertex(r*sin(t), y, r*cos(t), ivory, (251,248,243),
                           .5+.49*r*sin(t)/140, .5+.49*r*cos(t)/140))


def gravy(t, r, h):
    k = 1+.018*cos(t*11)+.03*sin(t*6)
    x,z = 90*k*r*sin(t), 16+94*k*r*cos(t)
    # Slight meniscus where the gravy wets the edges of the food.
    edge = min(hypot(x-px,z-pz)-radius for px,pz,radius in
               [(-76,23,32),(-40,69,33),(-37,-24,19),(30,40,22),
                (14,94,22),(14,-63,42),(74,-24,41)])
    h += 2.4*exp(-abs(edge)/3.8) + .49*sin(x*.15)*sin(z*.18)
    vertex(x, h, z, wet, (136,69,30), .5+x/205, .43+z/210)


loft(64, [(1, 9.1), (1, 12), (.99, 14), (.95, 14.5)]+[(j/22, 14.5) for j in range(20,-1,-1)], gravy)

# The browning increases towards the contact face of the patties.
for cx,cz,angle in [(-76, 24, -.46), (-39, 69, -.61)]:
    def patty(t, r, h, sear):
        f = .032*sin(5*t+cx)+.019*cos(9*t+3*h)+rand(-.062,.062)
        a,b = 33*r*sin(t)*(1+f), 38*r*cos(t)*(1+f)
        x,z = a*cos(angle)+b*sin(angle), b*cos(angle)-a*sin(angle)
        y = 10+h*30+rand(-1.67,1.67)*min(1,r*2.7)+sin(.27*x)*cos(.21*z)*1.6
        colour = tint((165-47*sear, 107-50*sear, 68-38*sear), rand(.9,1.11))
        vertex(cx+x, y, cz+z, roast, colour, .5+x/99+.072*sin(h*8), .5+z/99+.071*cos(h*9))
    loft(30, [(.65,0,0), (.82,.16,0), (.94,.30,.04), (1,.47,.09), (.93,.76,.34),
              (.82,.92,.77), (.69,.97,1), (.53,1,.9), (.36,1,.75), (.19,1,.9), (0,1,1)], patty)

# Overlapping oblique cuts with a fine browned casing.
for cx,cz,tilt,yaw in [(85,35,.145,.49), (58,49,.53,.06), (31,44,.46,-.39)]:
    def sausage(t,r,h,inner):
        a, b = 21*sin(t)*r, 35*cos(t)*r
        u = a*cos(tilt)-h*sin(tilt)
        x = cx+u*cos(yaw)+b*sin(yaw)
        y = 10+22*sin(tilt)+a*sin(tilt)+h*cos(tilt)
        z = cz+b*cos(yaw)-u*sin(yaw)
        colour = (227,158,139) if inner else tint((159,85,40),rand(.9,1.13))
        vertex(x,y,z,cut if inner else case,colour,.5+a/47,.5+b/74)
    loft(26, [(0,0,0),(.92,0,0),(1,1,0),(1,14,0),(.99,15,0),
              (.945,15.8,0),(.912,16,1),(.81,16.2,1),(.57,16.35,1),(.3,16.4,1),(0,16.45,1)], sausage)

for cx,cz,w,d,h in [(-55,-68,30,25,22),(-87,-27,25,27,24),(-38,-22,28,26,22)]:
    oval(cx,11+h,cz,w,h,d,(255,207,63),yellow,20,12,0,.084)
    for j in range(8):
        a, b = rand(-.66,.66),rand(-.65,.65)
        for k in range(3):
            t=j+2.094*k
            u,v=a+sin(t)*.057,b+cos(t)*.057
            y=11+h*(1+sqrt(max(0,1-u*u-v*v)))
            oval(cx+u*w,y,cz+v*d,1.82,1.43,2.82,(66,105,21),herbs,5,3,t)

# Curled ribbons laid over two uneven mounds, with ridged centres.
for red in (True,False):
    x,y,z,w,h,d = (14,11,-63,48,39,48) if red else (74,11,-24,43,36,42)
    colour=(144,12,55) if red else (255,213,144)
    oval(x,y+4,z,w-4,h-8,d-4,tint(colour,.89),wet,20,10,0,.14)
    for j in range(128):
        t=j*2.39996
        angle=rand(0,6.28)
        polar=1.52*sqrt((j+.5)/128)
        length=rand(21,48)
        half=rand(1.95,4.25)
        col=tint(colour,rand(.84,1.17))
        seed=None
        # Map each curled strip into the tangent plane of the mound,
        # then bend it back towards the plate along the outer slope.
        for k in range(8):
            s=(k/7-.5)*length
            l=3.0*sin(s*.23+t)+1.4*sin(s*.48+angle)
            for side in (-1,0,1):
                off=l+half*side
                u=(cos(angle)*s-sin(angle)*off)/w
                v=(sin(angle)*s+cos(angle)*off)/d
                q=sin(polar)+cos(polar)*u
                b=cos(polar)-sin(polar)*u
                scale=(1+u*u+v*v)**-.5
                f=scale*(1+.06*sin(s*.42+j)+.067*cos(s*.22+t)
                         +.041*side*cos(s*.23+j)-abs(side)*.022+.066*sin(3*t+2*polar))
                px=w*(q*cos(t)-v*sin(t))*f
                pz=d*(q*sin(t)+v*cos(t))*f
                py=y+h*max(.01,b*f)+2*cos(j*2.1)
                idx=len(points)
                vertex(x+px,py,z+pz,wet,col,k/7,.5+.41*side)
                if k and side>-1:
                    faces.extend([(idx-4,idx-1,idx),(idx-4,idx,idx-3)])
                if not red and side==0 and k==3 and j%4==0 and b>.43:
                    seed=(x+px,py+.81,z+pz)
        if seed:
            oval(*seed,1.05,1.,2.72,(116,55,13),herbs,6,4,angle)

oval(14,15,93,31,10,18,(133,0,22),wet,18,8,.05,.16)
for i in range(36):
    r=sqrt(i/36); t=i*2.4
    size=rand(3.7,5.7)
    oval(14+28*r*sin(t),15+13*sqrt(1-r*r)+rand(-2,2),94+15*r*cos(t),
         size,size*.93,size,tint((148,1,24),rand(.76,1.09)),wet,8,6,0,.075)


def lighting(xyz,normal,triangles,receivers):
    A,B,C=xyz[triangles].transpose(1,0,2)
    cross=np.cross(B-A,C-A)
    xyz,normal=xyz[:receivers],normal[:receivers]
    # Hemisphere occlusion and soft visibility from the existing cabinet strip.
    # Sample triangle surfaces proportional to their area, then project depth
    # from a Fibonacci hemisphere. No visibility calculations run in the game.
    area = np.linalg.norm(cross,axis=1)
    ids = rng.choice(len(area), 320000, p=area/area.sum())
    u,v = np.sort(rng.random((2,len(ids))),axis=0)
    sample = A[ids]*u[:,None]+B[ids]*(v-u)[:,None]+C[ids]*(1-v[:,None])
    def visible(ray):
        axis = np.cross([1,0,0],ray)
        axis /= np.linalg.norm(axis)
        basis = np.array([axis,np.cross(ray,axis),ray]).T
        def project(p):
            x,y,z = (p@basis).T
            return (180+x).astype(int)+360*(180+y).astype(int),z
        i,d=project(sample)
        depth=np.full(360*360,-200.)
        np.maximum.at(depth,i,d)
        depth=maximum_filter(depth.reshape((360,360)),2).ravel()
        j,q=project(xyz+normal*.8)
        return np.clip((q-depth[j]+3)*.48,0,1)
    light=np.zeros(len(xyz))
    total=light.copy()
    for i in range(48):
        t=i*2.39996
        y=(i+.5)/48
        r=sqrt(1-y*y)
        ray=np.array([r*sin(t),y,r*cos(t)])
        w=np.maximum(0,normal@ray)
        total+=w
        light+=visible(ray)*w
    ao=np.sqrt(.13+.87*light/np.maximum(total,.01))
    lamp=np.zeros(len(xyz))
    for x in np.linspace(-.9,.9,12):
        ray=np.array([x,1.,-.22])
        ray/=np.linalg.norm(ray)
        lamp+=visible(ray)*np.clip(normal@ray,0,1)/12
    lamp=np.sqrt(.035+.215*lamp)
    return ao,lamp


def portions(xyz,normal,triangles):
    # Same collapse centres and bite intervals as dinner.js. Only the well
    # and the sauce receive new light. The other pieces retain their detail.
    sections=[(1512,0,0,0,8),(3112,-76,24,0,1),(3442,-39,69,4,5),
        (3772,85,35,6,7),(4058,58,49,3,4),(4344,31,44,1,2),
        (4630,-55,-68,5,6),(5370,-87,-27,4,5),(6110,-38,-22,2,3),
        (6850,14,-63,2,6),(10142,74,-24,3,8),(13722,14,93,0,8)]
    for bite in range(1,9):
        shape=xyz.copy()
        for (start,x,z,a,b),end in zip(sections,[r[0] for r in sections[1:]]+[len(xyz)]):
            t=min(1,max(0,(bite-a)/(b-a)))
            shape[start:end]+=t*t*(3-2*t)*([x,10,z]-shape[start:end])
        ao,lamp=lighting(shape,normal,triangles,3112)
        yield np.rint(np.column_stack((lamp,ao))*255).astype('u1').tobytes()


def bake():
    mesh = np.array(points)
    triangles = np.array(faces)
    xyz = mesh[:, :3]
    A, B, C = xyz[triangles].transpose(1,0,2)
    cross = np.cross(B-A, C-A)
    normal = np.zeros_like(xyz)
    for group in triangles.T:
        np.add.at(normal, group, cross)
    # Merge the split centre normals on the patties for a continuous crust.
    for cx,cz in [(-76,24),(-39,69)]:
        mask=(mesh[:,3]==roast)&(np.hypot(xyz[:,0]-cx,xyz[:,2]-cz)<3)
        normal[mask]=[0,1,0]
    normal /= np.maximum(1e-8,np.linalg.norm(normal,axis=1)[:,None])

    ao,lamp=lighting(xyz,normal,triangles,len(xyz))
    # Quantized vertex streams; face indices follow the vertex data.
    out=struct.pack('<II',len(points),triangles.size)
    out+=np.round(xyz*128).astype('<i2').tobytes()
    out+=np.round(mesh[:,7:9]*65535).astype('<u2').tobytes()
    out+=np.round(normal*127).astype('i1').tobytes()
    out+=np.round(np.column_stack((mesh[:,4:7],mesh[:,3],ao*255,lamp*255))).astype('u1').tobytes()
    if len(out)%2: out+=bytes(1)
    out+=triangles.astype('<u2').tobytes()
    assert len(points)<65535 and np.isfinite(mesh).all()
    out+=b''.join(portions(xyz,normal,triangles))
    Path('dinner.gz').write_bytes(gzip.compress(out,mtime=0))
    print(len(points), 'vertices,',len(faces),'triangles')


if __name__=='__main__':
    atlas()
    bake()
