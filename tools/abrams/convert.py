"""Convert the supplied Abrams DMX model and a small set of its clips to GLB."""
from skeleton import *
import sys,json,math
root=Path(sys.argv[1])
out=Path(sys.argv[2])
folder=Path(sys.argv[3]) if len(sys.argv)>3 else Path(__file__).parent/'maps'
assert (root/'abrams_abrams_model.dmx').is_file()
assert (folder/'abrams_head-Color1.jpg').is_file()
g=dict(asset=dict(version='2.0',generator='Entrelinhas / DMX 9'),scene=0,scenes=[dict(name='Abrams',nodes=[])],nodes=[],meshes=[],materials=[],textures=[],images=[],animations=[],skins=[],accessors=[],bufferViews=[])
binary=bytearray()
def view(b,target=None):
 while len(binary)%4: binary.append(0)
 v=dict(buffer=0,byteOffset=len(binary),byteLength=len(b))
 if target:v['target']=target
 g['bufferViews'].append(v);binary.extend(b)
 return len(g['bufferViews'])-1
def acc(a,kind=None,bounds=False,target=None,normalized=False):
 a=np.ascontiguousarray(a)
 t={'float32':5126,'uint16':5123,'uint8':5121,'int16':5122}[str(a.dtype)]
 d=dict(bufferView=view(a.tobytes(),target),count=len(a),componentType=t,type=kind or ('SCALAR' if a.ndim==1 else 'VEC'+str(a.shape[1])))
 if bounds:
  d.update(min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist())
 if normalized:d['normalized']=True
 g['accessors'].append(d);return len(g['accessors'])-1
mats={}
def texture(name,typ):
 b=(folder/(name+'-'+typ+'.jpg')).read_bytes()
 n=len(g['images'])
 g['images'].append(dict(bufferView=view(b),mimeType='image/jpeg',name=name+'-'+typ));g['textures'].append(dict(source=n))
 return n
def material(path):
 name=Path(path).stem
 if name in mats:return mats[name]
 i=len(g['materials']);mats[name]=i
 pbr=dict(baseColorTexture=dict(index=texture(name,'Color1')),metallicFactor=.32 if name=='abrams_gun' else .025,roughnessFactor=.73 if name=='abrams_head' else .81)
 m=dict(name=name,pbrMetallicRoughness=pbr,normalTexture=dict(index=texture(name,'Normal1'),scale=.52))
 if (folder/(name+'-AO.jpg')).exists():m['occlusionTexture']=dict(index=texture(name,'AO'),strength=.9)
 if name=='abrams_head':
  m.update(emissiveTexture=dict(index=texture(name,'Glow')),emissiveFactor=[1.,.12,.015])
 if name in ('abrams_coat','abrams_book','abrams_upper_body'):m['doubleSided']=True
 g['materials'].append(m);return i

def mul(a,b):
 ax,ay,az,aw=np.moveaxis(a,-1,0);bx,by,bz,bw=np.moveaxis(b,-1,0)
 return np.stack((aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz),axis=-1)
def convert_axis(i,kind,v):
 if kind=='position':return (v[..., [1,2,0]] if i==0 else v)*.02
 return normalize(mul(np.array([-.5,-.5,-.5,.5]),v) if i==0 else v)
base=parse(root/'abrams_abrams_model.dmx')
sk=skeleton(base)
names,children,bp,bq=sk
n=len(names)
P=bp*.02;P[0]=convert_axis(0,'position',bp[0])
Q=bq.copy();Q[0]=convert_axis(0,'orientation',bq[0])
W=world(children,P,Q)
inv=np.linalg.inv(W)
g['skins'].append(dict(name='Abrams',joints=list(range(n)),skeleton=0,inverseBindMatrices=acc(inv.transpose(0,2,1).astype('f4'),'MAT4')))
g['scenes'][0]['nodes'].append(0)
ui=tracks(root/'abrams_ui_pose.dmx')
for i,name in enumerate(names):
 node=dict(name=name,translation=convert_axis(i,'position',ui[name,'position'][1][0].astype(float)).tolist(),rotation=convert_axis(i,'orientation',ui[name,'orientation'][1][0].astype(float)).tolist())
 if children[i]:node['children']=children[i]
 g['nodes'].append(node)
def cloth_fix(idx,w,xyz):
 # Physics-only hem vertices in this export have proxy weights, including weapon parts.
 # Use a smooth blend of pelvis and thigh twist bones below the waist instead.
 sel=np.any(np.isin(idx,[41,314,285,291])&(w>.99),axis=1)
 x,y,z=xyz[sel].T
 hip=np.clip((67-z)/39,0,1)
 side=np.clip((y+11)/22,0,1)
 influence=hip*.7
 w[sel]=0;idx[sel]=0
 idx[sel,:3]=[1,292,295]
 w[sel,:3]=np.column_stack((1-influence,influence*side,influence*(1-side)))
 print('Remapped cloth',sel.sum())
