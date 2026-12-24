import torch,open_clip,json,sys,time,numpy as np
from PIL import Image,ImageOps
name,ck,tag,dirn,out=sys.argv[1:6]
torch.set_num_threads(int(sys.argv[6]))
m,_,pp=open_clip.create_model_and_transforms(name,pretrained=ck); m.eval()
import glob,os
fs=sorted(glob.glob(dirn+'/*/*.jpg'))
class DS(torch.utils.data.Dataset):
    def __len__(s): return len(fs)
    def __getitem__(s,i):
        im=Image.open(fs[i]); im.draft('RGB',(448,448)); im=ImageOps.exif_transpose(im).convert('RGB')
        return pp(im.resize((224,224),Image.BICUBIC))   # whole frame squashed: keeps tall/wide sights
t=time.time();E=[]
with torch.inference_mode():
    for x in torch.utils.data.DataLoader(DS(),32,num_workers=1):
        E.append(torch.nn.functional.normalize(m.encode_image(x),dim=-1))
np.savez(out,f=np.array([os.path.relpath(f,dirn) for f in fs]),e=torch.cat(E).numpy()); print(tag,time.time()-t)
