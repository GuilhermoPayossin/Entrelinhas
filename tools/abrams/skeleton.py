from dmx import *
def skeleton(el):
 j=[i for i in el[1]['jointList'] if el[i]['cls']=='DmeJoint']
 index={int(i):n for n,i in enumerate(j)}
 names=[el[i]['name'] for i in j]
 assert len(set(names))==len(j)
 bones=[el[el[i]['transform']] for i in j]
 children=[[index[k] for k in el[i]['children'] if k in index] for i in j]
 return names,children,np.array([b['position'] for b in bones],float),np.array([b['orientation'] for b in bones],float)
def normalize(x):return x/np.maximum(1e-12,np.linalg.norm(x,axis=-1,keepdims=True))
def quat_mats(q):
 x,y,z,w=normalize(q).T
 return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]).transpose(2,0,1)
def world(children,p,q):
 out=np.tile(np.eye(4),(len(p),1,1))
 out[:,:3,:3]=quat_mats(q);out[:,:3,3]=p
 def mul(k):
  for n in children[k]:
   out[n]=out[k]@out[n];mul(n)
 for root in set(range(len(p)))-set(sum(children,[])):mul(root)
 return out
def tracks(file):
 e=parse(file)
 out={}
 tids={j['transform']:j['name'] for j in e if j['cls']=='DmeJoint'}
 for ch in e:
  if ch['cls']!='DmeChannel' or ch['toElement'] not in tids or ch['toAttribute'] not in ('position','orientation'):continue
  k=tids[ch['toElement']]
  layer=e[e[ch['log']]['layers'][0]]
  valid=layer['times']>=0
  if not valid.any():continue
  out[k,ch['toAttribute']]=(layer['times'][valid].astype(float)/10000,layer['values'][valid].copy())
 return out
def pose(names,children,p,q,anim,t=0):
 p=p.copy();q=q.copy()
 for (name,k),(ts,vs) in anim.items():
  if name in names:
   v=vs[min(np.searchsorted(ts,t),len(ts)-1)]
   (p if k=='position' else q)[names.index(name)]=v
 return world(children,p,q)
