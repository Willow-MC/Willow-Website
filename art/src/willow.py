from vox import *; from mc import fit; import sys,os
# the willow of the start page. what: full | base | back | front | mapback | mapfront
what=sys.argv[1]; W=int(sys.argv[2]); spp=int(sys.argv[3]); out=sys.argv[4]
r=random.Random(11); ISO=(-.58,1,-.27)   # where the camera looks
leaf={}; wood={}; birth={}
def h(*a): return random.Random(str(a)).random()
# ---- trunk and branches
def seg(a,b,ra,rb,t0,t1,n=60):
    for i in range(n+1):
        t=i/n; c=[a[k]+(b[k]-a[k])*t for k in range(3)]; rad=ra+(rb-ra)*t
        for x in range(math.floor(c[0]-rad),math.ceil(c[0]+rad)+1):
            for y in range(math.floor(c[1]-rad),math.ceil(c[1]+rad)+1):
                if math.hypot(x+.5-c[0],y+.5-c[1])<=rad: wood.setdefault((x,y,math.floor(c[2])),'x' if abs(b[2]-a[2])<max(abs(b[0]-a[0]),abs(b[1]-a[1])) else 'z')
P=[(0,0,0),(.8,.2,3.4),(-.6,.5,7),(.3,.3,10.5)]
for a,b,x,y in((P[0],P[1],1.55,1.25),(P[1],P[2],1.25,1.15),(P[2],P[3],1.15,.95)): seg(a,b,x,y,0,1)
for a in(20,95,170,250,320): c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); seg((c*1.1,s*1.1,1.3),(c*2.7,s*2.7,0),.7,.6,0,1)
tips=[]
for a,l,z0,z1 in((10,6.3,8,12.4),(62,5.8,9,13.6),(118,5.8,8.4,13.2),(172,6.5,8,12.2),(222,6.0,8.6,12.6),(272,5.2,7.8,11.8),(322,6.0,9,13)):
    c,s=math.cos(math.radians(a)),math.sin(math.radians(a)); e=(c*l,s*l,z1); seg((0,.3,z0),e,.75,.55,0,1); tips.append(e)
# ---- crown: a few soft clumps, then strands that hang from its rim
clumps=[(-.4,.2,14.6,5.4,3.5),(1.6,-1,15.4,3.6,3.1)]+[(x*1.03,y*1.03,z+.7,3.0+.4*math.sin(i*2.4),2.3+.3*math.cos(i*1.7)) for i,(x,y,z) in enumerate(tips)]
def inside(x,y,z,g=0):
    return any(((x-a)/(R+g))**2+((y-b)/(R+g))**2+((z-c)/((H+g) if z>=c else (H*.62+g)))**2<=1 for a,b,c,R,H in clumps)
for x in range(-13,14):
    for y in range(-13,14):
        for z in range(9,24):
            if inside(x+.5,y+.5,z+.5) and (x,y,z) not in wood and h('hole',x,y,z)>.16: leaf[x,y,z]=1
top={}
for (x,y,z) in leaf: top[x,y]=min(top.get((x,y),99),z)
strand={}
for (x,y),z in sorted(top.items()):
    d=math.hypot(x+.5,y+.5); rim=max(0,min(1,(d-3.6)/4.6))
    n=math.sin(x*1.35+1)+math.sin(y*1.15+2.1)+math.sin((x+y)*.7)   # neighbours hang alike, so it falls in locks
    if h('gap',x,y)<.60-.34*rim: continue
    a_=math.degrees(math.atan2(y+.5,x+.5))%360
    if 222<a_<296 and h('open',x,y)<.62: continue   # a view of the trunk
    L=.8+rim*6.0+n*1.3+h('len',x,y)*3.6
    L=max(1,min(L,z-2.2-h('end',x,y)*2.6)); strand[x,y]=(z,L)
moss=[]
for (x,y),(z,L) in strand.items():
    full=int(L*.30); 
    for i in range(1,full+1): leaf.setdefault((x,y,z-i),2)
    n=int(L)-full
    for i in range(1,n+1): moss.append((x,y,z-full-i,i==n))
