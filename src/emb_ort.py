# final fingerprints with the very model that ships to the phone; preprocessing mirrors the web page
import sys,glob,os,numpy as np,onnxruntime as ort
from PIL import Image,ImageOps
from concurrent.futures import ThreadPoolExecutor
d,out=sys.argv[1:3]; fs=sorted(glob.glob(d+'/*/*.jpg'))
o=ort.SessionOptions();o.intra_op_num_threads=1;s=ort.InferenceSession('/tmp/w/b16q.onnx',o)
M=np.array([.48145466,.4578275,.40821073],'f4');D=np.array([.26862954,.26130258,.27577711],'f4')
def f(p):
    im=ImageOps.exif_transpose(Image.open(p)).convert('RGB').resize((224,224),Image.BICUBIC)
    x=((np.asarray(im,'f4')/255-M)/D).transpose(2,0,1)[None]; return s.run(None,{'x':x})[0][0]
with ThreadPoolExecutor(4) as ex: E=np.stack(list(ex.map(f,fs)))
np.savez(out,f=np.array([os.path.relpath(p,d) for p in fs]),e=E)
