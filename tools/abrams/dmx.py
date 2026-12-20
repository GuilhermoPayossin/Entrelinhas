"""Read the binary-9 model DMX subset in the supplied decompiled folder."""
import struct,numpy as np
from pathlib import Path
from collections import Counter

sizes={1:'<i4',2:'<i4',3:'<f4',4:'?',7:'<i4',8:'4u1',9:'2<f4',10:'3<f4',11:'4<f4',12:'3<f4',13:'4<f4',14:'16<f4',15:'<u8',16:'u1'}
def parse(path):
 f=Path(path).read_bytes()
 assert f.startswith(b'<!-- dmx encoding binary 9')
 i=f.index(b'\0')+1
 def num():
  nonlocal i
  n=struct.unpack_from('<i',f,i)[0];i+=4;return n
 def zt():
  nonlocal i
  j=f.index(b'\0',i);t=f[i:j].decode('utf8');i=j+1;return t
 assert num()==0
 s=[zt() for _ in range(num())]
 els=[]
 for _ in range(num()):
  els.append(dict(cls=s[num()],name=s[num()]));i+=16
 for e in els:
  for j in range(num()):
   k=s[num()];t=f[i];i+=1
   array=t>=33
   if array:t-=32
   n=num() if array else 1
   if t==5:
    v=[zt() for _ in range(n)] if array else s[num()]
   elif t==6:
    l=num();v=f[i:i+l];i+=l
   else:
    dtype=np.dtype(sizes[t])
    v=np.frombuffer(f,dtype,n,i);i+=dtype.itemsize*n
    if not array:v=v[0]
   e[k]=v
 assert i==len(f),(i,len(f))
 return els
def brief(e):
 return {k:str(v) if not isinstance(v,np.ndarray) or v.size<10 else str(v.shape)+' '+str(v.dtype) for k,v in e.items()}
