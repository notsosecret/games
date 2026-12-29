import json,math,os,subprocess,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from shapely.geometry import shape,box,Point
from shapely import affinity
L0,L1,B0,B1=-98.,-57.5,7.5,31.5
KX,KZ=57.,60.; PX=2.0
W=int((L1-L0)*KX/PX);H=int((B1-B0)*KZ/PX);print(W,H)
Z=6;n=2**Z
def tx(l):return (l+180)/360*n
def ty(b):return (1-math.asinh(math.tan(math.radians(b)))/math.pi)/2*n
x0,x1,y0,y1=int(tx(L0)),int(tx(L1)),int(ty(B1)),int(ty(B0))
mos=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    f=f't/{x}_{y}.png'
    if not os.path.exists(f):subprocess.run(['curl','-sSf','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'],check=True)
    a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
    mos[(y-y0)*256:(y-y0)*256+256,(x-x0)*256:(x-x0)*256+256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
def elev(lon,lat):
  X=((lon+180)/360*n-x0)*256-.5
  Y=((1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-y0)*256-.5
  return nd.map_coordinates(mos,[Y,X],order=1,mode='nearest')
S=4 # supersample
lon=L0+(np.arange(W)+.5)*PX/KX; lat=B1-(np.arange(H)+.5)*PX/KZ
LON,LAT=np.meshgrid(lon,lat)
E=elev(LON,LAT)
im=Image.new('L',(W*S,H*S),0);d=ImageDraw.Draw(im)
bb=box(L0-3,B0-3,L1+3,B1+3)
PORTS=json.load(open('ports.json'))
pp=[Point(p[2],p[1]) for p in PORTS]
def draw(p,v=255):
  P=lambda c:[((x-L0)*KX/PX*S,(B1-y)*KZ/PX*S) for x,y in c]
  d.polygon(P(p.exterior.coords),fill=v)
  for i in p.interiors:
    from shapely.geometry import Polygon
    if Polygon(i).area>.02:d.polygon(P(i.coords),fill=0)
polys=[]
for f in ['ne_10m_land','ne_10m_minor_islands']:
  for ft in json.load(open(f'../ne/{f}.geojson'))['features']:
    g=shape(ft['geometry']).buffer(0)
    if not g.intersects(bb):continue
    g=g.intersection(bb)
    polys+=[p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon']
small=[]
for p in polys:
  if p.area>.35: draw(p);continue
  port=any(p.distance(q)<.12 for q in pp)
  if p.area<.0025 and not port:continue
  small.append((p,port))
for p,port in sorted(small,key=lambda t:-t[0].area):
  want=.1 if port else .02
  s=min(3.2 if port else 2,max(1,math.sqrt(want/p.area)))
  # islands near a big coast stay as they are
  q=affinity.scale(p,s,s) if s>1 else p
  draw(q)
  if s>1:
    c=p.centroid;b=q.bounds
    m=(LON>b[0]-.1)&(LON<b[2]+.1)&(LAT>b[1]-.1)&(LAT<b[3]+.1)
    e=elev(c.x+(LON[m]-c.x)/s,c.y+(LAT[m]-c.y)/s); o=E[m]; E[m]=np.where(e>0,np.maximum(e,o),o)
hi=np.asarray(im)>127
sd=nd.distance_transform_edt(hi)-nd.distance_transform_edt(~hi)  # + land
sd=sd*PX/S
sd=nd.gaussian_filter(sd,S*.55).reshape(H,S,W,S).mean((1,3))
land=np.clip(nd.gaussian_filter(np.maximum(E,0),.8)/5500,0,1)**.5
dep=np.clip(-nd.gaussian_filter(np.where(sd>0,-5,np.minimum(E,-1)),1.0)/5000,0,1)**.4
R=np.clip(128+sd*5,0,255).astype(np.uint8)  # 0.2 units a step, +-25
G=(np.where(sd>-3,land,0)*255).astype(np.uint8);B=(dep*255).astype(np.uint8)
Image.fromarray(np.vstack([R,G,B]),'L').save('map.png',optimize=True)
Image.fromarray(np.dstack([R,G,B])).save('prev.png')
# reachability + port sites
nav=sd<-4; lab,_=nd.label(nav); main=lab[int((B1-15)*KZ/PX),int((-75-L0)*KX/PX)]
gy,gx=np.gradient(nd.gaussian_filter(sd,1.5))
for p in PORTS:
  x=(p[2]-L0)*KX/PX;y=(B1-p[1])*KZ/PX
  yy,xx=np.mgrid[0:H,0:W]; dd=np.hypot(xx-x,yy-y)+np.where((lab==main)&(sd>-6),0,1e6); j,i=np.unravel_index(dd.argmin(),dd.shape)
  print(p[0],'moved',round(dd.min()*PX,1),'land h',G[max(0,j-4):j+5,max(0,i-4):i+5].max())
