from vox import *; from mc import *; import sys
# a small willow on its way to another place, in a minecart. what: full | track | cart (cart has its shadow, so it can roll over the track)
what=sys.argv[1]; W=int(sys.argv[2]); spp=int(sys.argv[3]); out=sys.argv[4]; ISO=(-.36,1,-.40); K=1/16; GT=(.62,.98,.34)
def h(*a): return random.Random(str(a)).random()
reset(W,W,spp); world('#e6f2ff',.80); sun((.62,.75,-.95),4.0,'#ffedc4',.05); sun((-1,.35,-.25),.6,'#b9f0d8',.4)
s=bpy.context.scene; s.cycles.transparent_max_bounces=32; s.cycles.adaptive_threshold=.006
mats={}; mat=lambda k:mats.setdefault(k,blockmat(k,'block/'+k,emit=.10 if 'leaves' in k or 'moss' in k else .05,spec=.05))
track=[]; cart=[]
# ---- the ground with the rails, floating like the island on the first screen
X0,X1=-4,4; g={}
for x in range(X0,X1):
    for y in range(-1,2):
        e=min(x-X0,X1-1-x)
        if y and e<1: continue
        g[x,y,-1]='grass'
        n=int(e>=1 if y==0 else y>0 and e>=2)
        for i in range(n): g[x,y,-2-i]='dirt'
w=World(); w.g=g
w.faces(lambda b,k,p:{'+z':'grass_block_top','-z':'dirt'}.get(k,'grass_block_side') if b=='grass' else b,lambda a,b:True,lambda b,k,p:tuple(v*(.94+.12*h('g',*p)) for v in GT) if b=='grass' and k=='+z' else (1,1,1))
ov=Quads(); gr=Quads(); fl=Quads(); ra=Quads()
for (x,y,z),b in g.items():
    if b!='grass': continue
    for k in('+x','-x','+y','-y'):
        a,c,_=SIDES[k]
        if (x+a,y+c,z) not in g: ov.quad([(x+X+a*.004,y+Y+c*.004,z+Z) for X,Y,Z in CORN[k]],col=GT)
    if y==0: ra.quad([(x+X,y+Y,.05) for X,Y,_ in CORN['+z']],uv=[(Y,X) for X,Y,_ in CORN['+z']]); continue
    q=h('t2',x,y)
    if q<.45 and y>0: # none in front of the rails, the cart lies over the picture of the track
        for (ax,ay),(bx,by) in(((.08,.08),(.92,.92)),((.92,.08),(.08,.92))): gr.quad([(x+ax,y+ay,0),(x+bx,y+by,0),(x+bx,y+by,1),(x+ax,y+ay,1)],col=(.62,1.0,.36))
    elif q>.62: fl.quad([(x+X,y+Y,.03) for X,Y,_ in CORN['+z']],uv=[(X,Y) for X,Y,_ in CORN['+z']])
for k,v in w.q.items(): track.append(v.obj(k,mat(k)))
for q,k in((ov,'grass_block_side_overlay'),(gr,'short_grass'),(fl,'wildflowers'),(ra,'rail')):
    if q.v: track.append(q.obj(k,mat(k)))
# ---- the minecart of the game, with earth in it
t=tex('entity/minecart/minecart'); m=Mesh(); B=Matrix.Translation((.5,.5,0))@Matrix.Scale(K,4); R=lambda d,a='Z':Matrix.Rotation(math.radians(d),4,a)
m.M=B@R(-90,'X'); m.skinbox(t,(0,10),(20,16,2),(-10,-3,-8))
for d,y in((0,-8),(180,-8),(90,-10),(-90,-10)): m.M=B@R(d); m.skinbox(t,(0,0),(16,8,2),(-8,y,3))
m.M=B; top=tex('block/grass_block_top')[2:14,:]*np.array([*GT,1],np.float32); m.cube((-8,-6,3),(8,6,10),dict(top=top))
cart.append(m.obj('cart',texmat('b',emit=.08)))
# ---- the willow, small
S=.27; L={}; T=World()
for z in range(0,8): T.g[(0 if z<3 or z>5 else -1),0,z]='l'
for p in((-1,0,0),(0,-1,0),(1,0,4),(2,0,5),(-2,0,6),(-3,0,7),(0,1,5),(0,2,6)): T.g[p]='l'
cl=[(0,.3,8.6,3.9,2.4),(2.3,-.4,7.6,2.7,1.9),(-2.6,.2,7.9,2.8,1.9),(.2,-2.2,7.8,2.6,1.8),(.4,2.4,7.9,2.6,1.8)]
for x in range(-7,8):
    for y in range(-6,7):
        for z in range(5,13):
            if (x,y,z) not in T.g and h('hole',x,y,z)>.10 and any(((x-a)/r)**2+((y-b)/r)**2+((z-c)/(v if z>=c else v*.6))**2<=1 for a,b,c,r,v in cl): L[x,y,z]=1
low={}
for x,y,z in L: low[x,y]=min(low.get((x,y),99),z)
moss=[]
for (x,y),z in low.items():
    d=math.hypot(x,y)
    if d<2.4 or h('gap',x,y)<.22 or (y<0 and abs(x)<2 and h('o',x,y)<.7): continue
    n=1+int(d*.62+h('len',x,y)*2.8)
    for i in range(1,n+1):
        if i<=1 and d>3: L[x,y,z-i]=2
        else: moss.append((x,y,z-i,i==n))
def tint(p): d=min(1,math.hypot(p[0],p[1])/5); u=min(1,.18+.42*d+.22*h('t',*p)+(.14 if p[2]>8 else 0)); a,b=(.20,.52,.12),(.80,1.12,.30); return tuple(a[i]+(b[i]-a[i])*u for i in range(3))
T.faces(lambda b,k,p:'dark_oak_log',lambda a,b:True,lambda b,k,p:(2.0,1.75,1.55))
lq=Quads(); mo=Quads(); mt=Quads()
for p in L:
    for k,(a,b,d) in SIDES.items():
        if (p[0]+a,p[1]+b,p[2]+d) not in L: lq.quad([(p[0]+x,p[1]+y,p[2]+z) for x,y,z in CORN[k]],col=tint(p))
for x,y,z,tip in moss:
    c=tuple(min(2.4,v*2.25) for v in tint((x,y,z)))
    for (ax,ay),(bx,by) in(((.08,.08),(.92,.92)),((.92,.08),(.08,.92))): (mt if tip else mo).quad([(x+ax,y+ay,z),(x+bx,y+by,z),(x+bx,y+by,z+1),(x+ax,y+ay,z+1)],col=c)
at=Matrix.Translation((.5-S/2,.5-S/2,10*K))@Matrix.Scale(S,4)
for q,k in[(v,k) for k,v in T.q.items()]+[(lq,'mangrove_leaves'),(mo,'pale_hanging_moss'),(mt,'pale_hanging_moss_tip')]:
    if q.v: o=q.obj('w'+k,mat(k)); o.matrix_world=at; cart.append(o)
fit(ISO,1.02); bpy.context.view_layer.update(); W_,H_=s.render.resolution_x,s.render.resolution_y; c=s.camera; r=c.matrix_world.to_3x3(); px=W_/c.data.ortho_scale if W_>=H_ else H_/c.data.ortho_scale
print('res',W_,H_,'one block along the rails, in parts of the picture:',r.col[0][0]*px/W_,-r.col[1][0]*px/H_)
if what=='track':
    for o in cart: o.hide_render=True
if what=='cart':
    for o in track: o.is_shadow_catcher=True
render(out)
