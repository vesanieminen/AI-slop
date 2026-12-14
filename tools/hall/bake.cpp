// Offline lighting for the static hall. Build with Embree 4 and OpenMP.
#include <embree4/rtcore.h>
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <cassert>
using namespace std;
struct Vec {
 float x,y,z;
 Vec operator+(Vec b)const{return {x+b.x,y+b.y,z+b.z};}
 Vec operator-(Vec b)const{return {x-b.x,y-b.y,z-b.z};}
 Vec operator*(float f)const{return {x*f,y*f,z*f};}
 Vec operator*(Vec b)const{return {x*b.x,y*b.y,z*b.z};}
 float dot(Vec b)const{return x*b.x+y*b.y+z*b.z;}
 Vec cross(Vec b)const{return {y*b.z-z*b.y, z*b.x-x*b.z,x*b.y-y*b.x};}
 Vec unit()const{return *this*(1.f/sqrtf(max(1.e-12f,dot(*this))));}
};
using byte_t=uint8_t;
struct Vertex {
 Vec p;
 int8_t n[3];
 byte_t c[3], metal, rough, type, emission;
 uint16_t u,v,lu,lv;
 byte_t atlas,pad;
 Vec normal()const{return Vec{float(n[0]),float(n[1]),float(n[2])}.unit();}
 Vec color()const{return Vec{float(c[0]),float(c[1]),float(c[2])}*(1.f/255);}
};
static_assert(sizeof(Vertex)==32);
struct Chart { unsigned start,w,h; };
RTCScene scene;
vector<Vertex> vertices;
vector<unsigned> indices;
const Vec sun=Vec{-1,.437,-.68}.unit();
const float pi=3.14159265f;
struct Ray {
 RTCRayHit r{};
 Ray(Vec p, Vec d, float maxT=100){
  r.ray.org_x=p.x; r.ray.org_y=p.y; r.ray.org_z=p.z;
  r.ray.dir_x=d.x;r.ray.dir_y=d.y;r.ray.dir_z=d.z;
  r.ray.tnear=.001f;r.ray.tfar=maxT;r.ray.mask=~0u;
  r.hit.geomID=RTC_INVALID_GEOMETRY_ID;
 }
 bool hit(){rtcIntersect1(scene,&r); return r.hit.geomID!=RTC_INVALID_GEOMETRY_ID;}
 Vec normal(){return Vec{r.hit.Ng_x,r.hit.Ng_y,r.hit.Ng_z}.unit();}
 float t(){return r.ray.tfar;}
 bool clear(){rtcOccluded1(scene,&r.ray);return t()>0;}
};
float sat(float v){return min(1.f,max(0.f,v));}
uint8_t pack(float f){return int(sat(f)*255+.5f);}
struct Pixel{
 uint8_t r,g,b;
 void set(Vec v){r=pack(v.x);g=pack(v.y);b=pack(v.z);}
 Vec get(){return Vec{float(r),float(g),float(b)}*(1.f/255);}
};
unsigned hash32(unsigned x){
 x^=x>>16; x*=0x7feb352d; x^=x>>15; x*=0x846ca68b; x^=x>>16; return x;
}
int samples=32;
// R: hemispherical ambient and sky, G: disk visibility, B: diffuse sun bounce.
Vec lighting(Vec p, Vec n,unsigned seed,int count){
 Vec t=n.cross(fabs(n.y)>.9f?Vec{1,0,0}:Vec{0,1,0}).unit(),b=t.cross(n);
 p=p+n*.003f;
 float sky=0,direct=0,bounce=0;
 float angle=hash32(seed)*1.462918e-9f;
 for(int k=0;k<count;k++){
  float u=(k+.5f)/count, a=angle+k*2.39996323f;
  float x=sqrtf(u)*cosf(a), y=sqrtf(u)*sinf(a);
  Vec d=t*x+b*y+n*sqrtf(1-u);
  Ray r(p,d);
  if(!r.hit()){sky+=1.f;}
  else{
   float dist=r.t();
   sky+=.46f*dist/(dist+.82f);
   Vec g=r.normal();
   float f=g.dot(sun);
   if(f>0 && g.dot(d)<0 && Ray(p+d*dist+g*.002f,sun).clear())
      bounce+=f*2.4f;
  }
  if(n.dot(sun)>-.1f && Ray(p,sun+Vec{.437f*y-.68f*x,y,x}*.009f).clear())direct++;
 }
 return Vec{sky,direct,bounce}*(1.f/count);
}
void writeImage(const char *file, int w,int h, const Pixel* data){
 FILE*f=fopen(file,"wb");fprintf(f,"P6\n%d %d\n255\n",w,h);
 fwrite(data,3,w*h,f);fclose(f);
}
void environment(){
 const int w=1024,h=w/2;
 vector<Pixel> env(w*h);
 // Linear radiance compressed to sqrt(RGB/8). Multiple exposures are retained
 // for the sharp, overbright reflections in the rolled stainless steel.
 #pragma omp parallel for schedule(dynamic)
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
  float a=2*pi*((i+.5f)/w-.5f),b=pi*(.5f-(j+.5f)/h);
  Vec d={cosf(b)*cosf(a),sinf(b),cosf(b)*sinf(a)}, p={1,1.9f,2}, col;
  Ray ray(p,d);
  if(ray.hit()){
   Vec n=ray.normal();
   Vec pos=p+d*ray.t();
   auto &v=vertices[indices[ray.r.hit.primID*3]];
   Vec oc=lighting(pos,n,i+j*w,6), base=v.color();
   col=base*base*(Vec{.77f,1.1f,1.5f}*oc.x+Vec{1,.79f,.49f}*(6*oc.y*sat(n.dot(sun))+oc.z)+Vec{1,1,1}*(v.emission/16.f));
  } else col=Vec{1,.94f,.87f}*(d.x<0?6:3);
  env[j*w+i].set({sqrtf(col.x/8),sqrtf(col.y/8),sqrtf(col.z/8)});
 }
 writeImage("reflections.ppm",w,h,env.data());
 // Orthographic depth in the sun basis for volumetric shafts, in metres along X.
 vector<Pixel> depth(w*w);
 #pragma omp parallel for
 for(int j=0;j<w;j++)for(int i=0;i<w;i++){
  Vec p={-13,(j+.5f)/w*28-9+13*.437f, (i+.5f)/w*54-27-13*.68f};
  Ray ray(p,sun*-1);
  float x=ray.hit()?p.x-ray.t()*sun.x:13;
  auto &out=depth[j*w+i];
  out.r=out.g=out.b=pack((x+13)/26);
 }
 writeImage("depth.ppm",w,w,depth.data());
}
int main(int argc,char**argv){
 if(argc>1)samples=atoi(argv[1]);
 FILE*f=fopen("hall.raw","rb");
 unsigned header[4];fread(header,4,4,f);
 vertices.resize(header[0]);fread(vertices.data(),32,header[0],f);
 vector<unsigned> all(header[1]);fread(all.data(),4,all.size(),f);
 vector<Chart> charts(header[2]);fread(charts.data(),12,charts.size(),f);
 fclose(f);
 for(size_t i=0;i<all.size();i+=3){
  int type=vertices[all[i]].type;
  if(type==2||type==5)continue; // glass and printed decals
  indices.insert(indices.end(),all.begin()+i,all.begin()+i+3);
 }
 auto device=rtcNewDevice(nullptr);
 scene=rtcNewScene(device);auto geometry=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
 rtcSetSharedGeometryBuffer(geometry,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,vertices.data(),0,32,vertices.size());
 rtcSetSharedGeometryBuffer(geometry,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,indices.data(),0,12,indices.size()/3);
 rtcCommitGeometry(geometry);rtcAttachGeometry(scene,geometry);rtcReleaseGeometry(geometry);rtcCommitScene(scene);
 const int W=2048;
 int H=0;
 int heights[W]={};
 struct Tile {int x,y; Chart c;};
 vector<Tile> tiles;
 for(auto q:charts){
   int best=0, y=100000;
   const int width=q.w+2;
   for(int i=0;i<=W-width;){
    int highest=-1,next=i+1;
    for(int j=i;j<i+width;j++){
     if(heights[j]>=highest){highest=heights[j];next=j+1;}
    }
    if(highest<y){best=i;y=highest;}
    i=next;
   }
   tiles.push_back({best+1,y+1,q});
   for(int i=best;i<best+width;i++) heights[i]=y+q.h+2;
   H=max(H,y+int(q.h)+2);
 }
 fprintf(stderr,"Light atlas %d x %d at %d samples\n",W,H,samples);
 vector<Pixel> atlas(W*H);
 for(auto tile:tiles){
  auto q=tile.c;
  int w=q.w,h=q.h,offset=tile.x+tile.y*W;
  auto *v=vertices.data()+q.start;
  Vec p=v[0].p,du=v[1].p-p,dv=v[2].p-p,n=v[0].normal();
  for(int k=0;k<4;k++){
   v[k].lu=round((tile.x+.5f+(k%2)*(w-1))*65535/W);
   v[k].lv=round((tile.y+.5f+(k/2)*(h-1))*65535/H);
   v[k].atlas=255;
  }
  #pragma omp parallel for if(w*h>500)
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){
   Vec point=p+du*(clamp(float(i),.06f,w-1.06f)/(w-1))+dv*(clamp(float(j),.06f,h-1.06f)/(h-1));
   int index=offset+i+W*j;
   atlas[index].set(lighting(point,n,index,samples));
  }
  // Dilate one texel at chart boundaries before bilinear sampling.
  for(int j=-1;j<=h;j++)for(int i=-1;i<=w;i++)
   if(i<0||j<0||i==w||j==h)atlas[offset+i+j*W]=atlas[offset+clamp(i,0,w-1)+clamp(j,0,h-1)*W];
 }
 writeImage("light.ppm",W,H,atlas.data());
 #pragma omp parallel for schedule(dynamic,512)
 for(size_t i=0;i<vertices.size();i++){
  auto &v=vertices[i];if(v.atlas)continue;
  Vec l=lighting(v.p,v.normal(),i,samples);
  v.lu=pack(l.x)+256*pack(l.y);v.lv=pack(l.z);
 }
 f=fopen("mesh","wb");
 fwrite(header,4,4,f);fwrite(vertices.data(),32,vertices.size(),f);fwrite(all.data(),4,all.size(),f);fclose(f);
 environment();
 rtcReleaseScene(scene);rtcReleaseDevice(device);
}