def bt(x,y,z):  # when a leaf grows: outwards from the trunk, then down
    return min(1,(math.hypot(x+.5,y+.5)/10.5*.42)+max(0,16.5-z)/14.5*.62+h('b',x,y,z)*.09)
# ---- ground
R0=8.9; ground={}
def rim(x,y): a=math.atan2(y,x); return R0+.55*math.sin(3*a+.6)+.35*math.sin(5*a+2)
POND=(3.3,-4.0,2.25)
for x in range(-11,12):
    for y in range(-11,12):
        d=math.hypot(x+.5,y+.5); rr=rim(x+.5,y+.5)
        if d>rr: continue
        p=math.hypot((x+.5-POND[0])/1.3,y+.5-POND[1])<POND[2] and d<rr-1.5
        ground[x,y,-1]='water' if p else 'grass'
        dep=int((rr-d)*.52+1.0+h('dep',x,y)*.35)
        for z in range(1,min(dep,4)+1): ground[x,y,-1-z]='dirt' if z<=1+(h('d',x,y)>.6) else 'stone'
        if p: ground[x,y,-2]='dirt'; ground.setdefault((x,y,-3),'stone')
# ---- materials and objects
reset(W,W,spp); world('#e6f2ff',.80); sun((.80,.62,-.95),4.3,'#ffedc4',.05); sun((-1,.35,-.25),.9,'#b9f0d8',.4)
c=bpy.context.scene.cycles; c.transparent_max_bounces=48; c.adaptive_threshold=.006
objs={'base':[],'back':[],'front':[]}
def tint(p,k):  # sunlit yellow green on top and at the tips, deeper inside
    d=min(1,math.hypot(p[0]+.5,p[1]+.5)/10); lock=.5+.5*math.sin(p[0]*1.9+p[1]*1.3); t=.12+.46*d+.20*h('t',*p)+.20*lock+(.10 if p[2]>14 else 0); a,b=(.20,.52,.12),(.80,1.12,.30); t=min(1,t)
    return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
mats={}
def mat(k):
    if k not in mats: mats[k]=blockmat(k,'block/'+k,emit=.10 if 'leaves' in k or 'moss' in k else .05,spec=.05)
    return mats[k]
depth=lambda x,y:x*ISO[0]+y*ISO[1]   # > 0 is behind the trunk
w=World(); w.g=dict(wood)
w.faces(lambda b,k,p:'dark_oak_log' if b=='z' else 'dark_oak_log',lambda a,b:True,lambda b,k,p:(2.0,1.75,1.55))
g=World(); g.g=ground
GT=(.62,.98,.34)
def gk(b,k,p):
    if b=='grass': return {'+z':'grass_block_top','-z':'dirt'}.get(k,'grass_block_side')
    return {'dirt':'dirt','stone':'stone'}.get(b)
def hid(a,b): return b!='water' or a=='water'
g.faces(gk,hid,lambda b,k,p:tuple(v*(.94+.12*h('g',*p)) for v in GT) if b=='grass' and k=='+z' else (1,1,1))
for q in(w,g):
    for k,v in q.q.items(): objs['base'].append(v.obj(k,mat(k)))
ov=Quads()   # the tinted grass edge over the dirt
for (x,y,z),b in ground.items():
    if b!='grass': continue
    for k in('+x','-x','+y','-y'):
        a,c_,_=SIDES[k]
        if ground.get((x+a,y+c_,z)) in(None,'water'): ov.quad([(x+X+a*.004,y+Y+c_*.004,z+Z) for X,Y,Z in CORN[k]],col=GT)
objs['base'].append(ov.obj('overlay',mat('grass_block_side_overlay')))
wa=Quads()
for (x,y,z),b in ground.items():
    if b!='water': continue
    wa.quad([(x+X,y+Y,z+.86) for X,Y,Z in CORN['+z']],uv=[(X,Y) for X,Y,Z in CORN['+z']],col=(.16,.42,.62))
    for k in('+x','-x','+y','-y'):
        a,c_,_=SIDES[k]
        if (x+a,y+c_,z) not in ground: wa.quad([(x+X,y+Y,z+Z*.86) for X,Y,Z in CORN[k]],col=(.16,.42,.62))
