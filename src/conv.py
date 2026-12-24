# load old-format weights allowing only plain tensor types, then re-save in the safe format
import pickle,torch,types,sys
class U(pickle.Unpickler):
    def find_class(s,m,n):
        if (m,n) in {('collections','OrderedDict'),('torch._utils','_rebuild_tensor_v2'),('torch._utils','_rebuild_parameter')} or (m=='torch' and n.endswith('Storage')): return super().find_class(m,n)
        raise pickle.UnpicklingError(f'blocked {m}.{n}')
pm=types.SimpleNamespace(Unpickler=U,load=lambda f,**k:U(f,**k).load(),__name__='pm')
for p in sys.argv[1:]:
    s=torch.load(p,map_location='cpu',weights_only=False,pickle_module=pm); s=s.get('state_dict',s)
    torch.save({k.removeprefix('module.'):v for k,v in s.items()},p.replace('.pt','_s.pt')); print(p,len(s))
