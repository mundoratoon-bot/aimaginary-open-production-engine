import duckdb,numpy as np,json,math,io,urllib.request,os
from shapely import wkb
from shapely.geometry import box
import shapely, mapbox_earcut as ec
from PIL import Image,ImageDraw
from scipy import ndimage as nd
LON0,LAT0=-82.3585,23.1405; MX=111320*math.cos(math.radians(LAT0)); MZ=110605
X0,X1,N0,N1=-7000,3700,-4300,3100
def P(c): c=np.asarray(c)[:,:2]; return np.stack([(c[:,0]-LON0)*MX,(c[:,1]-LAT0)*MZ],1)
os.makedirs('film/data',exist_ok=True)
con=duckdb.connect()
def q(s):
    return con.sql(s).fetchall()
g=lambda b: wkb.loads(bytes(b))
# ---- raster
R=4096; sx=R/(X1-X0); sy=R/(N1-N0)
def px(c): p=P(c); return [((a-X0)*sx,(N1-b)*sy) for a,b in p]
def polys(o):
    if o.geom_type=='Polygon': return [o]
    if hasattr(o,'geoms'): return [p for k in o.geoms for p in polys(k)]
    return []
def draw(img,o,v):
    d=ImageDraw.Draw(img)
    for p in polys(o):
        d.polygon(px(p.exterior.coords),fill=v)
        for h in p.interiors: d.polygon(px(h.coords),fill=0)
water=Image.new('L',(R,R),0)
bb=box(-82.44,23.09,-82.31,23.18)
for b,sub in q("select geometry,subtype from 'osm/water.parquet' where subtype in ('ocean','canal','river','water','reservoir','pond','lake')"):
    o=g(b)
    if polys(o):
        w=Image.new('L',(R,R),0); draw(w,shapely.make_valid(o).intersection(bb),255); water=Image.fromarray(np.maximum(np.asarray(water),np.asarray(w)))
green=Image.new('L',(R,R),0)
for b,cl in q("select geometry,class from 'osm/land_use.parquet' where subtype in ('park','protected','recreation','golf','horticulture','cemetery') or class in ('grass','park')"):
    draw(green,g(b),255)