wm=blockmat('water','block/water_still',emit=.04,rough=.06,spec=.7); 
for l in list(wm.node_tree.links):
    if l.to_socket.name=='Alpha': wm.node_tree.links.remove(l)
wm.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value=.80
objs['base'].append(wa.obj('water',wm))
def cross(q,x,y,z,s=1,col=(1,1,1),b=0,ht=1):
    for (ax,ay),(bx,by) in(((.08,.08),(.92,.92)),((.92,.08),(.08,.92))): q.quad([(x+ax,y+ay,z),(x+bx,y+by,z),(x+bx,y+by,z+ht),(x+ax,y+ay,z+ht)],col=col,birth=b)
gr=Quads(); fl=Quads(); lp=Quads()
for (x,y,z),b in ground.items():
    if (x,y,0) in wood: continue
    if b=='grass':
        q=h('tuft',x,y)
        if q<.13: cross(gr,x+(h('ox',x,y)-.5)*.3,y+(h('oy',x,y)-.5)*.3,0,col=(.62,1.0,.36))
        elif q<.21: fl.quad([(x+X,y+Y,.03) for X,Y,Z in CORN['+z']],uv=[(X,Y) for X,Y,Z in CORN['+z']])
    elif h('lily',x,y)<.22: lp.quad([(x+X,y+Y,-.12) for X,Y,Z in CORN['+z']],uv=[(X,Y) for X,Y,Z in CORN['+z']],col=(.28,.62,.24))
for q,k in((gr,'short_grass'),(fl,'wildflowers'),(lp,'lily_pad')):
    if q.v: objs['base'].append(q.obj(k,mat(k)))
# leaves in two layers, so the wind can move them apart from the trunk
L=World(); L.g={p:('L' if v==1 else 'S') for p,v in leaf.items()}
parts={'back':(Quads(),Quads(),Quads()),'front':(Quads(),Quads(),Quads())}
for p in leaf:
    side='back' if depth(p[0]+.5,p[1]+.5)>(.6 if p[2]<13 else 3.2) else 'front'
    for k,(a,b_,d) in SIDES.items():
        if (p[0]+a,p[1]+b_,p[2]+d) in leaf and h('in',*p)>.0: continue
        parts[side][0].quad([(p[0]+x,p[1]+y,p[2]+z) for x,y,z in CORN[k]],col=tint(p,k),birth=bt(*p))
for x,y,z,tip in moss:
    side='back' if depth(x+.5,y+.5)>.6 else 'front'; t=tint((x,y,z),'')
    t=tuple(min(2.4,v*2.25) for v in t); cross(parts[side][2 if tip else 1],x,y,z,col=t,b=bt(x,y,z))
for s,(a,b,c_) in parts.items():
    for q,k in((a,'mangrove_leaves'),(b,'pale_hanging_moss'),(c_,'pale_hanging_moss_tip')):
        if q.v: objs[s].append(q.obj(s+k,mat(k)))
fit(ISO,1.03); s=bpy.context.scene; print('res',s.render.resolution_x,s.render.resolution_y,'leaves',len(leaf),'moss',len(moss))
if what!='full':
    lay=what.replace('map','')
    for k,l in objs.items():
        for o in l:
            if k!=lay: o.visible_camera=False
if what.startswith('map'):
    # when each leaf grows, as a grey picture
    for m in mats.values():
        n=m.node_tree; e=n.nodes.new('ShaderNodeEmission'); a=n.nodes.new('ShaderNodeAttribute'); a.attribute_name='Birth'; t=n.nodes[m['tex']]; tr=n.nodes.new('ShaderNodeBsdfTransparent'); mx=n.nodes.new('ShaderNodeMixShader')
        n.links.new(a.outputs['Fac'],e.inputs[0]); n.links.new(e.outputs[0],mx.inputs[2]); n.links.new(tr.outputs[0],mx.inputs[1]); mx.inputs[0].default_value=1
        n.links.new(mx.outputs[0],[x for x in n.nodes if x.type=='OUTPUT_MATERIAL'][0].inputs[0])
    s.view_settings.view_transform='Raw'; s.cycles.use_denoising=False; s.cycles.samples=16
render(out)
