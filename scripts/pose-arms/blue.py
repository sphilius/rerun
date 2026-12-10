import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from solve import *
import argparse
ap=argparse.ArgumentParser(); ap.add_argument('--tilt',type=float,default=6); ap.add_argument('--turn',type=float,default=-6)
ap.add_argument('--hx',type=float,default=-0.035); ap.add_argument('--hy',type=float,default=0.55); ap.add_argument('--ex',type=float,default=-0.12); ap.add_argument('--ey',type=float,default=1.24); ap.add_argument('--ez',type=float,default=0.17)
ap.add_argument("--we",type=float,default=0.3); ap.add_argument("--wn",type=float,default=0.15); ap.add_argument('--out',default='blue.hold'); ap.add_argument('--model',default='blue'); ap.add_argument('--clip',default='Stance_Blue')
a=ap.parse_args()
clips=json.load(open(os.environ.get('POSE_CLIPS','stance.json')))
r=Rig(os.path.join(os.environ.get('POSE_RIGS','.'),f'hero-{a.model}-rigged.glb'))
base,hips=clip_local(r,clips,a.clip)
L=Arm(r,'Left'); Rt=Arm(r,'Right')
loc=dict(base)
loc['Head']=base['Head']*R.from_euler('XYZ',[a.tilt,a.turn,0],degrees=True)   # bowed, turned a little into the hand
armw=r.wof(L.b[1:]+Rt.b[1:]); bodyi=np.where(armw<0.3)[0]
M=r.world(loc,hips); V,N=r.skin(M)
hw=r.wof(['Head','headfront','head_end']); hi=np.where(hw>0.9)[0]; H=V[hi]
Rh=R.from_matrix(M[r.idx['Head']][:3,:3]/np.linalg.norm(M[r.idx['Head']][:3,0])); up=Rh.apply([0,1,0]); fw=Rh.apply([0,0,1]); rt=Rh.apply([1,0,0])
hj=M[r.idx['Head']][:3,3]; hgt=((H-hj)@up).max()
c=hj+up*hgt*a.hy+rt*a.hx
m=(abs((H-c)@up)<0.02)&(abs((H-c)@rt)<0.02); k=np.argmax((H[m]-c)@fw); i=hi[m][k]; tgt=V[i]; tn=N[i]
print('visor point',tgt.round(3),'normal',tn.round(2),'head h',round(hgt,3))
pR,iR=solve(Rt,loc,hips,Obst(V[bodyi],N[bodyi]),tgt,normal=-tn,finger=nrm(up+rt*0.25),wn=a.wn,wf=0.08,elbow=np.array([a.ex,a.ey,a.ez]),we=a.we,seeds=8)
loc.update(Rt.local(pR)); print('R',{k:round(v,1) for k,v in iR.items()})
M=r.world(loc,hips); V,N=r.skin(M)
el=M[r.idx['RightForeArm']][:3,3]; print('right elbow',el.round(3))
# left palm cups the right elbow from below
ev=Rt.allv; E=V[ev]; near=E[np.linalg.norm(E-el,axis=1)<0.07]; k=np.argmin(near[:,1]-0.3*near[:,2]); t2=near[k]
oi=np.r_[bodyi,Rt.allv]
pL,iL=solve(L,loc,hips,Obst(V[oi],N[oi]),t2,normal=nrm(np.array([0,0.9,-0.4])),wn=0.1,elbow=np.array([0.2,1.10,0.03]),we=0.2,seeds=8)
loc.update(L.local(pL)); print('L',{k:round(v,1) for k,v in iL.items()})
open(a.out,'w').write(hold_string(a.clip,loc,L.b+Rt.b+['neck','Head']))