def mesh(els):
 assert skeleton(els)[0]==names
 for e in els:
  if e['cls']!='DmeMesh':continue
  x=els[e['currentState']];f=els[e['faceSets'][0]];mt=els[f['material']]['mtlName']
  v=x['position$0']
  assert np.array_equal(x['position$0Indices'],np.arange(len(v)))
  normals=normalize(x['normal$0'][x['normal$0Indices']])
  tangents=x['tangent$0'][x['tangent$0Indices']]
  uv=x['texcoord$0'][x['texcoord$0Indices']]
  idx=x['blendindices$0'].reshape(len(v),-1).copy()
  w=x['blendweights$0'].reshape(len(v),-1).copy()
  if mt.endswith('coat.vmat'):cloth_fix(idx,w,v)
  if idx.shape[1]<4:
   pad=((0,0),(0,4-idx.shape[1]))
   idx=np.pad(idx,pad);w=np.pad(w,pad)
  order=np.argsort(-w,axis=1)[:,:4]
  w=np.take_along_axis(w,order,axis=1); idx=np.take_along_axis(idx,order,axis=1)
  idx[w==0]=0
  w/=w.sum(1,keepdims=True)
  assert idx.min()>=0 and idx.max()<n and np.isfinite(w).all()
  weights=np.rint(w*65535).astype('i4')
  weights[:,0]+=65535-weights.sum(1)
  idx[weights==0]=0
  face=f['faces'].reshape(-1,4);assert (face[:,3]==-1).all()
  triangles=face[:,:3]
  assert triangles.min()>=0 and triangles.max()<len(v)
  attr=dict(POSITION=acc((v[:,[1,2,0]]*.02).astype('f4'),bounds=True,target=34962),
    NORMAL=acc(normalize(normals[:,[1,2,0]]).astype('f4'),target=34962),
    TANGENT=acc(tangents[:,[1,2,0,3]].astype('f4'),target=34962),
    TEXCOORD_0=acc(uv.astype('f4'),target=34962),
    JOINTS_0=acc(idx.astype('u2'),target=34962),
    WEIGHTS_0=acc(weights.astype('u2'),target=34962,normalized=True))
  prim=dict(attributes=attr,material=material(mt),indices=acc(triangles.ravel().astype('u2'),target=34963))
  meshname='abrams_face' if 'face_model' in e['name'] else Path(mt).stem
  g['scenes'][0]['nodes'].append(len(g['nodes']))
  g['nodes'].append(dict(name=meshname,skin=0,mesh=len(g['meshes'])))
  g['meshes'].append(dict(name=meshname,primitives=[prim]))
  print(meshname,len(v),len(triangles))
mesh(base)
for name in ['abrams_abrams_face_model1','abrams_book_model3','abrams_gun_model2']:
 mesh(parse(root/(name+'.dmx')))
timekeys={}
def timeacc(t):
 b=t.astype('f4').tobytes()
 if b not in timekeys:timekeys[b]=acc(t.astype('f4'),bounds=True)
 return timekeys[b]
def animation(name,source,extra=False):
 clip=dict(name=name,samplers=[],channels=[])
 for i,bone in enumerate(names):
  for kind in ['position','orientation']:
   t,v=source[bone,kind];v=v.astype(float)
   if extra=='talk' and kind=='orientation' and bone in ('head','eye_L','eye_R'):
    t1,vals=look[bone,kind];vals=normalize(vals.astype(float))
    delta=mul(vals[0]*[-1,-1,-1,1],vals)
    delta[delta[:,3]<0]*=-1
    interp=normalize(np.stack([np.interp(t/t[-1],t1/t1[-1],x) for x in delta.T],axis=-1))
    scale=.55 if bone=='head' else .35
    v=mul(v,normalize(scale*interp+(1-scale)*np.array([0.,0.,0.,1.])))
   if extra=='solo' and kind=='orientation' and bone in ('spine_0','spine_1','spine_2','spine_3','neck_0','head','clavicle_L','clavicle_R'):
    t,vals=shop[bone,kind];vals=normalize(vals.astype(float))
    delta=mul(vals[0]*[-1,-1,-1,1],vals)
    delta[delta[:,3]<0]*=-1
    delta=normalize(.55*delta+.45*np.array([0.,0.,0.,1.]))
    v=mul(v[0],delta)
   v=convert_axis(i,kind,v)
   if kind=='orientation':
    s=np.where((v[1:]*v[:-1]).sum(1)<0,-1,1)
    v[1:]*=np.cumprod(s)[:,None]
   if np.max(np.abs(v-v[0]))<1e-5:
    t=t[:1];v=v[:1]
   assert np.all(np.diff(t)>0) and t[0]>=0
   if name=='ui_pose' and i==0 and kind=='orientation':
    t=np.array([0.,1.]);v=np.vstack([v[0],v[0]])
   if (bone,kind) not in moving and len(t)==1:continue
   clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=i,path='translation' if kind=='position' else 'rotation')))
   clip['samplers'].append(dict(input=timeacc(t),output=acc(v.astype('f4'))))
 g['animations'].append(clip)
 print(name,len(clip['channels']))
shop=tracks(root/'abrams_shop_menu_base.dmx')
look=tracks(root/'abrams_shopping.dmx')
book=tracks(root/'abrams_book_stand_idle.dmx')
moving=set()
for src in [shop,look,book]:
 for key,(ts,values) in src.items():
  check=values.astype(float)
  ref=ui[key][1][0]
  if key[1]=='orientation':
   check=normalize(check)
   check[check@ref<0]*=-1
  if np.max(np.abs(check-ref))>1e-5:moving.add(key)
for bone in ('spine_0','spine_1','spine_2','spine_3','neck_0','head','clavicle_L','clavicle_R','eye_L','eye_R'):moving.add((bone,'orientation'))
animation('ui_hero_select',ui,'solo')
animation('ui_shop_idle',shop)
animation('shopping',look)
animation('book_stand_idle',book)
animation('ui_pose',ui)
animation('speak_look',shop,'talk')
while len(binary)%4:binary.append(0)
g['buffers']=[dict(byteLength=len(binary))]
desc=json.dumps(g,separators=(',',':'),allow_nan=False).encode()
desc+=b' '*(-len(desc)%4)
with open(out,'wb') as stream:
 stream.write(struct.pack('<4sIIII',b'glTF',2,28+len(desc)+len(binary),len(desc),0x4e4f534a));stream.write(desc);stream.write(struct.pack('<II',len(binary),0x004e4942));stream.write(binary)
print('Written',out,len(binary)+len(desc)+28)