for b, in q("select geometry from 'osm/land.parquet' where subtype in ('forest','shrub','grass','wetland')"): draw(green,g(b),255)
W=np.asarray(water)/255.; G=np.asarray(green)/255.*(1-W)
print('water frac',W.mean(),'green',G.mean())
# ---- terrain (terrarium z13)
z=13;n=2**z
def tile(lon,lat): return ((lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
lonA,lonB=LON0+X0/MX,LON0+X1/MX; latA,latB=LAT0+N0/MZ,LAT0+N1/MZ
tx0,ty1=map(int,tile(lonA,latA)); tx1,ty0=map(int,tile(lonB,latB))
M=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for tx in range(tx0,tx1+1):
    for ty in range(ty0,ty1+1):
        d=urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{tx}/{ty}.png').read()
        a=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(float)
        M[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
T=1024
gx=np.linspace(X0,X1,T);gn=np.linspace(N1,N0,T)
cx=[(tile(LON0+x/MX,LAT0)[0]-tx0)*256 for x in gx]; cy=[(tile(LON0,LAT0+k/MZ)[1]-ty0)*256 for k in gn]
YY,XX=np.meshgrid(cy,cx,indexing='ij')
H=nd.map_coordinates(M,[YY,XX],order=1,mode='nearest'); print('elev',H.min(),H.max())
low=nd.gaussian_filter(nd.percentile_filter(H,15,size=11),4)   # drop the skyline that SRTM sees as hills
hill=np.clip((low-28)/25,0,1); H2=low*(1-hill)+nd.gaussian_filter(H,1.5)*hill
Wl=nd.zoom(W,T/R,order=1); d=nd.distance_transform_edt(Wl<.5)*(X1-X0)/T
H2=np.where(Wl>.5,0,np.maximum(H2,3.0)*np.clip(d/70,0,1)+np.minimum(d/12,1)*2.2*(1-np.clip(d/70,0,1)))
H2=nd.gaussian_filter(H2,.7) #MALFLAT
im_=Image.new('L',(T,T),0);dr_=ImageDraw.Draw(im_)
for b,cl,nm in q("select geometry,class,names.primary from 'osm/segment.parquet' where class='trunk'"):
    if 'Malec' in (nm or ''):
        c_=P(g(b).coords)
        if -1700<c_[:,0].mean()<-60: dr_.line([((x-X0)/(X1-X0)*(T-1),(N1-k)/(N1-N0)*(T-1)) for x,k in c_],fill=255,width=2)
dd=nd.distance_transform_edt(np.asarray(im_)<128)*9.; k_=np.clip((62-dd)/28,0,1)*(Wl<.5)
H2=H2*(1-k_)+3.4*k_
H2.astype('<f4').tofile('film/data/terrain.bin')
def hgt(x,k):
    return nd.map_coordinates(H2,[np.atleast_1d((N1-np.asarray(k))/(N1-N0)*(T-1)),np.atleast_1d((np.asarray(x)-X0)/(X1-X0)*(T-1))],order=1,mode='nearest')
# ---- buildings
parts={}
for b,bid,h,f,mh in q("select geometry,building_id,height,num_floors,min_height from 'osm/building_part.parquet'"): parts.setdefault(bid,[]).append((g(b),h,f,mh or 0))
SKIP=[(-79.51840,8.98286),(-79.50698,8.97547)]     # F&F, JW : hand-built
rows=[];st=dict(real_h=0,floors=0,est=0)
rng=np.random.default_rng(7); foot={}
for b,i,h,f,name,cl in q("select geometry,id,height,num_floors,names.primary,class from 'osm/building.parquet'"):
    o=g(b); c=o.centroid
    if name in('Capitolio Nacional','Faro Castillo del Morro','Castillo de los Tres Reyes del Morro','Gran Teatro de La Habana','Edificio FOCSA','Hotel Nacional de Cuba'): foot[name]=[P(p.exterior.coords).tolist() for p in polys(o)]; 
    if name=='Faro Castillo del Morro': continue
    if 'Punta' in (name or '') and 'astillo' in name: h=7.
    if 'Tres Reyes' in (name or ''): h=max(6.,20.5-float(hgt(*P([[o.centroid.x,o.centroid.y]])[0])[0]))
    ar=o.area*MX*MZ
    if h: st['real_h']+=1; H_=h
    elif f: st['floors']+=1; H_=f*3.35+1
    else:
        st['est']+=1; xy=P([[c.x,c.y]])[0]; old=-2600<xy[0]<1100 and -1500<xy[1]<700
        H_=float(np.clip((8.5+rng.random()*6+math.sqrt(ar)*.10) if old and ar>45 else 3.4+rng.random()*3+math.sqrt(ar)*.09,3.4,19 if old else 14))
    ps=parts.get(i)
    if ps and sum(p[0].area for p in ps)>.6*o.area:
        for po,ph,pf,mh in ps: rows.append((po,ph or (pf*3.35+1 if pf else H_),mh,ar))
    else: rows.append((o,H_,0,ar))
print('buildings',st,len(rows)); json.dump(dict(st,total=sum(st.values())),open('film/data/stats.json','w')); json.dump(foot,open('film/data/foot.json','w'))
CELL=900; cells={}; RF=[]
for o,h,mh,ar in rows:
    for p in polys(o):
        c=P([[p.centroid.x,p.centroid.y]])[0]
        if not(X0<c[0]<X1 and N0<c[1]<N1): continue
        cells.setdefault((int((c[0]-X0)//CELL),int((c[1]-N0)//CELL)),[]).append((p,h,mh,c,ar))
V=[];I=[];meta=[];vo=0;io_=0
for key,L in cells.items():
    v0=vo;i0=io_;cv=[];ci=[];mx=0
    for p,h,mh,c,ar in L:
        p=shapely.geometry.polygon.orient(p,1.0); base=float(hgt(c[0],c[1])[0]); seed=rng.random(); mx=max(mx,base+h)
        for _ in range(0 if ar<90 else min(9,int(1+ar/(150 if h>22 else 420)))):
            b=p.bounds; qx,qy=b[0]+rng.random()*(b[2]-b[0]),b[1]+rng.random()*(b[3]-b[1])
            if p.buffer(-1.5e-5).contains(shapely.Point(qx,qy)): w=P([[qx,qy]])[0]; RF.append([w[0],base+h,-w[1],(1.0+rng.random()*(2.4 if h>22 else .9)),rng.random()])
        rings=[P(p.exterior.coords)[:-1]]+[P(r.coords)[:-1] for r in p.interiors]
        for r in rings:
            u=0
            for k in range(len(r)):
                a,bq=r[k],r[(k+1)%len(r)]; l=float(np.hypot(*(bq-a)))
                if l<.05: continue
                j=vo-v0+len(cv)
                y0=base+mh-(3 if mh==0 else 0); y1=base+h
                cv+=[[a[0],y0,-a[1],u,y0-base,seed,h],[bq[0],y0,-bq[1],u+l,y0-base,seed,h],[bq[0],y1,-bq[1],u+l,h,seed,h],[a[0],y1,-a[1],u,h,seed,h]]
                ci+=[j,j+1,j+2,j,j+2,j+3]; u+=l
        pts=np.concatenate(rings); ends=np.cumsum([len(r) for r in rings]).astype(np.uint32)
        try: t=ec.triangulate_float64(pts,ends)
        except Exception: continue
        j=len(cv); cv+=[[a[0],base+h,-a[1],-1,h,seed,h] for a in pts]; t=np.asarray(t).reshape(-1,3); ci+=(t+j).ravel().tolist()
    cv=np.array(cv,'<f4');ci=np.array(ci,'<u4');V.append(cv);I.append(ci)
    meta.append([v0,len(cv),i0,len(ci),float(mx)]);vo+=len(cv);io_+=len(ci)
np.concatenate(V).tofile('film/data/bv.bin');np.concatenate(I).tofile('film/data/bi.bin');json.dump(meta,open('film/data/bm.json','w'));print('verts',vo,'tris',io_//3,'cells',len(meta))
np.array(RF,'<f4').tofile('film/data/roof.bin');print('roof items',len(RF))
# ---- roads
WID=dict(motorway=15,trunk=13,primary=12,secondary=10,tertiary=8,residential=6.5,unclassified=6.5,living_street=5,service=4,pedestrian=5)
rv=[];ri=[];lamps=[];paths=[];bridge=[]
lm=np.zeros((R,R),'f4')
for b,cl,name,fl in q("select geometry,class,names.primary,road_flags from 'osm/segment.parquet' where subtype='road'"):
    if cl not in WID: continue
    o=g(b); c=P(o.coords); L=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]
    if L[-1]<4: continue
    if name=='Puente de las Américas': bridge.append(c.tolist()); continue
    m=max(2,int(L[-1]/14)+1); s=np.linspace(0,L[-1],m); x=np.interp(s,L,c[:,0]);k=np.interp(s,L,c[:,1])
    br=np.zeros(m)
    for f in (fl or []):
        if 'is_bridge' in (f['values'] or []) :
            a,e=(f['between'] or [0,1]); ss=s/L[-1]; br=np.maximum(br,np.clip(np.minimum((ss-a),(e-ss))*L[-1]/60+ (0 if (a>0 or e<1) else .6),0,1))
        if 'is_tunnel' in (f['values'] or []): br=None;break
    if br is None: continue
    y=hgt(x,k); wet=nd.map_coordinates(W,[(N1-k)*sy,(x-X0)*sx],order=1,mode='nearest')
    y=np.where(wet>.4,6.5,y)+.35+br*6*(wet<.4)
    if m>4: y=nd.gaussian_filter1d(y,1.2,mode='nearest')
    dx=np.gradient(x);dk=np.gradient(k);q_=np.hypot(dx,dk)+1e-6;nx,nk=-dk/q_,dx/q_
    w=WID[cl]/2; w=9.7 if ('Malec' in (name or '') and cl=='trunk' and -1700<x.mean()<700) else w; j=len(rv); lift={'service':0,'residential':.04}.get(cl,.1)
    for t in range(m):
        for sd in(-1,1): rv.append([x[t]+nx[t]*w*sd,y[t]+lift,-(k[t]+nk[t]*w*sd),sd,s[t],w*2,1. if (wet[t]>.4 or br[t]>.3) else 0])
        if t<m-1: a=j+2*t; ri+=[a,a+1,a+3,a,a+3,a+2]
    major=w>=5
    step=34 if major else 42
    if cl!='service':
        for sd,dd in enumerate(np.arange(step/2,L[-1],step)):
            i=np.searchsorted(s,dd)-1; r=(dd-s[i])/(s[i+1]-s[i]); side=1 if sd%2 else -1
            lamps.append([x[i]*(1-r)+x[i+1]*r+nx[i]*(w+.6)*side, y[i]+(9.5 if major else 7), -(k[i]*(1-r)+k[i+1]*r+nk[i]*(w+.6)*side), 1. if major else .55, nx[i]*-side, nk[i]*side])
    if major: paths.append([cl,name or '',np.round(np.stack([x,y,-k],1),2).tolist()])
np.array(rv,'<f4').tofile('film/data/rv.bin');np.array(ri,'<u4').tofile('film/data/ri.bin');np.array(lamps,'<f4').tofile('film/data/lamps.bin');json.dump(paths,open('film/data/paths.json','w'));json.dump(bridge,open('film/data/bridge.json','w'))
A=np.array(lamps); np.add.at(lm,(np.clip((N1+A[:,2])*sy,0,R-1).astype(int),np.clip((A[:,0]-X0)*sx,0,R-1).astype(int)),A[:,3])
near=nd.gaussian_filter(lm,2.2)*22; far=nd.gaussian_filter(lm,14)*150
print('lamps',len(A),'near',np.percentile(near,99.5),'far',np.percentile(far,99.5))
sat=lambda a:(np.clip(a,0,1)*255).astype('u1')
Image.fromarray(np.dstack([sat(nd.gaussian_filter(W,.8)),sat(G),sat(near*.5)])).save('film/data/mask.png')
Image.fromarray(np.dstack([sat(near*.5),sat(G),sat(W)])).resize((1400,1320)).save('map.png')
json.dump(dict(X0=X0,X1=X1,N0=N0,N1=N1,T=T),open('film/data/ext.json','w'))
