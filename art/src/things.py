from mc import *; import sys
# the things next to the features, all in one light and at one angle
which=sys.argv[1]; W=int(sys.argv[2]); spp=int(sys.argv[3]); out=sys.argv[4]
reset(W,W,spp); world('#e6f2ff',.85); sun((.75,.75,-1.0),3.4,'#fff0cf',.06); sun((-1,.3,-.2),.7,'#b9f0d8',.4)
F=texmat('f',emit=.16,rough=.55,spec=.25); B=texmat('b',emit=.10); D=(-.8,1,-.62)
def item(name,lean=0,yaw=24,s=1,loc=(0,0,0),depth=1.4,mat=None):
    o=sprite3d(name,tex('item/'+name),[mat or F]*3,depth=depth,bev=0); o.matrix_world=Matrix.Translation(loc)@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Rotation(math.radians(lean),4,'Y')@Matrix.Scale(s,4); return o
m=Mesh()
if which=='dupe': chest(m,58); m.obj('b',B); item('diamond',lean=-10,yaw=-20,s=.62,loc=(-2,0,13)); item('diamond',lean=14,yaw=-30,s=.5,loc=(3.4,-1.5,11.5))
if which=='seed': m.M=Matrix(); model(m,'block/grass_block',tint=(.62,.98,.34)); m.obj('b',B); m=Mesh(); m.M=Matrix.Translation((0,0,16)); model(m,'block/torchflower') ; m.obj('c',B)
if which=='bed': bed(m,'red'); m.obj('b',B); D=(-1,1.1,-.85)
if which=='command': model(m,'block/command_block'); m.obj('b',B)
if which=='clock': item('clock_00',yaw=-26); D=(-.25,1,-.35)
if which=='sword': item('diamond_sword',yaw=-26); D=(-.25,1,-.35)
if which=='crystal': item('end_crystal',yaw=-26); D=(-.25,1,-.35)
if which=='eye': item('ender_eye',yaw=-26,depth=1.6); D=(-.25,1,-.35)
if which=='shard': item('amethyst_shard',yaw=-26,depth=1.6); D=(-.25,1,-.35)
if which=='seeds': item('wheat_seeds',yaw=-26,depth=1.4); D=(-.25,1,-.35)
if which=='piston': model(m,'block/sticky_piston',cull=()); m.obj('b',B)
if which=='barrel': model(m,'block/barrel'); m.obj('b',B)
if which=='observer': m.M=Matrix.Rotation(math.radians(0),4,'Z'); model(m,'block/observer'); m.obj('b',B)
if which=='spawner': model(m,'block/spawner'); m.obj('b',B)
if which=='spyglass': item('spyglass',yaw=-26); D=(-.25,1,-.35)
fit(D,1.0); s=bpy.context.scene; k=max(s.render.resolution_x,s.render.resolution_y)/min(s.render.resolution_x,s.render.resolution_y); s.render.resolution_x=s.render.resolution_y=W; render(out)
