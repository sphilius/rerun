import sys, json, numpy as np
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
from scipy.optimize import least_squares
F = np.array([0,0,1.0])
def nrm(v): return v/np.linalg.norm(v)

class Arm:
    def __init__(s, rig, side):
        s.r = rig; s.side = side; s.b = [side+x for x in ('Shoulder','Arm','ForeArm','Hand')]
        M0 = rig.world(); s.M0 = M0; ix = rig.idx
        pa, pf, ph = (M0[ix[b]][:3,3] for b in s.b[1:])
        a = nrm(pf-pa); d = nrm(ph-pf); h = nrm(np.cross(a, F))
        Rf = R.from_matrix(M0[ix[s.b[2]]][:3,:3]/0.01)
        s.h_l = Rf.inv().apply(h); s.d_l = Rf.inv().apply(d)
        wh = rig.wof([s.b[3]]); hm = wh > 0.8; H = rig.V[hm]
        c = H.mean(0); u,sv,vt = np.linalg.svd(H-c); n = vt[2]
        sx = 1 if side=='Left' else -1
        if n[0]*sx > 0: n = -n            # the palm faces the body in the A-pose
        fd = nrm(c-ph)
        Mh = M0[ix[s.b[3]]]; Rh = R.from_matrix(Mh[:3,:3]/0.01)
        s.c_l = np.linalg.inv(Mh) @ np.r_[c + n*0.012, 1]   # a point on the palm's skin
        s.n_l = Rh.inv().apply(n); s.f_l = Rh.inv().apply(fd)
        wfa = rig.wof([s.b[2], s.b[3]]); m = np.where(wfa > 0.6)[0]
        s.samp = m[::max(1,len(m)//260)]
        wu = rig.wof([s.b[1]]); mu = np.where(wu > 0.7)[0]; s.upper = mu[::max(1,len(mu)//120)]
        s.allv = np.where(rig.wof(s.b[1:]) > 0.5)[0]
    def local(s, p):
        r = s.r; ix = r.idx
        return {s.b[1]: r.Rr[ix[s.b[1]]]*R.from_rotvec(p[0:3]),
                s.b[2]: r.Rr[ix[s.b[2]]]*R.from_rotvec(s.h_l*p[3])*R.from_rotvec(s.d_l*p[4]),
                s.b[3]: r.Rr[ix[s.b[3]]]*R.from_rotvec(p[5:8])}
    def seed_from(s, loc):
        r = s.r; ix = r.idx; p = np.zeros(8)
        p[0:3] = (r.Rr[ix[s.b[1]]].inv()*loc[s.b[1]]).as_rotvec()
        return p
    def fk(s, base, hips, p):
        loc = dict(base); loc.update(s.local(p)); M = s.r.world(loc, hips); ix = s.r.idx
        Mh = M[ix[s.b[3]]]; Rh = R.from_matrix(Mh[:3,:3]/0.01)
        return M, (Mh @ s.c_l)[:3], Rh.apply(s.n_l), Rh.apply(s.f_l)

class Obst:
    def __init__(s, P, N): s.P = P; s.N = N; s.t = cKDTree(P)
    def sd(s, X):
        d, i = s.t.query(X, k=4)
        sd = np.einsum('nkj,nkj->nk', X[:,None,:]-s.P[i], s.N[i])
        return sd.mean(1), d[:,0]

def solve(arm, base, hips, obst, target, normal=None, finger=None, margin=0.006, seeds=6, wn=0.05, wf=0.05, elbow=None, we=0.3, rng=None, p0=None):
    rng = rng or np.random.default_rng(1)
    def res(p):
        M, c, n, f = arm.fk(base, hips, p); out = [ (c-target)*10 ]
        if normal is not None: out.append((n-normal)*wn*10)
        if finger is not None: out.append((f-finger)*wf*10)
        if elbow is not None: out.append((M[arm.r.idx[arm.b[2]]][:3,3]-elbow)*we*10)
        X,_ = arm.r.skin(M, arm.samp); sd, d = obst.sd(X)
        out.append(np.where(d < 0.15, np.maximum(0, margin - sd), 0)*40)
        out.append(np.maximum(0, np.abs(p[5:8])-0.7)*3); out.append(p[5:8]*0.03)
        return np.concatenate(out)
    lo = np.r_[[-3]*3, 0.0, -1.5, [-1.0]*3]; hi = np.r_[[3]*3, 2.6, 1.5, [1.0]*3]
    best = None
    starts = [p0 if p0 is not None else arm.seed_from(base)]
    for k in range(seeds):
        q = starts[0].copy(); q[0:3] += rng.normal(0,0.5,3); q[3] = rng.uniform(0.5,2.2); q[4] = rng.uniform(-1,1); starts.append(q)
    for q in starts:
        q = np.clip(q, lo+1e-3, hi-1e-3)
        o = least_squares(res, q, bounds=(lo,hi), x_scale=0.3, max_nfev=120)
        if best is None or o.cost < best.cost: best = o
    p = best.x; M, c, n, f = arm.fk(base, hips, p)
    X,_ = arm.r.skin(M, arm.samp); sd,d = obst.sd(X)
    info = dict(cost=float(best.cost), miss_cm=float(np.linalg.norm(c-target)*100), min_sd_cm=float(sd[d<0.15].min()*100) if (d<0.15).any() else None,
                elbow_deg=float(np.degrees(p[3])), twist_deg=float(np.degrees(p[4])), wrist_deg=float(np.degrees(np.linalg.norm(p[5:8]))))
    return p, info

def hold_string(clip, loc, bones):
    return clip + ';' + ';'.join(b+':'+','.join('%.5f'%x for x in loc[b].as_quat()) for b in bones)
