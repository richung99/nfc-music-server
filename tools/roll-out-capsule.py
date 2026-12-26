"""Rolls the capsule down the slide of the 3D design in MuJoCo; writes rollout.json: 60 poses a second, plus every knock (for the sounds)."""
import re,math,json,numpy as np,mujoco,sys
src=open('/home/claude/gen_cad.py').read();i=src.index('def exit_floor()');j=src.index('def exit_under',i);ns={'math':math};exec(src[i:j],ns);E=ns['EXIT']
R=37.5;g=[]
def seg(a,b,t=8,x=94):
    L=math.hypot(b[0]-a[0],b[1]-a[1]);u=((b[0]-a[0])/L,(b[1]-a[1])/L);n=(-u[1],u[0]);c=((a[0]+b[0])/2-n[0]*t/2,(a[1]+b[1])/2-n[1]*t/2)
    ang=math.degrees(math.atan2(u[1],u[0]));g.append(f'<geom type="box" size="{x/1e3} {(L/2+.4)/1e3} {t/2e3}" pos="0 {c[0]/1e3} {c[1]/1e3}" euler="{ang} 0 0"/>')
for a,b in zip(E,E[1:]): seg(a,b)
seg((-271.2,100),(-250,100),x=94);seg((-372,94.86),(-271.2,100),x=97)
def wall(x,y,hx,hy,z0,z1,yaw=0): g.append(f'<geom type="box" size="{hx/1e3} {hy/1e3} {(z1-z0)/2e3}" pos="{x/1e3} {y/1e3} {(z0+z1)/2e3}" euler="0 0 {yaw}"/>')
for s in(1,-1):
    wall(s*99,-120,5,150,90,340);wall(s*(97+5),-320,5,50,90,128)
    for k in range(6): # rounded front corners of the tray, r 38
        t=math.radians(7.5+15*k);cx,cy=59,-330;wall(s*(cx+43*math.cos(t)),cy-43*math.sin(t),5,5.6,90,128,-s*math.degrees(t))
wall(0,-373,60,5,90,128)
def run(z0,x0,vx,mu=.45,roll=.0006,sr=(-9000,-26)):
    f=E[-1],E[-2];th=math.radians(70);y0=E[-1][0]-(330-z0)/math.tan(th);cy=y0-math.sin(th)*(R+.5);cz=z0+math.cos(th)*(R+.5)
    xml=f'''<mujoco><compiler angle="degree"/><option timestep="0.0005" gravity="0 0 -9.81" integrator="implicitfast" cone="elliptic"/>
<default><geom friction="{mu} 0.002 {roll}" condim="6" solref="{sr[0]} {sr[1]}"/></default><worldbody>{''.join(g)}
<body pos="{x0/1e3} {cy/1e3} {cz/1e3}"><freejoint/><geom type="sphere" size="{R/1e3}" mass="0.045"/></body></worldbody></mujoco>'''
    m=mujoco.MjModel.from_xml_string(xml);d=mujoco.MjData(m);d.qvel[0]=vx;q0=np.array([.3,.5,.2,.79]);d.qpos[3:7]=q0/np.linalg.norm(q0);d.qvel[3]=-2
    F=[];K=[];vp=d.qvel[:3].copy();last=-1
    for n in range(int(4/.0005)):
        if n%33==0: F.append([*(d.qpos[:3]*1e3),*d.qpos[3:7]])
        mujoco.mj_step(m,d);dv=np.linalg.norm(d.qvel[:3]-vp);vp=d.qvel[:3].copy()
        # a knock: speed changes by much more than gravity can in 5 ms
        K.append(dv)
        if n>1200 and np.linalg.norm(d.qvel[:3])<.004 and np.linalg.norm(d.qvel[3:])<.12: break
    K=np.array(K);w=np.convolve(K,np.ones(12),'same');ev=[];k=0
    while k<len(w):
        if w[k]>.16: 
            e=k+np.argmax(w[k:k+80]);ev.append([round(e*.0005,3),round(float(w[e]),2)]);k=e+90
        else: k+=1
    return np.array(F),ev
if __name__=='__main__':
    F,ev=run(280,-14,.05);F=F[:len(F)]
    # model axes: x right, y up, z to the viewer, in metres/500 like the rest is left to the launcher; quaternion x y z w
    P=[[round(float(v),4) for v in(p[0],p[2],-p[1],p[4],p[6],-p[5],p[3])] for p in F]
    json.dump({'fps':round(1/.0165,3),'p':P,'hits':[[float(a),float(b)] for a,b in ev]},open('/home/claude/rollout.json','w'),separators=(',',':'));print(len(P),'poses',len(P)*.0165,'s',P[0],P[-1],ev)
