import sys,os,numpy as np
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
g=np.array(Image.open(src).convert('L')).astype(np.float32)
lo,hi=60.0,215.0
v=np.clip((g-lo)/(hi-lo),0,1)*255
Image.fromarray(v.round().astype(np.uint8),'L').save(dst,optimize=True)
