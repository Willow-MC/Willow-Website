"""Real Minecraft geometry for Blender: every texel is its own quad in its own colour.
Units are texels, Z is up, a model faces -Y. Textures come from the client jar (ASSETS), never from this repo."""
import json,os,bpy,math,numpy as np
from mathutils import Matrix,Vector,Euler
from lib import *
ASSETS=os.environ.get('MC_ASSETS') or open('assets.txt').read().strip()
_c={}
def tex(name):
    if name not in _c:
        p=name if os.path.isabs(name) or name.startswith('tex/') else f'{ASSETS}/textures/{name}.png'
        im=bpy.data.images.load(os.path.abspath(p) if name.startswith('tex/') else p); im.colorspace_settings.name='Non-Color'
        w,h=im.size; a=np.array(im.pixels[:],np.float32).reshape(h,w,4)[::-1]*255; bpy.data.images.remove(im); _c[name]=a
    return _c[name]
def rgb(h): return [int(h.lstrip('#')[i:i+2],16) for i in(0,2,4)]
def flat(h,w=1,hh=1): return np.tile(np.array(rgb(h)+[255],np.float32),(hh,w,1))
def L1(v): v=v/255; return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.M=Matrix()
    def face(s,o,u,v,a):
        """o = lower left corner seen from outside, u = right, v = up, a = texels (top row first)"""
        o,u,v=Vector(o),Vector(u),Vector(v); H,W=a.shape[:2]
        for r in range(H):
            for c in range(W):
                t=a[r,c]
                if t[3]<20: continue
                b=len(s.v)
                for x,y in((c,H-1-r),(c+1,H-1-r),(c+1,H-r),(c,H-r)): s.v.append(tuple(s.M@(o+u*(x/W)+v*(y/H))))
                s.f.append((b,b+1,b+2,b+3)); s.c.append((L1(t[0]),L1(t[1]),L1(t[2]),1))
    def cube(s,lo,hi,f):
        """f: dict of texel arrays for front(-Y) back right(+X, seen from outside) left top bottom"""
        (x0,y0,z0),(x1,y1,z1)=lo,hi; X,Y,Z=x1-x0,y1-y0,z1-z0; g=lambda k:f.get(k,f.get('all'))
        for k,o,u,v in(('front',(x0,y0,z0),(X,0,0),(0,0,Z)),('back',(x1,y1,z0),(-X,0,0),(0,0,Z)),('right',(x1,y0,z0),(0,Y,0),(0,0,Z)),('left',(x0,y1,z0),(0,-Y,0),(0,0,Z)),('top',(x0,y0,z1),(X,0,0),(0,Y,0)),('bottom',(x0,y1,z0),(X,0,0),(0,-Y,0))):
            a=g(k)
            if a is not None: s.face(o,u,v,a)
    def skinbox(s,t,uv,size,lo,inflate=0.0,mirror=False):
        """a box of the entity models: uv is its corner in the texture, size (w,h,d) in texels, lo the corner in the world.
        front of the player is -Y, the player's right arm is on -X (left in the picture)"""
        u,v=uv; w,h,d=size; k=t.shape[1]/64; q=lambda x,y,a,b:t[int(y*k):int((y+b)*k),int(x*k):int((x+a)*k)]
        f=dict(left=q(u,v+d,d,h),front=q(u+d,v+d,w,h),right=q(u+d+w,v+d,d,h),back=q(u+2*d+w,v+d,w,h),top=q(u+d,v,w,d),bottom=q(u+d+w,v,w,d))
        if mirror: f={a:b[:,::-1] for a,b in f.items()}; f['left'],f['right']=f['right'],f['left']
        i=inflate; s.cube((lo[0]-i,lo[1]-i,lo[2]-i),(lo[0]+w+i,lo[1]+d+i,lo[2]+h+i),f)
    def obj(s,name,mat,coll=None,weld=False):
        me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],s.f); at=me.attributes.new('Col','FLOAT_COLOR','FACE')
        at.data.foreach_set('color',np.array(s.c,np.float32).ravel()); me.materials.append(mat); me.update()
        return link(bpy.data.objects.new(name,me),coll)
def texmat(name='mc',emit=.18,rough=.9,spec=.1):
    n=N(name); return n.fin(n.attr('Col').outputs[0],rough=rough,emit=emit,spec=spec)
