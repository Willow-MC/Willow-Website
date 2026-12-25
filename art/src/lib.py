import bpy,bmesh,math,random
from mathutils import Vector,Matrix,Euler
def lin(h,a=1.0):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4) for x in c)+(a,)
def reset(w=1000,h=640,spp=48):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type='OPTIX'; p.get_devices()
    for d in p.devices: d.use=(d.type=='OPTIX')
    c=s.cycles; c.device='GPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=0.01
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    try: c.denoising_use_gpu=True
    except Exception: pass
    c.max_bounces=6; c.filter_width=1.2; c.sample_clamp_indirect=4
    s.render.film_transparent=True; s.view_settings.view_transform='Standard'
    s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.image_settings.color_depth='8'
    s.render.use_persistent_data=False
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True
    return s
def world(col,st):
    b=bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value=lin(col); b.inputs[1].default_value=st
def link(o,coll=None):
    if coll:
        c=bpy.data.collections.get(coll)
        if not c: c=bpy.data.collections.new(coll); bpy.context.scene.collection.children.link(c)
        c.objects.link(o)
    else: bpy.context.scene.collection.objects.link(o)
    return o
def area(loc,target,size,power,col='#ffffff',coll=None):
    l=bpy.data.lights.new('a','AREA'); l.size=size; l.energy=power; l.color=lin(col)[:3]
    o=bpy.data.objects.new('a',l); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return link(o,coll)
def sun(direction,power,col='#ffffff',angle=0.1,coll=None):
    l=bpy.data.lights.new('s','SUN'); l.energy=power; l.angle=angle; l.color=lin(col)[:3]
    o=bpy.data.objects.new('s',l); o.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler(); return link(o,coll)
def flatcam(cx,cz,width,D,vx,vz):
    """Camera looking +Y; plane y=0 shows [cx,cz] centred `width` wide undistorted; vanishing point at (vx,vz)."""
    c=bpy.data.cameras.new('c'); c.sensor_width=36; c.lens=36*D/width; c.clip_end=2000
    c.shift_x=(cx-vx)/width; c.shift_y=(cz-vz)/width
    o=bpy.data.objects.new('c',c); o.location=(vx,-D,vz); o.rotation_euler=(math.pi/2,0,0); link(o)
    bpy.context.scene.camera=o; return o
def lookcam(loc,target,lens=50,roll=0,sx=0,sy=0,ortho=None):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.shift_x=sx; c.shift_y=sy; c.clip_end=5000
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    o=bpy.data.objects.new('c',c); o.location=loc
    q=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y'); o.rotation_euler=(q.to_matrix().to_4x4()@Matrix.Rotation(roll,4,'Z')).to_euler(); link(o)
    bpy.context.scene.camera=o; return o
def render(path):
    import os
    bpy.context.scene.render.filepath=os.path.abspath(path); 
    bpy.ops.render.render(write_still=True)
# ---------- node helper
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.n=s.t.nodes; s.l=s.t.links
        s.b=s.n['Principled BSDF']
    def set(s,sock,v):
        if isinstance(v,bpy.types.NodeSocket): s.l.new(v,sock)
        else: sock.default_value=v
    def math(s,op,a,b=0.0,c=None,clamp=False):
        n=s.n.new('ShaderNodeMath'); n.operation=op; n.use_clamp=clamp; s.set(n.inputs[0],a); s.set(n.inputs[1],b)
        if c is not None: s.set(n.inputs[2],c)
        return n.outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        n=s.n.new('ShaderNodeMix'); n.data_type='RGBA'; n.blend_type=mode; s.set(n.inputs[0],f); s.set(n.inputs[6],a); s.set(n.inputs[7],b); return n.outputs[2]
    def ramp(s,f,stops,interp='LINEAR'):
        n=s.n.new('ShaderNodeValToRGB'); r=n.color_ramp; r.interpolation=interp
        while len(r.elements)>1: r.elements.remove(r.elements[-1])
        r.elements[0].position=stops[0][0]; r.elements[0].color=lin(stops[0][1])
        for p,c in stops[1:]: e=r.elements.new(p); e.color=lin(c)
        s.set(n.inputs[0],f); return n.outputs[0]
    def sep(s,v):
        n=s.n.new('ShaderNodeSeparateXYZ'); s.set(n.inputs[0],v); return n.outputs
    def comb(s,x,y,z=0.0):
        n=s.n.new('ShaderNodeCombineXYZ'); [s.set(n.inputs[i],v) for i,v in enumerate((x,y,z))]; return n.outputs[0]
    def attr(s,name):
        n=s.n.new('ShaderNodeAttribute'); n.attribute_name=name; return n
    def white(s,v):
        n=s.n.new('ShaderNodeTexWhiteNoise'); n.noise_dimensions='3D'; s.set(n.inputs[0],v); return n.outputs[0]
    def noise(s,v,scale=1.0,detail=0.0):
        n=s.n.new('ShaderNodeTexNoise'); s.set(n.inputs['Vector'],v); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; return n.outputs[0]
    def fin(s,col,rough=.5,emit=0.0,coat=0.0,metal=0.0,spec=.5,sss=0.0):
        s.set(s.b.inputs['Base Color'],col); s.b.inputs['Roughness'].default_value=rough; s.b.inputs['Metallic'].default_value=metal
        s.b.inputs['Specular IOR Level'].default_value=spec; s.b.inputs['Coat Weight'].default_value=coat; s.b.inputs['Coat Roughness'].default_value=.12
        if emit: s.set(s.b.inputs['Emission Color'],col); s.b.inputs['Emission Strength'].default_value=emit
        return s.m
