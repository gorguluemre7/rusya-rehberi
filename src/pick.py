import json,os,shutil,glob
W=json.load(open('/tmp/w/mine.json'));FN=json.load(open('/tmp/w/fnl.json'))
M=dict(aziz_vasil=[0,1,2,3,4,13,46,24,9,19],kurtarici_isa=[0,1,2,6],kazan=[0,1],kislik_saray=[0,1,2,3,4,7,10,11,14,16,18,21,23,27,28,34,35,42,45,57,65,76],
petropavlovsk=[0,1,2,3,4,6,7,8,10,11,12,13,15,17,18,19,20,21,22,23,24,25,26,28,29,30,31,34,36,38,40,41,42,43,44,46,47,48,51,55,59,60,61,64,66,71,72,73],
kunstkamera=[8,47,67],peterhof=[0,1,2,8,10,12,14,17,18,22,30,40,43,46,47,48,49,50,52,56,58,60,63,64,65,76],katerina=[0,1,2,3,6,7,9,10,12,15,16,20,24,29,44,52,60,63],bolsoy=[0,2,12,13,19,28,42])
F=dict(aziz_vasil=[7,8,12,14,21,22],kunstkamera=[76,78,81,85,86,88],aurora=[4,5],peterhof=[91,92,93,95,96,97,99,100],kislik_saray=[101,104,105,108,109,111,115,116,118,120,121,122,123,124,126,128,129,130,134,136,139,140,141,146],katerina=[36,40,41,44,47,53,54,58,61,64,66,68,69,71,72,74],bolsoy=[26,27,29,31,32,33,34])
D='/tmp/gld/imgm';shutil.rmtree(D,ignore_errors=True)
def c(k,p): os.makedirs(f'{D}/{k}',exist_ok=True);shutil.copy(p,f'{D}/{k}/{os.path.basename(p)}')
for k,v in M.items():
    for i in v: c(k,'/tmp/gld/mine/'+W[k][i])
for k,v in F.items():
    for i in v: c(k,FN[i])
for p in glob.glob('/tmp/gld/mine/kazc/*.jpg'): c('kazan_moskova',p)
import csv
ids={os.path.basename(p)[:-4] for p in glob.glob(D+'/*/*.jpg')};A=json.load(open('/tmp/gld/attr.json'))
for l in open('/tmp/gld/attr.csv',encoding='utf8'):
    if l[:16] in ids and l[:16] not in A: r=next(csv.reader([l]));A[r[0]]=r[1:]
json.dump(A,open('/tmp/gld/attr.json','w'))
for k in sorted(os.listdir(D)): print(k,len(os.listdir(f'{D}/{k}')),len({A[f[:-4]][1] for f in os.listdir(f'{D}/{k}')}),end=' | ')
