import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from solve import *
clips=json.load(open(os.environ.get('POSE_CLIPS','stance.json')))
r=Rig(os.path.join(os.environ.get('POSE_RIGS','.'),'hero-green-rigged.glb'))
base,hips=clip_local(r,clips,'Stance_Green')
L=Arm(r,'Left'); Rt=Arm(r,'Right')
armw=r.wof(L.b[1:]+Rt.b[1:]); bodyi=np.where(armw<0.3)[0]
def posed(loc): M=r.world(loc,hips); return M,*r.skin(M)
FR=float(sys.argv[2]) if len(sys.argv)>2 else 0.62
WE=float(sys.argv[3]) if len(sys.argv)>3 else 0.3
WF=float(sys.argv[6]) if len(sys.argv)>6 else 0.3
SH=float(sys.argv[4]) if len(sys.argv)>4 else 1.0
def biceps(M,V,N,arm,frac=None):
    frac=FR
    ix=r.idx; a=M[ix[arm.b[1]]][:3,3]; e=M[ix[arm.b[2]]][:3,3]; ax=nrm(e-a); c=a+(e-a)*frac
    sx=1 if arm.side=='Left' else -1; want=nrm(np.array([0.45*sx,0.1,0.9]))
    U=V[arm.upper]; t=(U-a)@ax; m=abs(t-np.linalg.norm(e-a)*frac)<0.025
    k=np.argmax((U[m]-c)@want); i=arm.upper[m][k]; return V[i],N[i]
loc=dict(base)
from scipy.spatial.transform import Slerp
for b in ('LeftShoulder','RightShoulder'):
    loc[b]=Slerp([0,1],R.concatenate([r.Rr[r.idx[b]],base[b]]))(SH)
pL=L.seed_from(base); pR=Rt.seed_from(base)
EL=float(sys.argv[1]) if len(sys.argv)>1 else 1.10
for it in range(3):
    M,V,N=posed(loc)
    # right arm: palm onto the left biceps; obstacles: body + left upper arm
    oi=np.r_[bodyi,L.upper] if it==0 else np.r_[bodyi,L.allv]
    t,n=biceps(M,V,N,L)
    pR,iR=solve(Rt,loc,hips,Obst(V[oi],N[oi]),t,normal=-n,finger=nrm(np.array([0.75,0.25,-0.6])),wf=WF,wn=0.15,elbow=np.array([-0.215,EL,0.035]),we=WE,p0=pR if it else None,seeds=6 if it==0 else 2)
    loc.update(Rt.local(pR)); M,V,N=posed(loc)
    oi=np.r_[bodyi,Rt.allv]; t,n=biceps(M,V,N,Rt)
    pL,iL=solve(L,loc,hips,Obst(V[oi],N[oi]),t,normal=-n,finger=nrm(np.array([-0.75,0.25,-0.6])),wf=WF,wn=0.15,elbow=np.array([0.215,EL,0.035]),we=WE,p0=pL if it else None,seeds=6 if it==0 else 2)
    loc.update(L.local(pL)); print(it,'R',{k:round(v,1) for k,v in iR.items()}); print(it,'L',{k:round(v,1) for k,v in iL.items()})
bones=L.b+Rt.b
open(sys.argv[5] if len(sys.argv)>5 else 'green.hold','w').write(hold_string('Stance_Green',loc,bones))