def plain(name,col,**k):
    n=N(name); return n.fin(lin(col),**k)
def vcol(name,**k):
    n=N(name); return n.fin(n.attr('Col').outputs[0],**k)
def pixmat(name,cols,px=1.0,scale=.35,seed=0.0,contrast=1.0,grad=None,**k):
    """Quantised pixel patches in object space. cols = dark..light list."""
    n=N(name); t=n.n.new('ShaderNodeTexCoord').outputs['Object']; x,y,z=n.sep(t)
    q=lambda v:n.math('FLOOR',n.math('DIVIDE',n.math('ADD',v,.0131+px*64),px))
    v=n.comb(q(x),q(y),n.math('ADD',q(z),seed))
    f=n.math('ADD',n.math('MULTIPLY',n.noise(v,scale),.72),n.math('MULTIPLY',n.white(v),.28))
    f=n.math('ADD',n.math('MULTIPLY',n.math('SUBTRACT',f,.5),contrast*2.2),.5,clamp=True)
    m=len(cols); c=n.ramp(f,[(i/m,cols[i]) for i in range(m)],'CONSTANT')
    return n.fin(c,**k)
# ---------- pixel-grid extrusion with exact mitred bevel profile
def grid_mesh(name,occ,cw,ch,depth,profile,sub=1,warp=None,color=None,back=None,mats=(),coll=None,origin=(0,0),subcolor=None):
    """occ:set of (col,row) rows upward. profile:[(inset,depth)...]. Returns object: X right, Z up, front faces -Y.
    material slots: 0 front, 1 bevel, 2 side"""
    S=sub; occ2=occ
    if S>1:
        occ2=set()
        for (c,r) in occ:
            for i in range(S):
                for j in range(S): occ2.add((c*S+i,r*S+j))
    w=cw/S; h=ch/S; W=warp or (lambda x,z:(x,z))
    bm=bmesh.new(); uvl=bm.loops.layers.uv.new('T'); cl=bm.loops.layers.float_color.new('Col')
    def disp(vx,vy):
        q=[(vx+a,vy+b) in occ2 for a,b in((-1,-1),(0,-1),(-1,0),(0,0))]; n=sum(q); sg=((-1,-1),(1,-1),(-1,1),(1,1))
        if n==4: return 0,0
        if n==1: return sg[q.index(True)]
        if n==3: a=sg[q.index(False)]; return -a[0],-a[1]
        dx=sum(sg[i][0] for i in range(4) if q[i])/2; dy=sum(sg[i][1] for i in range(4) if q[i])/2
        return dx,dy
    cache={}
    def V(vx,vy,li):
        k=(vx,vy,li)
        if k not in cache:
            ins,d=levels[li]; dx,dy=disp(vx,vy); x=origin[0]+vx*w+dx*ins; z=origin[1]+vy*h+dy*ins
            X,Z=W(x,z); cache[k]=(bm.verts.new((X,d,Z)),(x,z))
        return cache[k]
    levels=list(profile)+[(profile[-1][0],depth)]; L=len(levels)
    def face(ks,mat,cell):
        vs=[V(*k) for k in ks]
        f=bm.faces.new([v[0] for v in vs]); f.material_index=mat
        col=(subcolor(cell[0],cell[1],occ2) if subcolor else color(cell[0]//S,cell[1]//S) if color else (1,1,1,1))
        for lp,v in zip(f.loops,vs): lp[uvl].uv=v[1]; lp[cl]=col
    for (c,r) in occ2:
        face([(c,r,0),(c+1,r,0),(c+1,r+1,0),(c,r+1,0)],0,(c,r))
        face([(c,r,L-1),(c,r+1,L-1),(c+1,r+1,L-1),(c+1,r,L-1)],2,(c,r))
        for (nc,nr,a,b) in((c,r-1,(c,r),(c+1,r)),(c,r+1,(c+1,r+1),(c,r+1)),(c-1,r,(c,r+1),(c,r)),(c+1,r,(c+1,r),(c+1,r+1))):
            if (nc,nr) in occ2: continue
            for li in range(L-1): face([(*a,li+1),(*b,li+1),(*b,li),(*a,li)],2 if li==L-2 else 1,(c,r))
    bm.normal_update(); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return link(bpy.data.objects.new(name,me),coll)
def rbox(name,lo,hi,mat,bev=.3,seg=3,coll=None,smooth=True):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector([lo[i]+(v.co[i]+.5)*(hi[i]-lo[i]) for i in range(3)])
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bev,segments=seg,profile=.5,affect='EDGES')
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(mat)
    if smooth and bev:
        for p in me.polygons: p.use_smooth=True
        o=link(bpy.data.objects.new(name,me),coll); m=o.modifiers.new('wn','WEIGHTED_NORMAL'); m.keep_sharp=False; m.weight=100; return o
    return link(bpy.data.objects.new(name,me),coll)
