import sys,numpy as np
from PIL import Image
i=Image.open(sys.argv[1]);a=np.array(i).astype(float);h,w=a.shape[:2];k=w/660
y,x=np.mgrid[:h,:w];d=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y))/k;f=np.clip(d/95,0,1);f=f*f*(3-2*f)
a[...,3]*=f;im=Image.fromarray(a.round().astype('uint8'));im.save(sys.argv[2],quality=90,method=6,exact=False)
b=Image.new('RGBA',im.size,(43,49,65,255));b.alpha_composite(im);b.convert('RGB').save('/tmp/s.png')