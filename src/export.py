import torch,open_clip,numpy as np,time
m,_,pp=open_clip.create_model_and_transforms('ViT-B-16',pretrained='/tmp/w/b16_s.pt');m.eval()
class V(torch.nn.Module):
    def __init__(s): super().__init__(); s.v=m.visual
    def forward(s,x): return torch.nn.functional.normalize(s.v(x),dim=-1)
torch.onnx.export(V(),torch.randn(1,3,224,224),'/tmp/w/b16.onnx',input_names=['x'],output_names=['e'],opset_version=17,dynamo=False)
from onnxruntime.quantization import quantize_dynamic,QuantType
from onnxruntime.quantization.shape_inference import quant_pre_process
quant_pre_process('/tmp/w/b16.onnx','/tmp/w/b16p.onnx',skip_symbolic_shape=True)
quantize_dynamic('/tmp/w/b16p.onnx','/tmp/w/b16q.onnx',weight_type=QuantType.QUInt8,op_types_to_quantize=['MatMul','Gemm'],per_channel=False,extra_options={'MatMulConstBOnly':True})
import os,glob,onnxruntime as ort;from PIL import Image,ImageOps
print(os.path.getsize('/tmp/w/b16q.onnx')/1e6)
s=ort.InferenceSession('/tmp/w/b16q.onnx');z=np.load('/tmp/w/b16.npz')
c=[];t=time.time()
for k in range(0,len(z['f']),12):
    im=ImageOps.exif_transpose(Image.open('/tmp/gld/img/'+z['f'][k])).convert('RGB').resize((224,224),Image.BICUBIC)
    e=s.run(None,{'x':pp(im)[None].numpy()})[0][0]; c.append((k,e@z['e'][k],e))
print('cos',np.mean([a[1] for a in c]),np.min([a[1] for a in c]),(time.time()-t)/len(c))
