from vox import *; from mc import *; import sys
# a hidden base, cut open. full: what a freecam user sees on most servers. hidden: with Willow, the dark part underground was never sent
# map: when each block goes away (red), and which pixels belong to a block that does (green)
mode=sys.argv[1]; W=int(sys.argv[2]); spp=int(sys.argv[3]); out=sys.argv[4]; ISO=(-.27,1,-.36)
def h(*a): return random.Random(str(a)).random()
X0,X1,Y0,Y1,ZB=-11,11,-3,5,-10
g={}; GT=(.62,.98,.34); CRUST=-3
for x in range(X0,X1):
    for y in range(Y0,Y1):
        if (x in(X0,X1-1)) and (y in(Y0,Y1-1)): continue
        for z in range(ZB,0):
            n='grass' if z==-1 else 'dirt' if z==-2 or (z==-3 and h('d',x,y)>.5) else 'stone'
            if z<-7 or (z==-7 and h('ds',x,y)>.5): n='deepslate'
            if n=='stone' and h('c',x//2,y//2,z//2)<.07: n='coal_ore'
            if n=='deepslate' and h('i',x//2,y//2,z//2)<.09: n='deepslate_diamond_ore' if h('w',x//2,z//2)<.55 else 'deepslate_gold_ore'
            g[x,y,z]=n
room=[(x,y,z) for x in range(-7,6) for y in range(Y0,3) for z in range(-8,-4)]
for p in room: g.pop(p,None)
for x in range(-7,6):
    for y in range(Y0,3): g[x,y,-9]='spruce_planks'
    for z in range(-8,-4): g[x,3,z]='stone_bricks' if h('sb',x,z)>.14 else 'cracked_stone_bricks'
for y in range(Y0,3):
    for z in range(-8,-4): g[-8,y,z]='stone_bricks'; g[6,y,z]='stone_bricks'
for z in range(-8,-4): g[-8,Y0,z]='spruce_log'; g[6,Y0,z]='stone' if z>-7 else 'deepslate'
reset(W,int(W*.62),spp); world('#e6f2ff',.80); sun((.62,.75,-.95),4.0,'#ffedc4',.05); sun((-1,.35,-.25),.6,'#b9f0d8',.4)
s=bpy.context.scene; s.cycles.transparent_max_bounces=32; s.cycles.adaptive_threshold=.006; s.cycles.max_bounces=8
mats={}; mat=lambda k:mats.setdefault(k,blockmat(k,'block/'+k,emit=.05,spec=.05))
SIDE={'grass':'grass_block_side','spruce_log':'spruce_log'}; TOP={'grass':'grass_block_top','deepslate':'deepslate_top','spruce_log':'spruce_log_top'}; BOT={'grass':'dirt'}
crust=[];deep=[]
for lay,lst in((lambda z:z>=CRUST,crust),(lambda z:z<CRUST,deep)):
    w=World(); w.g=g
    for p,b in g.items():
        if not lay(p[2]): continue
        for k,(a,c,d) in SIDES.items():
            q=(p[0]+a,p[1]+c,p[2]+d)
            if q in g and not (mode=='hidden' and q[2]<CRUST): continue
            key=(TOP if k=='+z' else BOT if k=='-z' else SIDE).get(b,SIDE.get(b,b))
            w.part(key).quad([(p[0]+x,p[1]+y,p[2]+z) for x,y,z in CORN[k]],col=GT if key=='grass_block_top' else (1.15,1.15,1.2) if 'deepslate' in key else (1,1,1))
            if key=='grass_block_side': w.part('grass_block_side_overlay').quad([(p[0]+x+a*.004,p[1]+y+c*.004,p[2]+z) for x,y,z in CORN[k]],col=GT)
    for k,v in w.q.items(): lst.append(v.obj(k,mat(k)))
def cross(q,x,y,z,col=(1,1,1)):
    for (ax,ay),(bx,by) in(((.08,.08),(.92,.92)),((.92,.08),(.08,.92))): q.quad([(x+ax,y+ay,z),(x+bx,y+by,z),(x+bx,y+by,z+1),(x+ax,y+ay,z+1)],col=col)
gr=Quads(); fl=Quads()
for x in range(X0,X1):
    for y in range(Y0,Y1):
        if (x,y,-1) not in g or math.hypot(x-7,y-1.5)<1.5: continue
        q=h('t',x,y)
        if q<.16: cross(gr,x,y,0,(.62,1.0,.36))
        elif q<.23: fl.quad([(x+a,y+b,.03) for a,b,_ in CORN['+z']],uv=[(a,b) for a,b,_ in CORN['+z']])
crust+=[gr.obj('gr',mat('short_grass')),fl.obj('fl',mat('wildflowers'))]
# a small tree, so the top is a place and not a slab
t=World(); L=World()
for z in range(0,4): t.part('dark_oak_log'); t.g[7,1,z]='l'
for x in range(4,11):
    for y in range(-2,5):
        for z in range(3,7):
            d=math.hypot(x-7,y-1); r={3:2.3,4:2.7,5:2.1,6:1.1}[z]
            if d<=r and h('lf',x,y,z)>.07: L.g[x,y,z]='f'
t.faces(lambda b,k,p:'dark_oak_log',lambda a,b:True,lambda b,k,p:(2,1.75,1.55))
L.faces(lambda b,k,p:'mangrove_leaves',lambda a,b:True,lambda b,k,p:tuple(v*(.62+.10*(p[2]-2)+.18*h('lt',*p)) for v in(.72,1.05,.30)))
mats['mangrove_leaves']=blockmat('mangrove_leaves','block/mangrove_leaves',emit=.10,spec=.05)
for q in(t,L):
    for k,v in q.q.items():
        if v.v: crust.append(v.obj(k,mat(k)))
# ---- what the base is worth
B=texmat('b',emit=.10); m=Mesh(); K=1/16
def at(x,y,z,yaw=0): m.M=Matrix.Translation((x+.5,y+.5,z))@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(K,4)
def two(x,y,z): m.M=Matrix.Translation((x+1,y+.5,z))@Matrix.Scale(K,4); chest(m,0,double=True)
for x in(-7,-5):
    for z in(-8,-7,-6): two(x,2,z)
two(-3,2,-8); at(-3,2,-7); model(m,'block/barrel',over=None); at(-2,2,-7); model(m,'block/barrel')
at(-1,2,-8); model(m,'block/furnace_on') ; at(-1,2,-7); model(m,'block/blast_furnace_on'); at(0,2,-8); model(m,'block/crafting_table')
for x,z in((2,-8),(3,-8),(4,-8),(2,-7),(3,-7),(4,-7)): at(x,2,z); model(m,'block/spawner')
m.M=Matrix.Translation((-4.6,-.8,-8))@Matrix.Rotation(math.radians(90),4,'Z')@Matrix.Scale(K,4); bed(m,'red')
at(-2,0,-8); model(m,'block/enchanting_table'); at(0,-1,-8,12); chest(m,62)
at(2,-2,-8); model(m,'block/gold_block'); at(3,-2,-8); model(m,'block/diamond_block'); at(4,-2,-8); model(m,'block/emerald_block')
deep.append(m.obj('stuff',B))
lm=Mesh(); m2=m; 
for x in(-3.4,1.0,5):
    lm.M=Matrix.Translation((x+.5,1.2,-8))@Matrix.Scale(K,4); model(lm,'block/lantern')
lamp=lm.obj('lamps',texmat('lamp',emit=1.6)); lamp.location=(0,0,0); deep.append(lamp)
for x in(-3.4,1.0,5):
    l=bpy.data.lights.new('p','POINT'); l.energy=190; l.shadow_soft_size=.35; l.color=lin('#ffc888')[:3]; o=bpy.data.objects.new('p',l); o.location=(x+.5,-.4,-5.7); link(o); deep.append(o)
fit(ISO,1.02); print('res',s.render.resolution_x,s.render.resolution_y)
if mode=='hidden':
    for o in deep: o.hide_render=True
if mode=='map': # one flat colour for each block: from the bottom to the top, a little mixed up
    def flat(name,deep_):
        n=N(name); ge=n.n.new('ShaderNodeNewGeometry'); P=n.sep(ge.outputs['Position']); D=n.sep(ge.outputs['Normal']); e=n.n.new('ShaderNodeEmission')
        c=[n.math('FLOOR',n.math('SUBTRACT',P[i],n.math('MULTIPLY',D[i],.03))) for i in range(3)]
        w=n.n.new('ShaderNodeTexWhiteNoise'); n.l.new(n.comb(*c),w.inputs['Vector'])
        t=n.math('ADD',n.math('MULTIPLY',n.math('DIVIDE',n.math('SUBTRACT',c[2],ZB),-ZB+CRUST-1),.62),n.math('MULTIPLY',w.outputs['Value'],.38),clamp=True)
        n.l.new(n.comb(t if deep_ else 0,1 if deep_ else 0,0),e.inputs[0]); n.l.new(e.outputs[0],n.n['Material Output'].inputs['Surface']); return n.m
    A,C=flat('deep',True),flat('crust',False)
    for lst,k in((deep,A),(crust,C)):
        for o in lst:
            if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(k)
    for o in bpy.data.objects:
        if o.type=='LIGHT': o.hide_render=True
    s.view_settings.view_transform='Raw'; s.cycles.samples=1; s.cycles.use_denoising=False; s.cycles.use_adaptive_sampling=False; s.cycles.pixel_filter_type='BOX'; s.cycles.filter_width=.01
render(out)