def model(m,name,tint=None,over=None,cull=()):
    """draws a block model json. Minecraft x east,y up,z south -> here x, -z... south faces the camera"""
    t={};el=None;n=name
    while n:
        j=json.load(open(f'{ASSETS}/models/{n.split(":")[-1]}.json')); t={**j.get('textures',{}),**t}; el=el or j.get('elements'); n=j.get('parent')
        if n and n.startswith('builtin'): n=None
    t.update(over or {})
    def res(k):
        while k.startswith('#'): k=t[k[1:]]
        return k.split(':')[-1]
    for e in el:
        (x0,y0,z0),(x1,y1,z1)=e['from'],e['to']; P=lambda x,y,z:(x-8,8-z,y) if False else (x-8,-(z-8),y)
        keep=s_M=m.M.copy()
        if 'rotation' in e:
            r=e['rotation']; o=Vector(P(*r['origin'])); ax={'x':'X','y':'Z','z':'Y'}[r['axis']]; an=math.radians(r['angle'])*(-1 if r['axis']=='z' else 1)
            m.M=keep@Matrix.Translation(o)@Matrix.Rotation(an,4,ax)@Matrix.Translation(-o)
        for d,f in e['faces'].items():
            if d in cull: continue
            a=tex(res(f['texture'])); a=a[:a.shape[1]]; k=a.shape[1]/16
            du,dv={'up':(x1-x0,z1-z0),'down':(x1-x0,z1-z0),'north':(x1-x0,y1-y0),'south':(x1-x0,y1-y0),'east':(z1-z0,y1-y0),'west':(z1-z0,y1-y0)}[d]
            de={'up':(x0,z0,x1,z1),'down':(x0,16-z1,x1,16-z0),'north':(16-x1,16-y1,16-x0,16-y0),'south':(x0,16-y1,x1,16-y0),'west':(z0,16-y1,z1,16-y0),'east':(16-z1,16-y1,16-z0,16-y0)}[d]
            u0,v0,u1,v1=f.get('uv',de); W=max(1,round(abs(u1-u0)*k)); H=max(1,round(abs(v1-v0)*k))
            xs=np.clip((np.floor((u0+(np.arange(W)+.5)*(u1-u0)/W)*k)).astype(int),0,a.shape[1]-1); ys=np.clip((np.floor((v0+(np.arange(H)+.5)*(v1-v0)/H)*k)).astype(int),0,a.shape[0]-1)
            b=a[ys][:,xs]
            for _ in range((f.get('rotation',0)//90)%4): b=np.rot90(b,-1)
            if tint is not None and 'tintindex' in f: b=b*np.array(list(tint)+[1])
            X,Y,Z=x1-x0,y1-y0,z1-z0
            o,u,v={'south':(P(x0,y0,z1),(X,0,0),(0,0,Y)),'north':(P(x1,y0,z0),(-X,0,0),(0,0,Y)),'east':(P(x1,y0,z1),(0,Z,0),(0,0,Y)),'west':(P(x0,y0,z0),(0,-Z,0),(0,0,Y)),'up':(P(x0,y1,z1),(X,0,0),(0,Z,0)),'down':(P(x0,y0,z0),(X,0,0),(0,-Z,0))}[d]
            m.face(o,u,v,b)
        m.M=keep
def bed(m,col):
    """whole bed: head at +Y, foot at -Y"""
    M=m.M.copy(); m.M=M@Matrix.Translation((0,8,0)); model(m,f'block/{col}_bed_head'); m.M=M@Matrix.Translation((0,-8,0)); model(m,f'block/{col}_bed_foot'); m.M=M
def sprite3d(name,a,mats,depth=1.0,bev=.12,coll=None,px=1.0):
    """an item sprite as in the hand, one texel thick, with a small carved edge like the letters of the logo"""
    H,W=a.shape[:2]; occ={(x,H-1-y) for y in range(H) for x in range(W) if a[y,x,3]>20}
    col=lambda c,r:tuple(L1(v) for v in a[H-1-r,c,:3])+(1,)
    e=bev; prof=[(e,0),(0,e)] if e else [(0,0),(0,.001)]
    ob=grid_mesh(name,occ,px,px,depth*px,[(i*px,d*px) for i,d in prof]+[(0,(depth-e)*px),][:0],sub=1,color=col,mats=mats,coll=coll,origin=(-W/2*px,-H/2*px)); return ob
def shulker(m,t,open_=0.0,turn=0):
    """shulker box, 16 wide; open_ lifts the lid (0..1) like in the game"""
    # base: uv 0,28 size 16x8x16 ; lid: uv 0,0 size 16x12x16
    a=tex(t); m.skinbox(a,(0,28),(16,8,16),(-8,-8,0))
    M=m.M.copy(); m.M=M@Matrix.Translation((0,0,4+open_*8+.02))@Matrix.Rotation(math.radians(turn*open_),4,'Z'); m.skinbox(a,(0,0),(16,12,16),(-8,-8,0),.01); m.M=M
# ---- players
class Rig:
    """joints in degrees: arm=(forward,out) leg=(forward,out); positive forward lifts it to the front (-Y)"""
    def __init__(s,skin,base=None,slim=False): s.t=tex(skin); s.M=base or Matrix(); s.m=Mesh(); s.slim=slim
    def parts(s,ra=(0,0,0),la=(0,0,0),rl=(0,0,0),ll=(0,0,0),head=(0,0,0),body=0,legs_at=0):
        R=lambda f,o,t=0:Matrix.Rotation(math.radians(o),4,'Y')@Matrix.Rotation(math.radians(t),4,'Z')@Matrix.Rotation(math.radians(-f),4,'X')
        T=Matrix.Translation; B=s.M@T((0,0,12))@Matrix.Rotation(math.radians(body),4,'X')@T((0,0,-12)); s.B=B
        s.J=dict(head=B@T((0,0,24))@Matrix.Rotation(math.radians(head[1]),4,'Z')@Matrix.Rotation(math.radians(head[0]),4,'X')@Matrix.Rotation(math.radians(head[2]),4,'Y'),body=B,
            ra=B@T((-5,0,22))@R(ra[0],ra[1],ra[2]),la=B@T((5,0,22))@R(la[0],-la[1],la[2]),rl=s.M@T((-1.9,0,12))@R(rl[0],rl[1],rl[2]),ll=s.M@T((1.9,0,12))@R(ll[0],-ll[1],ll[2])); return s
    def bx(s,j,t,uv,size,lo,i=0.0,mirror=False): s.m.M=s.J[j]; s.m.skinbox(t,uv,size,lo,i,mirror)
    def skin(s,hat=True,layer=True):
        t=s.t; w=3 if s.slim else 4; b=s.bx
        b('head',t,(0,0),(8,8,8),(-4,-4,0)); b('body',t,(16,16),(8,12,4),(-4,-2,12))
        b('ra',t,(40,16),(w,12,4),(-3 if w==4 else -2,-2,-10)); b('la',t,(32,48),(w,12,4),(-1,-2,-10))
        b('rl',t,(0,16),(4,12,4),(-2,-2,-12)); b('ll',t,(16,48),(4,12,4),(-2,-2,-12),.004)
        if hat: b('head',t,(32,0),(8,8,8),(-4,-4,0),.5)
        if layer:
            b('body',t,(16,32),(8,12,4),(-4,-2,12),.25); b('ra',t,(40,32),(w,12,4),(-3 if w==4 else -2,-2,-10),.25); b('la',t,(48,48),(w,12,4),(-1,-2,-10),.25)
            b('rl',t,(0,32),(4,12,4),(-2,-2,-12),.25); b('ll',t,(0,48),(4,12,4),(-2,-2,-12),.254)
        return s
    def armor(s,mat,helmet=True,chest=True,legs=True,boots=True,extra=0.0,only=None):
        o=tex(f'entity/equipment/humanoid/{mat}') if isinstance(mat,str) else mat[0]; l=tex(f'entity/equipment/humanoid_leggings/{mat}') if isinstance(mat,str) else mat[1]; b=s.bx; e=extra
        if helmet: b('head',o,(0,0),(8,8,8),(-4,-4,0),1.0+e)
        if chest: b('body',o,(16,16),(8,12,4),(-4,-2,12),1.01+e); b('ra',o,(40,16),(4,12,4),(-3,-2,-10),1.0+e); b('la',o,(40,16),(4,12,4),(-1,-2,-10),1.0+e,True)
        if legs: b('body',l,(16,16),(8,12,4),(-4,-2,12),.51+e); b('rl',l,(0,16),(4,12,4),(-2,-2,-12),.5+e); b('ll',l,(0,16),(4,12,4),(-2,-2,-12),.504+e,True)
        if boots: b('rl',o,(0,16),(4,12,4),(-2,-2,-12),1.0+e); b('ll',o,(0,16),(4,12,4),(-2,-2,-12),1.004+e,True)
        return s
    def hand(s,side='ra'):
        """where a held item sits: the end of the arm"""
        return s.J[side]@Matrix.Translation((-1 if side=='ra' else 1,0,-10))
def trimmed(kind,pal):
    """armour trim recoloured with its palette, as the game does"""
    key=tex('trims/color_palettes/trim_palette')[0]; p=tex(f'trims/color_palettes/{pal}')[0]; out=[]
    for d in('humanoid','humanoid_leggings'):
        a=tex(f'trims/entity/{d}/{kind}').copy(); r=a.copy()
        for i in range(len(key)): r[np.abs(a[...,0]-key[i,0])<1.5,:3]=p[i,:3]
        out.append(r)
    return out
def studio(w,h,spp,amb=.75,key=2.6,fill=0.0,ang=.05,kd=(.55,.75,-1.0)):
    reset(w,h,spp); world('#ffffff',amb); sun(kd,key,'#fffaf2',ang)
def fit(direction,pad=1.04,aspect=1.0):
    """orthographic camera that looks along direction and holds everything there is"""
    q=Vector(direction).to_track_quat('-Z','Y'); R=q.to_matrix(); r,u=R.col[0],R.col[1]; bpy.context.view_layer.update()
    xs=[];ys=[]
    for o in bpy.data.objects:
        if o.type!='MESH' or o.hide_render: continue
        n=len(o.data.vertices); a=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',a); a=a.reshape(n,3); M=np.array(o.matrix_world); a=a@M[:3,:3].T+M[:3,3]
        xs+=[(a@np.array(r)).min(),(a@np.array(r)).max()]; ys+=[(a@np.array(u)).min(),(a@np.array(u)).max()]
    cx,cy=(min(xs)+max(xs))/2,(min(ys)+max(ys))/2; w,h=(max(xs)-min(xs))*pad,(max(ys)-min(ys))*pad
    s=bpy.context.scene; W=s.render.resolution_x; s.render.resolution_y=int(round(W*h/w)); 
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=max(w,h); c.clip_end=5000
    if h>w: s.render.resolution_y=W; s.render.resolution_x=int(round(W*w/h))
    o=bpy.data.objects.new('c',c); o.location=r*cx+u*cy-Vector(direction).normalized()*600; o.rotation_euler=q.to_euler(); link(o); s.camera=o
def chest(m,open_=70,kind='normal',double=False):
    """chest with its front to -Y; the lid turns around its back edge. double: two halves as the game draws them"""
    def flipbox(a,uv,size,lo):
        u,v=uv; w,h,d=size; q=lambda x,y,A,B:a[y:y+B,x:x+A][::-1]
        f=dict(left=q(u,v+d,d,h),front=q(u+d,v+d,w,h)[:, ::1],right=q(u+d+w,v+d,d,h),back=q(u+2*d+w,v+d,w,h),bottom=q(u+d,v,w,d),top=q(u+d+w,v,w,d))
        # the front of the texture is the one with the lock: the last of the four sides
        f['front'],f['back']=f['back'],f['front']; f['left'],f['right']=f['right'],f['left']
        m.cube(lo,(lo[0]+w,lo[1]+d,lo[2]+h),f)
    M=m.M.copy(); half=[(kind,-7,14)] if not double else [(kind+'_left',-15,15),(kind+'_right',0,15)]
    for t,x,w in half:
        a=tex('entity/chest/'+t); m.M=M; flipbox(a,(0,19),(w,10,14),(x,-7,0))
        f=tex('block/oak_planks')
        m.cube((x+1 if x!=0 else 0,-6,9.0),(x+w-1 if x+w!=0 else 0,6,9.02),dict(top=np.tile(np.array([40,26,14,255],np.float32),(1,1,1))))
        m.M=M@Matrix.Translation((0,7,9))@Matrix.Rotation(math.radians(-open_),4,'X')@Matrix.Translation((0,-7,0)); flipbox(a,(0,0),(w,5,14),(x,-7,0))
        if not double: flipbox(a,(0,0),(2,4,1),(-1,-8,-2))
        else: flipbox(a,(0,0),(1,4,1),(-1 if x<0 else 0,-8,-2))
    m.M=M
