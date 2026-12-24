import torch,open_clip,numpy as np,json,os
from PIL import Image,ImageDraw
z=np.load('/tmp/w/mine.npz');E=z['e'];F=z['f']
m,_,_=open_clip.create_model_and_transforms('ViT-B-32-quickgelu',pretrained='/tmp/w/b32_s.pt');tk=open_clip.get_tokenizer('ViT-B-32-quickgelu')
T=dict(aziz_vasil="Saint Basil's Cathedral in Moscow with colorful onion domes",kurtarici_isa="Cathedral of Christ the Saviour in Moscow, white church with golden domes",kazan="Kazan Cathedral in Saint Petersburg, curved colonnade and dome",kislik_saray="the Winter Palace, Hermitage Museum facade in Saint Petersburg",petropavlovsk="Peter and Paul Fortress in Saint Petersburg with golden spire across the Neva",kunstkamera="Kunstkamera building with tower on the Neva embankment in Saint Petersburg",aurora="cruiser Aurora warship moored in Saint Petersburg",peterhof="Peterhof Grand Palace and golden Grand Cascade fountains",katerina="Catherine Palace in Tsarskoye Selo, blue white and gold baroque facade",bolsoy="Bolshoi Theatre in Moscow, columns and quadriga")
K=list(T)
with torch.inference_mode(): t=torch.nn.functional.normalize(m.encode_text(tk(["a photo of "+T[k] for k in K])),dim=-1).numpy()
S=E@t.T;W={}
for j,k in enumerate(K):
    o=np.argsort(-S[:,j])[:77]; W[k]=[str(F[i]) for i in o]
    im=Image.new('RGB',(11*140,7*106),'white');d=ImageDraw.Draw(im)
    for n,i in enumerate(o):
        a=Image.open('/tmp/gld/mine/'+F[i]).convert('RGB');a.thumbnail((138,104));x,y=n%11*140,n//11*106;im.paste(a,(x,y));d.rectangle((x,y,x+16,y+11),fill='black');d.text((x+2,y),str(n),fill='yellow')
    im.save(f'/tmp/w/m_{k}.png')
json.dump(W,open('/tmp/w/mine.json','w'))
