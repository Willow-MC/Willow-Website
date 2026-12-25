from mc import *; import sys
# the logo: a willow drawn on 16x16 pixels like one of the game's items, then made solid
W=int(sys.argv[1]); spp=int(sys.argv[2]); out=sys.argv[3]
ART='''
.....eeee.......
...eeddddde.....
..eddddcdddde...
.eddcddddcdddd..
.ddcdcdcdddcddd.
eddcdccdccdcddcd
dcdcbcccbcccbcdc
dc.cb.cttcb.c.cc
cc.cb.bttb..cbcb
cb.b..bttb..b.cb
cb.b...tt...b.ba
b..a...ts...b.b.
b......ts...a.a.
a.....tts.......
.....ttsss......
................
'''.strip().split('\n')
C=dict(e='#cdf08c',d='#a5dc62',c='#7fc24b',b='#589a3a',a='#3f7a30',t='#8a5f3c',s='#64432b')
a=np.zeros((16,16,4),np.float32)
for y,r in enumerate(ART):
    for x,ch in enumerate(r):
        if ch in C: a[y,x]=rgb(C[ch])+[255]
reset(W,W,spp); world('#e6f2ff',.85); sun((.75,.75,-1.0),2.3,'#fff3dd',.06); sun((-1,.3,-.2),.7,'#b9f0d8',.4)
F=texmat('f',emit=.10,rough=.7,spec=.2)
o=sprite3d('mark',a,[F]*3,depth=2.2,bev=0); o.matrix_world=Matrix.Rotation(math.radians(-22),4,'Z')
fit((-.12,1,-.2),1.03); r=bpy.context.scene.render; r.resolution_x=r.resolution_y=W; render(out)
