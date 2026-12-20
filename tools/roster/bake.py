"""Freeze the two selected poses of each supplied DMX model in camera-independent space."""
import sys, json, os, re, traceback
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1'
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'abrams'))
from skeleton import parse,skeleton,pose,world,tracks,normalize,np
root=Path(sys.argv[1]).resolve()
output=here.parents[2]/'studio'/'cache'
output.mkdir(exist_ok=True,parents=True)
def find(folder,name):
 path=(folder/name).resolve()
 if not path.is_relative_to(root): raise ValueError(name)
 if path.exists():return path
 for base in ['all_wip','all_staging']:
  other=(root/base/name).resolve()
  if other.is_relative_to(root) and other.exists():return other
 return None
def vec(x):
 if x.startswith('return'):return [1,1,1]
 return [float(n) for n in x.strip('[]').split()[:3]]
def run(c):
 key=c['id']
 sub=c['model']
 group='staging' if sub.startswith('@') else 'wip'
 base=root/('all_'+group)
 sub=sub.lstrip('@')
 mdl=base/'models'/('heroes_'+group)/((sub if '/' in sub else sub+'/'+sub)+'.vmdl')
 d=mdl.parent
 meshes=re.findall(r'_class = "RenderMeshFile"\s+name = "(.*?)"\s+filename = "(.*?)"',mdl.read_text())
 if c.get('clipModel'):
  d=mdl.parent.parent/c['clipModel']
 def clip(keys):
  for k in keys:
   for p in [d/(c.get('clipModel',mdl.stem)+'_'+k+'.dmx'),d/'dmx/animation'/(k+'.dmx'),d/'dmx_ag2/animation'/(k+'.dmx'),d/'dmx/animation/ag2'/(k+'.dmx'),d/'dmx/animation/retarget'/(k+'.dmx')]:
    if p.is_file():return p
  raise FileNotFoundError('pose '+str(keys))
 paths=[clip([c['pick']] if 'pick' in c else ['ui_pose','ui_hero_pose','ui_hero_select_pose','ui_hero_select_single_frame','ui_hero_select','primary_selected_idle','ui_main_menu','ui_shop','shop_menu_base','weapon_stand_idle','ui_hero_info']),
        clip([c['talk']] if 'talk' in c else ['ui_shop_idle','ui_shop','shop_menu_base','primary_shop_menu_idle','shopping','primary_stand_shopping','out_of_combat_stand_idle','weapon_stand_idle','primary_stand_idle','ui_pose'])]
 clips=[tracks(path) for path in paths]
 times=[c.get('pt',0),c.get('tt',0)]
 # The older exports contain two roots. Reconcile a clip's joint hierarchy
 # in world space, preserving the rest offset of bones missing in the clip.
 poses=[]
 for path,clipdata,t in zip(paths,clips,times):
  src=skeleton(parse(path))
  poses.append(dict(zip(src[0],pose(*src,clipdata,t))))
 info=dict(id=key,paths=[str(x.relative_to(root)).replace('\\','/') for x in paths],meshes=[],materials={},rig=[],lengths=[max([float(t.max()) for t,v in tr.values() if len(t)] or [0]) for tr in clips])
 buf=bytearray()
 def data(x,typ='f4'):
  a=np.ascontiguousarray(x,dtype=typ)
  start=len(buf)
  buf.extend(a.tobytes())
  return [start,a.size]
 def mat(path):
  if path in info['materials']:return path
  m=find(base,path)
  params=dict(re.findall(r'"([^"]+)"\s+"([^"]*)"',m.read_text(encoding='utf8'))) if m else {}
  if not m:print(key,'missing material',path)
  meta={'name':Path(path).stem,'vertex':params.get('F_VERTEX_COLOR')=='1','alpha':params.get('F_ALPHA_TEST')=='1','add':params.get('F_ADDITIVE_BLEND')=='1','translucent':params.get('F_TRANSLUCENT')=='1','tint':vec(params.get('g_vColorTint1','1 1 1')),'emission':vec(params.get('g_vSelfIllumTint1','1 1 1'))}
  for k,field in [('Color','map'),('Normal','normalMap'),('AmbientOcclusion','aoMap'),('SelfIllumMask','emissiveMap'),('Translucency','alphaMap')]:
   p=params.get('Texture'+k+'1',params.get('Texture'+k,''))
   if p.endswith('.png') and not p.startswith('materials/default/'):
    pn=find(base,p)
    if pn:meta[field]=pn.relative_to(root).as_posix()
    elif k=='Color':print('missing texture',key,p)
   elif k=='Color' and p.startswith('['):meta['color']=vec(p)
  info['materials'][path]=meta
  return path
 selected=c.get('parts',[i for i,(n,p) in enumerate(meshes) if 'lod' not in n.lower()])
 for index in selected:
  label,file=meshes[index]
  el=parse(find(base,file))
  names,children,bp,bq=skeleton(el)
  inv=np.linalg.inv(world(children,bp,bq))
  frames=[]
  for j,tr in enumerate(clips):
   w=np.linalg.inv(inv)
   def place(i,parent):
    if names[i] in poses[j]:w[i]=poses[j][names[i]]
    elif parent is not None:w[i]=w[parent]@inv[parent]@w[i]
    for h in children[i]:place(h,i)
   for i in set(range(len(names)))-set(sum(children,[])):place(i,None)
   frames.append(w@inv)
   if index==selected[0]:
    def v(i):return w[i,[1,2,0],3].round(4).tolist()
    rig={a:v(i) for i,a in enumerate(names) if re.search('head|eye_|neck|pelvis|clavicle|root|spine|cranium',a,re.I)}
    rig['matched']=sum((a,'orientation') in tr for a in names)
    rig['count']=len(names)
    info['rig'].append(rig)
  for e in el:
   if e['cls']!='DmeMesh':continue
   x=el[e['currentState']]
   v=x['position$0'].astype(float)
   vi=x['position$0Indices']
   def field(name,default):
    return x[name][x[name+'Indices']] if name in x else np.tile(default,(len(vi),1))
   normals=field('normal$0',[0,0,1])
   uv=field('texcoord$0',[0,0])
   rgb=field('color$0',[1,1,1,1])[:,:3]
   mesh=dict(name=label,uv=data(uv),color=data(rgb),poses=[],groups=[])
   for f in e['faceSets']:
    face=el[f]
    indices=face['faces'].reshape(-1,4)[:,:3]
    path=el[face['material']]['mtlName']
    if not len(indices) or Path(path).stem in c.get('skip',[]):continue
    mesh['groups'].append([mat(path),data(indices,'u4')])
   if not mesh['groups']:continue
   idx=x.get('blendindices$0',np.zeros(len(v),'i4')).reshape(len(v),-1).copy()
   weights=x.get('blendweights$0',np.ones(len(v))).reshape(len(v),-1).astype(float)
   weights[idx>=len(names)]=0
   idx[weights==0]=0
   weights/=np.maximum(1e-8,weights.sum(1,keepdims=True))
   # Cloth particles in decompiled meshes can be weighted to proxy objects
   # such as a muzzle. Anchor those panels along the spine for a still pose.
   cloth=x.get('cloth_enable$0',np.zeros(len(v))).reshape(-1)>0
   for frame in frames:
    transform=np.zeros((len(v),3,4))
    for col in range(weights.shape[1]):
     if weights[:,col].max()>0:transform+=frame[idx[:,col],:3,:]*weights[:,col,None,None]
    transform[weights.sum(1)==0]=np.eye(4)[:3]
    if cloth.any() and key in ('geist','paradox','talon','dynamo','wraith','yamato','rem'):
     bind=np.linalg.inv(inv)
     parts=[names.index(a) for a in ['pelvis','spine_0','spine_1','spine_2','spine_3','neck_0'] if a in names]
     anchors=sorted(parts,key=lambda i:bind[i,2,3])
     heights=[bind[i,2,3] for i in anchors]
     positions=np.interp(v[cloth,2],heights,np.arange(len(anchors)))
     low=np.floor(positions).astype(int);high=np.ceil(positions).astype(int)
     mix=(positions-low)[:,None,None]
     transform[cloth]=frame[anchors][low,:3]*(1-mix)+frame[anchors][high,:3]*mix
    xyz=(np.einsum('nij,nj->ni',transform[:,:,:3],v)+transform[:,:,3])[vi]
    ns=normalize(np.einsum('nij,nj->ni',transform[vi,:,:3],normals))
    if not np.isfinite(xyz).all():raise ValueError('invalid data')
    mesh['poses'].append(dict(position=data(xyz[:,[1,2,0]]),normal=data(ns[:,[1,2,0]])))
   info['meshes'].append(mesh)
 (output/(key+'.bin')).write_bytes(buf)
 (output/(key+'.json')).write_text(json.dumps(info),encoding='utf8')
 print(key,len(info['meshes']),len(buf)//1000,'KB',[(x['matched'],x['count']) for x in info['rig']],flush=True)
if __name__=='__main__':
 failed=[]
 for c in json.loads((here/'roster.json').read_text(encoding='utf-8-sig')):
  if c['id']=='abrams' or len(sys.argv)>2 and c['id'] not in sys.argv[2:]:continue
  try: run(c)
  except Exception:
   traceback.print_exc();failed.append(c['id'])
 if failed:sys.exit('failed: '+str(failed))
