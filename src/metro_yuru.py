# Walking distance on real streets from each guide place to the metro stations around it: python3 metro_yuru.py M|P segments.parquet...
# Public places only. Segments: Overture transportation/segment rows (OpenStreetMap, ODbL) for the city. Writes metro_yuru.json, yenile.py puts it into the guide.
import sys,json,os
from rota import Net,GIRIS,dist
HERE=os.path.dirname(os.path.abspath(__file__));OUT=HERE+'/metro_yuru.json'
# visitors enter the Kremlin grounds through the Kutafya tower, whatever gate is nearest on the map
KUTAFYA=(55.75224,37.61262)
KAPI={**GIRIS,**{k:KUTAFYA for k in('car_cani','car_topu','ivan_cani','katedral_meydani','buyuk_kremlin')}}
REACH,TAKE=3000,6 # metres in a straight line; stations kept per place
def main(city,files):
    D=json.load(open(HERE+'/../docs/guide.json'));S=D['metro'][city]['s'];net=Net(files);out={}
    for p in D['sights']+D['yerler']:
        if p['city']!=city:continue
        at=KAPI.get(p['id'],(p['lat'],p['lon']))
        near=sorted((dist(at,(s[2],s[3])),i) for i,s in enumerate(S) if s[5] and not s[6]);got=[]
        for d,i in near[:TAKE]:
            if d>REACH:continue
            r=net.route((S[i][2],S[i][3]),at)
            if not r:continue
            m=sum(dist(a,b) for q,_ in r for a,b in zip(q,q[1:]));q0,q1=r[0][0][0],r[-1][0][-1]
            got.append([S[i][0],S[i][4],round(m+dist(q0,(S[i][2],S[i][3]))+dist(q1,at),-1)])
        out[p['id']]=sorted(([a,b,int(m)] for a,b,m in got),key=lambda x:x[2])
    old=json.load(open(OUT)) if os.path.exists(OUT) else {};old.update(out)
    json.dump(old,open(OUT,'w'),ensure_ascii=False,indent=0,separators=(',',':'),sort_keys=True)
if __name__=='__main__':main(sys.argv[1],sys.argv[2:])
