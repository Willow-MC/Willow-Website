"""Voxel scenes with the game's own block textures. One quad per visible block face, so big scenes stay quick.
Units are blocks, Z is up, the camera looks towards +Y."""
import bpy,math,random,numpy as np
from mathutils import Vector
from lib import *
from mc import ASSETS
SIDES={'+x':(1,0,0),'-x':(-1,0,0),'+y':(0,1,0),'-y':(0,-1,0),'+z':(0,0,1),'-z':(0,0,-1)}
CORN={'+x':((1,0,0),(1,1,0),(1,1,1),(1,0,1)),'-x':((0,1,0),(0,0,0),(0,0,1),(0,1,1)),'+y':((1,1,0),(0,1,0),(0,1,1),(1,1,1)),
      '-y':((0,0,0),(1,0,0),(1,0,1),(0,0,1)),'+z':((0,0,1),(1,0,1),(1,1,1),(0,1,1)),'-z':((0,1,0),(1,1,0),(1,0,0),(0,0,0))}
class Quads:
    """collects quads for one texture"""
    def __init__(s): s.v=[];s.uv=[];s.c=[];s.b=[]
    def quad(s,pts,uv=((0,0),(1,0),(1,1),(0,1)),col=(1,1,1),birth=0.0): s.v+=pts; s.uv+=uv; s.c.append((*col,1)); s.b.append(birth)
    def obj(s,name,mat):
        n=len(s.v)//4; me=bpy.data.meshes.new(name); me.from_pydata(s.v,[],[(i*4,i*4+1,i*4+2,i*4+3) for i in range(n)])
        me.uv_layers.new(name='UV').data.foreach_set('uv',np.array(s.uv,np.float32).ravel())
        me.attributes.new('Col','FLOAT_COLOR','FACE').data.foreach_set('color',np.array(s.c,np.float32).ravel())
        me.attributes.new('Birth','FLOAT','FACE').data.foreach_set('value',np.array(s.b,np.float32))
        me.materials.append(mat); me.update(); return link(bpy.data.objects.new(name,me))
def blockmat(name,texture,emit=0.0,trans=0.0,rough=.95,spec=.1,sat=1.0,frame=True):
    """texture x tint of the face, hard pixels, see-through where the texture is"""
    n=N(name); im=bpy.data.images.load(f'{ASSETS}/textures/{texture}.png'); im.colorspace_settings.name='sRGB'
    if im.size[1]>im.size[0]:  # animated textures: the first frame
        w=im.size[0]; a=np.array(im.pixels[:],np.float32).reshape(im.size[1],w,4)[-w:]; im=bpy.data.images.new(name+'f',w,w,alpha=True); im.pixels=a.ravel()
    t=n.n.new('ShaderNodeTexImage'); t.image=im; t.interpolation='Closest'; t.extension='REPEAT'
    col=n.mix(1.0,t.outputs[0],n.attr('Col').outputs[0],'MULTIPLY'); n.fin(col,rough=rough,emit=emit,spec=spec); n.l.new(t.outputs[1],n.b.inputs['Alpha'])
    if trans: n.b.inputs['Transmission Weight'].default_value=0
    n.m['tex']=t.name; return n.m
class World:
    def __init__(s): s.g={}; s.q={}
    def part(s,key): return s.q.setdefault(key,Quads())
    def faces(s,key_of,solid,col_of,birth_of=lambda p:0.0):
        """key_of(block,side)->texture key or None, solid(a,b)-> is the face of a hidden by b"""
        for p,b in s.g.items():
            for k,(a,c,d) in SIDES.items():
                q=s.g.get((p[0]+a,p[1]+c,p[2]+d))
                if q is not None and solid(b,q): continue
                key=key_of(b,k,p)
                if key: s.part(key).quad([(p[0]+x,p[1]+y,p[2]+z) for x,y,z in CORN[k]],col=col_of(b,k,p),birth=birth_of(p))
