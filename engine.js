/* =====================================================================
   محرك NEURAX — كل المعالجة على كارت الشاشة (WebGL2) داخل جهازك
   ===================================================================== */
const GL = (() => {
  let canvas, gl, half = false, maxTex = 4096;
  const progs = new Map();
  let pool = [];
  const api = { onRestore: null };

  const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}`;
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
`;

  /* ---------- رفع الدقة: مرشحات منفصلة على محورين ---------- */
  const FS_SEP = HEAD + `
uniform sampler2D uSrc; uniform int uAxis, uKernel, uCross; uniform float uScale, uStart, uSrcOff, uAR;
float sinc(float x){ if(abs(x)<1e-5) return 1.0; x*=3.14159265358979; return sin(x)/x; }
float K(float x){ x=abs(x);
  if(uKernel==0) return x<3.0 ? sinc(x)*sinc(x/3.0) : 0.0;
  if(uKernel==1) return x<1.0 ? (1.5*x-2.5)*x*x+1.0 : (x<2.0 ? ((-0.5*x+2.5)*x-4.0)*x+2.0 : 0.0);
  if(uKernel==2) return x<1.0 ? (7.0*x*x*x-12.0*x*x+16.0/3.0)/6.0 : (x<2.0 ? (-7.0/3.0*x*x*x+12.0*x*x-20.0*x+32.0/3.0)/6.0 : 0.0);
  return max(1.0-x,0.0);
}
ivec2 sz; int other;
vec4 F(int i){ int n = uAxis==0 ? sz.x : sz.y; i=clamp(i,0,n-1); return texelFetch(uSrc, uAxis==0 ? ivec2(i,other) : ivec2(other,i), 0); }
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy); sz=textureSize(uSrc,0);
  int along = uAxis==0 ? fc.x : fc.y;
  other = clamp((uAxis==0 ? fc.y : fc.x)+uCross, 0, (uAxis==0 ? sz.y : sz.x)-1);
  float center=(uStart+float(along)+0.5)*uScale-0.5-uSrcOff;
  if(uKernel==4){ o=F(int(floor(center+0.5))); return; }
  float sup = uKernel==0 ? 3.0 : (uKernel==3 ? 1.0 : 2.0);
  float fs=max(uScale,1.0), r=sup*fs;
  vec4 acc=vec4(0.0); float ws=0.0;
  int a=int(ceil(center-r)), b=int(floor(center+r));
  for(int i=a;i<=b;i++){ float w=K((float(i)-center)/fs); acc+=w*F(i); ws+=w; }
  vec4 res=acc/ws;
  if(uScale<1.0){ int k=int(floor(center)); vec4 p=F(k), q=F(k+1); res=mix(res, clamp(res,min(p,q),max(p,q)), uAR); }
  o=res;
}`;

  /* ---------- رفع الدقة: NEURAX Edge — يتبع اتجاه الحواف ---------- */
  const FS_EDGE = HEAD + `
uniform sampler2D uSrc; uniform vec2 uScale, uStart, uSrcOff; uniform float uAR;
float sinc(float x){ if(abs(x)<1e-5) return 1.0; x*=3.14159265358979; return sin(x)/x; }
vec4 cubic(float t){ return vec4(((-0.5*t+1.0)*t-0.5)*t, (1.5*t-2.5)*t*t+1.0, ((-1.5*t+2.0)*t+0.5)*t, (0.5*t-0.5)*t*t); }
void main(){
  vec2 p=(uStart+gl_FragCoord.xy)*uScale-0.5-uSrcOff;
  ivec2 b=ivec2(floor(p)); vec2 f=p-vec2(b); ivec2 m=textureSize(uSrc,0)-1;
  vec4 s[16]; float L[16];
  for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec4 t=texelFetch(uSrc,clamp(b+ivec2(i-1,j-1),ivec2(0),m),0); s[j*4+i]=t; L[j*4+i]=dot(t.rgb,vec3(0.299,0.587,0.114)); }
  float xx=0.0,xy=0.0,yy=0.0;
  for(int j=1;j<3;j++) for(int i=1;i<3;i++){
    float w=(i==1?1.0-f.x:f.x)*(j==1?1.0-f.y:f.y); int k=j*4+i;
    float gx=L[k+1]-L[k-1], gy=L[k+4]-L[k-4];
    xx+=w*gx*gx; xy+=w*gx*gy; yy+=w*gy*gy;
  }
  float tr=xx+yy;
  /* المساحات الناعمة: تكعيبي يعيد التدرجات بدون خطوط. الحواف: نواة تتبع اتجاه الحافة */
  vec4 wx=cubic(f.x), wy=cubic(f.y), res=vec4(0.0);
  for(int j=0;j<4;j++) for(int i=0;i<4;i++) res+=wx[i]*wy[j]*s[j*4+i];
  float edge=smoothstep(0.002,0.02,tr);
  if(edge>0.0){
    float th=0.5*atan(2.0*xy, xx-yy+1e-9);
    vec2 n=vec2(cos(th),sin(th)), t=vec2(-n.y,n.x);
    float A=sqrt((xx-yy)*(xx-yy)+4.0*xy*xy)/max(tr,1e-7);
    vec4 acc=vec4(0.0); float ws=0.0;
    for(int j=0;j<4;j++) for(int i=0;i<4;i++){
      vec2 d=vec2(float(i-1),float(j-1))-f;
      float u=dot(d,t)*(1.0-0.34*A), v=dot(d,n)*(1.0+0.16*A), r=sqrt(u*u+v*v);
      float w = r<2.0 ? sinc(r)*sinc(r*0.5) : 0.0;
      w*=clamp(4.0*(2.0-abs(d.x)),0.0,1.0)*clamp(4.0*(2.0-abs(d.y)),0.0,1.0);   /* تنتهي النواة بنعومة داخل النافذة */
      acc+=w*s[j*4+i]; ws+=w;
    }
    res=mix(res, acc/ws, edge);
  }
  vec4 mn=min(min(s[5],s[6]),min(s[9],s[10])), mx=max(max(s[5],s[6]),max(s[9],s[10]));
  o=mix(res, clamp(res,mn,mx), uAR);
}`;

  /* ---------- معالجة على دقة المصدر: ضوضاء، استعادة، حدة ---------- */
  const FS_DENOISE = HEAD + `
uniform sampler2D uSrc; uniform float uL, uC;
vec3 ycc(vec3 c){ float y=dot(c,vec3(0.299,0.587,0.114)); return vec3(y,(c.b-y)*0.564,(c.r-y)*0.713); }
vec3 rgb(vec3 v){ float r=v.x+v.z/0.713, b=v.x+v.y/0.564; return vec3(r,(v.x-0.299*r-0.114*b)/0.587,b); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uSrc,0)-1;
  vec4 c0=texelFetch(uSrc,p,0); vec3 a=ycc(c0.rgb);
  float sl=0.004+uL*0.11, scy=0.03+uC*0.22, scc=0.03+uC*0.30;
  float sy=0.0, wy=0.0, wc=0.0; vec2 sc=vec2(0.0);
  for(int j=-4;j<=4;j++) for(int i=-4;i<=4;i++){
    vec3 q=ycc(texelFetch(uSrc,clamp(p+ivec2(i,j),ivec2(0),m),0).rgb);
    float d2=float(i*i+j*j), dy=q.x-a.x; vec2 dc=q.yz-a.yz;
    float w1=exp(-d2/5.0 - dy*dy/(2.0*sl*sl));
    float w2=exp(-d2/14.0 - dy*dy/(2.0*scy*scy) - dot(dc,dc)/(2.0*scc*scc));
    sy+=w1*q.x; wy+=w1; sc+=w2*q.yz; wc+=w2;
  }
  vec3 r=vec3(mix(a.x,sy/wy,min(uL*1.6,1.0)), mix(a.yz,sc/wc,min(uC*1.6,1.0)));
  o=vec4(clamp(rgb(r),0.0,1.0), c0.a);
}`;

  const FS_GAUSS = HEAD + `
uniform sampler2D uSrc; uniform ivec2 uDir; uniform float uSigma;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uSrc,0)-1;
  int R=int(ceil(uSigma*2.5)); vec4 acc=vec4(0.0); float ws=0.0;
  for(int i=-R;i<=R;i++){ float w=exp(-float(i*i)/(2.0*uSigma*uSigma)); acc+=w*texelFetch(uSrc,clamp(p+uDir*i,ivec2(0),m),0); ws+=w; }
  o=acc/ws;
}`;

  const FS_CONV = HEAD + `
uniform sampler2D uSrc; uniform ivec2 uDir; uniform float uK[9];
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uSrc,0)-1; vec4 acc=vec4(0.0);
  for(int i=-4;i<=4;i++) acc+=uK[i+4]*texelFetch(uSrc,clamp(p+uDir*i,ivec2(0),m),0);
  o=acc;
}`;

  /* إعادة الإسقاط: نصحح الفرق بين الأصل وما ستنتجه عملية التكبير */
  const FS_BACKPROJ = HEAD + `
uniform sampler2D uX, uS, uHX; uniform float uLambda;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uS,0)-1;
  vec4 x=texelFetch(uX,p,0), s=texelFetch(uS,p,0), h=texelFetch(uHX,p,0);
  vec3 mn=s.rgb, mx=s.rgb;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec3 q=texelFetch(uS,clamp(p+ivec2(i,j),ivec2(0),m),0).rgb; mn=min(mn,q); mx=max(mx,q); }
  vec3 r=x.rgb+uLambda*(s.rgb-h.rgb);
  vec3 room=(mx-mn)*0.18+0.012;
  o=vec4(clamp(clamp(r,mn-room,mx+room),0.0,1.0), s.a);
}`;

  /* حدة من غير هالة: الناتج مايخرجش عن أفتح وأغمق جار، إلا للخطوط الرفيعة نفسها (شعرة، رمش) */
  const FS_USM = HEAD + `
uniform sampler2D uSrc, uBlur; uniform float uAmount, uThresh, uHalo; uniform int uStep;
float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
ivec2 m;
float L(ivec2 q){ return lum(texelFetch(uSrc,clamp(q,ivec2(0),m),0).rgb); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); m=textureSize(uSrc,0)-1;
  vec4 c=texelFetch(uSrc,p,0); float y=lum(c.rgb), d=y-lum(texelFetch(uBlur,p,0).rgb);
  float gate = uThresh>0.0 ? smoothstep(uThresh*0.5, uThresh*1.5, abs(d)) : 1.0;
  float n=y+uAmount*d*gate;
  float mn=y, mx=y;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float q=L(p+ivec2(i,j)); mn=min(mn,q); mx=max(mx,q); }
  float up=0.0, down=0.0;   /* خط رفيع: أفتح (أو أغمق) من الناحيتين */
  for(int k=0;k<4;k++){
    ivec2 dir = k==0 ? ivec2(1,0) : k==1 ? ivec2(0,1) : k==2 ? ivec2(1,1) : ivec2(1,-1);
    float a=L(p+dir*uStep), b=L(p-dir*uStep);
    up=max(up, min(y-a, y-b)); down=max(down, min(a-y, b-y));
  }
  float room=(1.0-uHalo)*(mx-mn);
  n=clamp(n, mn-room-down, mx+room+up);
  o=vec4(clamp(c.rgb+(n-y),0.0,1.0), c.a);
}`;

  /* طبقة أساس بتحافظ على الحواف (للملمس)، فمفيش هالة حوالين الخطوط */
  const FS_BILAT = HEAD + `
uniform sampler2D uSrc; uniform float uStep, uRange;
float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy), m=textureSize(uSrc,0)-1;
  float y0=lum(texelFetch(uSrc,p,0).rgb), acc=0.0, ws=0.0;
  for(int j=-3;j<=3;j++) for(int i=-3;i<=3;i++){
    ivec2 q=clamp(p+ivec2(floor(vec2(i,j)*uStep+0.5)),ivec2(0),m);
    float y=lum(texelFetch(uSrc,q,0).rgb), d=(y-y0)/uRange;
    float w=exp(-float(i*i+j*j)/8.0-d*d*0.5);
    acc+=w*y; ws+=w;
  }
  o=vec4(vec3(acc/ws),1.0);
}`;

  /* إزالة الهالة اللي بيعملها موديل الذكاء: حدود كل بكسل من الصورة الأصلية */
  const FS_DH_BOUNDS = HEAD + `
uniform sampler2D uSrc; uniform float uGrain;
ivec2 m;
float L(ivec2 q){ return dot(texelFetch(uSrc,clamp(q,ivec2(0),m),0).rgb, vec3(0.299,0.587,0.114)); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); m=textureSize(uSrc,0)-1;
  float c=L(p), mn=c, mx=c, up=0.0, down=0.0;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ float v=L(p+ivec2(i,j)); mn=min(mn,v); mx=max(mx,v); }
  for(int k=0;k<4;k++){
    ivec2 dir = k==0 ? ivec2(1,0) : k==1 ? ivec2(0,1) : k==2 ? ivec2(1,1) : ivec2(1,-1);
    for(int s=1;s<=2;s++){ float a=L(p+dir*s), b=L(p-dir*s); up=max(up, min(c-a, c-b)); down=max(down, min(a-c, b-c)); }
  }
  float marg=2.0/255.0+0.03*(mx-mn);
  if(uGrain>0.0){   // مساحات هادية (جلد وأسطح): نسيب حبيبات الموديل، والحدود القوية تفضل من غير هالات
    float lo=mn, hi=mx;
    for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float v=L(p+ivec2(i,j)); lo=min(lo,v); hi=max(hi,v); }
    marg+=uGrain*(1.0-smoothstep(14.0/255.0,40.0/255.0,hi-lo));
  }
  o=vec4(mn-marg-down, mx+marg+up, 0.0, 1.0);
}`;
  const FS_DH_CLAMP = HEAD + `
uniform sampler2D uImg, uB; uniform vec2 uOrg, uSrcOrg; uniform float uK;
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uImg,p,0);
  vec2 u=(uOrg+vec2(p)+0.5)/uK-0.5-uSrcOrg;
  ivec2 b=ivec2(floor(u)); vec2 f=u-vec2(b); ivec2 m=textureSize(uB,0)-1;
  vec2 q00=texelFetch(uB,clamp(b,ivec2(0),m),0).rg, q10=texelFetch(uB,clamp(b+ivec2(1,0),ivec2(0),m),0).rg;
  vec2 q01=texelFetch(uB,clamp(b+ivec2(0,1),ivec2(0),m),0).rg, q11=texelFetch(uB,clamp(b+ivec2(1,1),ivec2(0),m),0).rg;
  vec2 q=mix(mix(q00,q10,f.x), mix(q01,q11,f.x), f.y);
  float y=dot(c.rgb,vec3(0.299,0.587,0.114));
  o=vec4(clamp(c.rgb+(clamp(y,q.x,q.y)-y),0.0,1.0), c.a);
}`;

  const FS_TEXTURE = HEAD + `
uniform sampler2D uSrc, uA, uB; uniform float uAmount;
float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uSrc,p,0);
  float d=lum(texelFetch(uA,p,0).rgb)-lum(texelFetch(uB,p,0).rgb);
  float y=lum(c.rgb);
  o=vec4(clamp(c.rgb + uAmount*d*(1.0-abs(2.0*y-1.0)*0.5),0.0,1.0), c.a);
}`;

  const FS_COPY = HEAD + `
uniform sampler2D uSrc; void main(){ o=texelFetch(uSrc,ivec2(gl_FragCoord.xy),0); }`;

  /* ---------- الخامات: كل خامة ليها معاملتها ---------- */
  const FS_MGRAD = HEAD + `
uniform sampler2D uSrc;
ivec2 m;
float Y(ivec2 q){ return dot(texelFetch(uSrc,clamp(q,ivec2(0),m),0).rgb, vec3(0.299,0.587,0.114)); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); m=textureSize(uSrc,0)-1;
  float a=Y(p+ivec2(-1,-1)), b=Y(p+ivec2(0,-1)), c=Y(p+ivec2(1,-1)), d=Y(p+ivec2(-1,0)), e=Y(p+ivec2(1,0)), f=Y(p+ivec2(-1,1)), g=Y(p+ivec2(0,1)), h=Y(p+ivec2(1,1));
  o=vec4(length(vec2(c+2.0*e+h-a-2.0*d-f, f+2.0*g+h-a-2.0*b-c))*0.125, 0.0, 0.0, 1.0);
}`;
  /* المعاملة نفسها: تضييق الحواف (شعر وخطوط) + زجاج أملس + ملمس جلد + ترميل طوب وحجر */
  const FS_MATERIAL = HEAD + `
uniform sampler2D uSrc, uM, uMat;
uniform vec2 uOrg, uOutSize, uScale;
uniform float uSigma, uDmax, uLine, uSkin, uRough, uSmooth, uSize;
ivec2 lim;
vec3 T(ivec2 q){ return texelFetch(uSrc,clamp(q,ivec2(0),lim),0).rgb; }
float Mv(ivec2 q){ return texelFetch(uM,clamp(q,ivec2(0),lim),0).r; }
float lum(vec3 c){ return dot(c,vec3(0.299,0.587,0.114)); }
vec4 cubic(float t){ return vec4(((-0.5*t+1.0)*t-0.5)*t, (1.5*t-2.5)*t*t+1.0, ((-1.5*t+2.0)*t+0.5)*t, (0.5*t-0.5)*t*t); }
vec3 sampleCR(vec2 x){
  ivec2 i=ivec2(floor(x)); vec2 f=x-vec2(i); vec4 wx=cubic(f.x), wy=cubic(f.y);
  vec3 acc=vec3(0.0), mn=vec3(1.0), mx=vec3(0.0);
  for(int j=0;j<4;j++) for(int k=0;k<4;k++){
    vec3 t=T(i+ivec2(k-1,j-1)); acc+=wx[k]*wy[j]*t;
    if(j>0&&j<3&&k>0&&k<3){ mn=min(mn,t); mx=max(mx,t); }
  }
  return clamp(acc,mn,mx);
}
uint hash(uvec2 p){ uint h=p.x*374761393u+p.y*668265263u; h=(h^(h>>13u))*1274126177u; return h^(h>>16u); }
float rnd(ivec2 p){ return float(hash(uvec2(p))&0xFFFFFFu)/16777215.0; }
float vn(vec2 p){
  ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i); f=f*f*(3.0-2.0*f);
  return mix(mix(rnd(i),rnd(i+ivec2(1,0)),f.x), mix(rnd(i+ivec2(0,1)),rnd(i+ivec2(1,1)),f.x), f.y);
}
float pits(vec2 p){   /* حفر صغيرة متفرقة (مسام/حبيبات) */
  ivec2 i=ivec2(floor(p)); float d=9.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 c=i+ivec2(x,y); vec2 q=vec2(c)+0.1+0.8*vec2(rnd(c+101),rnd(c+211)); d=min(d,length(p-q)); }
  return 1.0-smoothstep(0.05,0.42,d);
}
float hSkin(vec2 s){ return 0.55*vn(s)+0.35*vn(s/2.6+vec2(7.3,1.9))-0.55*pits(s/1.6); }
float hRough(vec2 s){ return 0.55*vn(s/1.15)+0.45*vn(s/0.6+vec2(3.1,9.7))+0.55*vn(s/3.1+vec2(11.0,5.0))-0.45*pits(s/1.4+vec2(5.0)); }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); lim=textureSize(uSrc,0)-1;
  vec4 src=texelFetch(uSrc,p,0); vec3 c=src.rgb;
  vec2 g=uOrg+vec2(p)+0.5;
  vec4 w=texture(uMat, g/uOutSize);
  float rs=uScale.x, M=Mv(p), t0=0.048/rs, t1=0.2/rs;

  if(uLine*w.a>0.0 && M>t0){          /* تضييق الحافة: بيقرّب البكسلات ناحية الحد من غير أي لون جديد */
    vec2 gr=vec2(Mv(p+ivec2(1,0))-Mv(p-ivec2(1,0)), Mv(p+ivec2(0,1))-Mv(p-ivec2(0,1)))*0.5;
    vec2 dsp=-uLine*w.a*uSigma*uSigma*gr/(M+0.004);
    float L=length(dsp); if(L>uDmax) dsp*=uDmax/L;
    dsp*=smoothstep(t0,t1,M);
    if(dot(dsp,dsp)>0.0025) c=sampleCR(vec2(p)+dsp);
  }

  float sm=w.b*uSmooth;
  if(sm>0.01){                        /* زجاج: قطعة واحدة ملسا من غير ما الحدود تتمسح */
    float r1=max(1.0,min(rs*0.5,3.0)), r2=max(2.0,min(rs*1.2,6.0)), y0=lum(c), ws=1.0; vec3 acc=c;
    for(int i=0;i<16;i++){
      float a=float(i)*0.7853981634+(i<8?0.0:0.3926990817), r=i<8?r1:r2;
      vec3 q=T(p+ivec2(floor(vec2(cos(a),sin(a))*r+0.5)));
      float d=(lum(q)-y0)/0.045, k=exp(-d*d*0.5); acc+=k*q; ws+=k;
    }
    c=mix(c,acc/ws,sm);
  }

  float sk=w.r*uSkin, rg=w.g*uRough;
  if(sk>0.005 || rg>0.005){
    float sz=exp2((uSize-0.5)*2.0), y=lum(c);
    vec2 s=g/uScale/sz, e=vec2(0.28);
    float tone=(0.4+1.2*sqrt(max(y*(1.0-y),0.0)))*smoothstep(0.008,0.07,y);
    float flat_=1.0-smoothstep(t0*1.6,t1*1.8,M);        /* مفيش حبيبات فوق الشعر والحدود */
    float d=0.0; vec3 tint=vec3(0.0);
    if(sk>0.005){
      float fade=smoothstep(0.5,1.3,rs*sz);
      d+=(hSkin(s+e)-hSkin(s-e))*0.085*sk*fade*(0.35+0.65*flat_);
    }
    if(rg>0.005){
      float fade=smoothstep(0.5,1.3,rs*sz*0.6);
      d+=((hRough(s+e)-hRough(s-e))*0.16+(vn(s/0.55+vec2(19.0))-0.5)*0.07)*rg*fade*(0.3+0.7*flat_);
      tint=(vec3(vn(s/0.9+vec2(41.0)),vn(s/0.9+vec2(83.0)),vn(s/0.9+vec2(127.0)))-0.5)*0.07*rg*fade*flat_;
    }
    c=c*(1.0+tint)+d*tone;
  }
  o=vec4(clamp(c,0.0,1.0), src.a);
}`;

  /* ---------- تدريج الألوان والإضاءة والمؤثرات ---------- */
  const FS_COLOR = HEAD + `
uniform sampler2D uImg, uBase, uGlow, uCurve;
uniform ivec2 uOrigin, uSize; uniform int uMargin, uCrispR, uFlip; uniform vec2 uOutSize;
uniform float uCrisp, uExp, uTemp, uTint, uHigh, uShad, uWhite, uBlack, uContrast, uClarity, uDehaze;
uniform float uVib, uSat, uHue, uBalance, uSepia, uDuo, uPoster, uGlowAmt, uVig, uVigMid, uVigFeather, uGrain, uGrainSize;
uniform int uHslOn, uGradeOn, uBW, uCurveOn, uNeg;
uniform vec3 uHsl[8], uGradeS, uGradeM, uGradeH, uGradeL, uBWMix, uDuoA, uDuoB;

float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 toLin(vec3 c){return mix(c/12.92, pow((c+0.055)/1.055,vec3(2.4)), step(0.04045,c));}
vec3 toS(vec3 c){return mix(c*12.92, 1.055*pow(c,vec3(1.0/2.4))-0.055, step(0.0031308,c));}
/* بدل قص القيم الخارجة عن المدى: نقلل التشبع مع الحفاظ على الإضاءة */
vec3 gamut(vec3 c){
  float y=clamp(lum(c),0.0,1.0);
  float mx=max(c.r,max(c.g,c.b)); if(mx>1.0) c=y+(c-y)*((1.0-y)/max(mx-y,1e-5));
  float mn=min(c.r,min(c.g,c.b)); if(mn<0.0) c=y+(c-y)*(y/max(y-mn,1e-5));
  return clamp(c,0.0,1.0);
}
vec3 setLum(vec3 c,float a,float b){
  vec3 add=c+(b-a), mul=min(c*(b/max(a,0.001)),vec3(4.0));
  return gamut(mix(add,mul,0.6*smoothstep(0.02,0.25,a)));
}
vec3 rgb2hsl(vec3 c){
  float mx=max(c.r,max(c.g,c.b)), mn=min(c.r,min(c.g,c.b)), l=(mx+mn)*0.5, d=mx-mn, h=0.0, s=0.0;
  if(d>1e-5){ s=d/max(1.0-abs(2.0*l-1.0),1e-5);
    if(mx==c.r) h=mod((c.g-c.b)/d,6.0); else if(mx==c.g) h=(c.b-c.r)/d+2.0; else h=(c.r-c.g)/d+4.0; h/=6.0; }
  return vec3(h,clamp(s,0.0,1.0),l);
}
vec3 hsl2rgb(vec3 h){
  vec3 k=clamp(abs(mod(h.x*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0,0.0,1.0);
  return h.z+h.y*(k-0.5)*(1.0-abs(2.0*h.z-1.0));
}
uint hash(uvec2 p){ uint h=p.x*374761393u+p.y*668265263u; h=(h^(h>>13u))*1274126177u; return h^(h>>16u); }
float rnd(ivec2 p){ return float(hash(uvec2(p))&0xFFFFFFu)/16777215.0; }
float expo(float v){ /* نفس منحنى التعريض على طبقة الإضاءة المنخفضة */
  if(uExp==0.0) return v; float l=toLin(vec3(v)).x;
  l = uExp>0.0 ? 1.0-pow(max(1.0-l,0.0),pow(2.0,uExp)) : l*pow(2.0,uExp); return toS(vec3(l)).x; }
float curve(float v,int ch){
  float x=clamp(v,0.0,1.0)*255.0; int i=int(floor(x)); float t=x-float(i);
  return mix(texelFetch(uCurve,ivec2(i,0),0)[ch], texelFetch(uCurve,ivec2(min(i+1,255),0),0)[ch], t);
}
void main(){
  ivec2 fc=ivec2(gl_FragCoord.xy); if(uFlip==1) fc.y=uSize.y-1-fc.y;
  ivec2 ip=fc+uMargin; vec4 src=texelFetch(uImg,ip,0); vec3 c=clamp(src.rgb,0.0,1.0);

  if(uCrisp>0.0){ /* حدة متكيفة مع التباين المحلي — بدون هالات */
    ivec2 lim=textureSize(uImg,0)-1;
    vec3 n=texelFetch(uImg,clamp(ip+ivec2(0,-uCrispR),ivec2(0),lim),0).rgb, s=texelFetch(uImg,clamp(ip+ivec2(0,uCrispR),ivec2(0),lim),0).rgb;
    vec3 w=texelFetch(uImg,clamp(ip+ivec2(-uCrispR,0),ivec2(0),lim),0).rgb, e=texelFetch(uImg,clamp(ip+ivec2(uCrispR,0),ivec2(0),lim),0).rgb;
    float mn=min(lum(c),min(min(lum(n),lum(s)),min(lum(w),lum(e))));
    float mx=max(lum(c),max(max(lum(n),lum(s)),max(lum(w),lum(e))));
    float amp=sqrt(clamp(min(mn,1.0-mx)/max(mx,1e-4),0.0,1.0));
    float k=-amp*uCrisp*0.2;
    vec3 lo=min(c,min(min(n,s),min(w,e))), hi=max(c,max(max(n,s),max(w,e)));
    c=clamp((c+k*(n+s+w+e))/(1.0+4.0*k),lo,hi);
  }

  ivec2 g=uOrigin+fc; vec2 guv=(vec2(g)+0.5)/uOutSize;
  vec4 bs=texture(uBase,guv);
  float Ys=lum(c), base=clamp(bs.b*Ys+bs.a,0.0,1.0);   /* أساس بيمشي مع الحواف: الوضوح والظلال من غير هالة */

  if(uDehaze>0.0){ float t=max(1.0-0.8*uDehaze*bs.g,0.3); c=clamp((c-0.95)/t+0.95,0.0,1.0); c=gamut(mix(vec3(lum(c)),c,1.0+0.15*uDehaze)); }
  else if(uDehaze<0.0) c=mix(c,vec3(0.86),-uDehaze*0.45);

  if(uExp!=0.0||uTemp!=0.0||uTint!=0.0){
    vec3 L=toLin(c);
    vec3 wb=vec3(1.0+0.3*uTemp+0.08*uTint, 1.0-0.22*uTint, 1.0-0.3*uTemp+0.08*uTint); wb/=lum(wb);
    L=clamp(L*wb,0.0,1.0);
    if(uExp>0.0) L=1.0-pow(1.0-L,vec3(pow(2.0,uExp))); else L*=pow(2.0,uExp);
    c=toS(L);
  }

  if(uShad!=0.0||uHigh!=0.0||uWhite!=0.0||uBlack!=0.0||uContrast!=0.0||uClarity!=0.0){
    float y0=lum(c), y=y0, mb=expo(base);
    if(uShad!=0.0){ float m=1.0-smoothstep(0.08,0.6,mb); float k=exp(-uShad*0.75*(0.25+0.75*m)); y=mix(pow(y,k),y,y*y); }
    if(uHigh!=0.0){ float m=smoothstep(0.4,0.92,mb); float k=exp(uHigh*0.75*(0.25+0.75*m)); float z=clamp(1.0-y,0.0,1.0); y=1.0-mix(pow(z,k),z,z*z); }
    y+=uWhite*0.2*y*y*y;
    float z=clamp(1.0-y,0.0,1.0); y+=uBlack*0.15*z*z*z; y=clamp(y,0.0,1.0);
    if(uContrast>0.0) y=mix(y, y*y*(3.0-2.0*y), uContrast);
    else if(uContrast<0.0) y=mix(y, 0.5-sin(asin(clamp(1.0-2.0*y,-1.0,1.0))/3.0), -uContrast);
    if(uClarity!=0.0) y+=uClarity*0.9*(Ys-base)*(1.0-abs(2.0*Ys-1.0)*0.6);
    c=setLum(c,y0,clamp(y,0.0,1.0));
  }

  if(uHslOn==1){
    float cen[9]=float[9](0.0,30.0,60.0,120.0,180.0,230.0,275.0,320.0,360.0);
    vec3 h=rgb2hsl(c); float deg=h.x*360.0; int i=0;
    for(int k=0;k<8;k++) if(deg>=cen[k]) i=k;
    float t=smoothstep(0.0,1.0,(deg-cen[i])/(cen[i+1]-cen[i]));
    vec3 a=mix(uHsl[i],uHsl[(i+1)%8],t);
    float chroma=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
    float wgt=smoothstep(0.02,0.18,chroma);
    h.x=fract(h.x+a.x*wgt*30.0/360.0); h.y=clamp(h.y*(1.0+a.y*wgt),0.0,1.0);
    c=hsl2rgb(h);
    float y=lum(c); c=gamut(c+a.z*0.35*wgt*(a.z>0.0?1.0-y:y));
  }

  if(uVib!=0.0){
    float s=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b)); float deg=rgb2hsl(c).x*360.0;
    float skin=smoothstep(5.0,20.0,deg)*(1.0-smoothstep(40.0,55.0,deg));
    c=gamut(mix(vec3(lum(c)),c,1.0+uVib*(1.0-s)*(1.0-0.5*skin)));
  }
  if(uSat!=0.0) c=gamut(mix(vec3(lum(c)),c,1.0+uSat));
  if(uHue!=0.0){
    float Y=dot(c,vec3(0.299,0.587,0.114)), I=dot(c,vec3(0.595716,-0.274453,-0.321263)), Q=dot(c,vec3(0.211456,-0.522591,0.311135));
    float a=radians(uHue), ca=cos(a), sa=sin(a); float i2=I*ca-Q*sa, q2=I*sa+Q*ca;
    c=gamut(vec3(Y+0.9563*i2+0.6210*q2, Y-0.2721*i2-0.6474*q2, Y-1.1070*i2+1.7046*q2));
  }
  if(uGradeOn==1){
    float y=lum(c), ws=1.0-smoothstep(0.0,0.55+uBalance*0.3,y), wh=smoothstep(0.45+uBalance*0.3,1.0,y), wm=clamp(1.0-ws-wh,0.0,1.0);
    c+=uGradeS*ws+uGradeM*wm+uGradeH*wh; c+=dot(uGradeL,vec3(ws,wm,wh)); c=gamut(c);
  }
  if(uBW==1) c=vec3(clamp(dot(c,uBWMix),0.0,1.0));
  if(uCurveOn==1) c=vec3(curve(c.r,0),curve(c.g,1),curve(c.b,2));

  if(uSepia>0.0) c=clamp(mix(c, vec3(dot(c,vec3(0.393,0.769,0.189)),dot(c,vec3(0.349,0.686,0.168)),dot(c,vec3(0.272,0.534,0.131))), uSepia),0.0,1.0);
  if(uDuo>0.0) c=mix(c, mix(uDuoA,uDuoB,lum(c)), uDuo);
  if(uPoster>1.0) c=floor(c*(uPoster-1.0)+0.5)/(uPoster-1.0);
  if(uNeg==1) c=1.0-c;
  if(uGlowAmt>0.0) c=1.0-(1.0-c)*(1.0-clamp(texture(uGlow,guv).rgb*uGlowAmt*1.4,0.0,1.0));
  if(uVig!=0.0){
    float d=length(guv-0.5)*1.41421356;
    float v=smoothstep(uVigMid-uVigFeather, uVigMid+uVigFeather+0.001, d);
    c = uVig>0.0 ? c*(1.0-uVig*v) : mix(c,vec3(1.0),-uVig*v);
  }
  if(uGrain>0.0){
    float cell=max(uGrainSize*uOutSize.x/1400.0,1.0); vec2 q=(vec2(g)+0.5)/cell; ivec2 i=ivec2(floor(q)); vec2 f=fract(q);
    float n=mix(mix(rnd(i+17),rnd(i+ivec2(18,17)),f.x), mix(rnd(i+ivec2(17,18)),rnd(i+18),f.x), f.y)-0.5;
    c+=n*uGrain*0.4*(1.0-0.7*abs(2.0*lum(c)-1.0));
  }
  c=clamp(c,0.0,1.0);
  float d=(rnd(g)-0.5)*0.7;   /* تنعيم تدرجات بدون تغيير البكسلات غير المعدلة */
  o=vec4(floor(c*255.0+0.5+d)/255.0, src.a);
}`;

  function init() {
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) return false;
    half = !!gl.getExtension('EXT_color_buffer_float');
    maxTex = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 16384);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); progs.clear(); pool = []; });
    canvas.addEventListener('webglcontextrestored', () => { half = !!gl.getExtension('EXT_color_buffer_float'); api.onRestore && api.onRestore(); });
    return true;
  }

  function program(fs) {
    let p = progs.get(fs);
    if (p) return p;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader: ' + gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(prog));
    const u = [];
    for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const a = gl.getActiveUniform(prog, i);
      u.push({ name: a.name.replace(/\[0\]$/, ''), loc: gl.getUniformLocation(prog, a.name), type: a.type });
    }
    p = { prog, u }; progs.set(fs, p); return p;
  }

  function draw(fs, vals, dst, w, h) {
    const p = program(fs);
    gl.useProgram(p.prog);
    let unit = 0;
    for (const { name, loc, type } of p.u) {
      const v = vals[name];
      if (v === undefined) continue;
      switch (type) {
        case gl.FLOAT: (typeof v === 'number') ? gl.uniform1f(loc, v) : gl.uniform1fv(loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(loc, v); break;
        case gl.INT: gl.uniform1i(loc, +v); break;
        case gl.INT_VEC2: gl.uniform2iv(loc, v); break;
        case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v); gl.uniform1i(loc, unit++); break;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fbo : null);
    if (!dst && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function params(filter) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function target(w, h, f16 = half) {
    const i = pool.findIndex(t => t.w === w && t.h === h && t.f16 === f16);
    if (i >= 0) return pool.splice(i, 1)[0];
    gl.activeTexture(gl.TEXTURE0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, f16 ? gl.RGBA16F : gl.RGBA8, w, h); params(gl.NEAREST);
    const fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h, f16 };
  }
  function release(t) {
    pool.push(t);
    while (pool.length > 8) { const x = pool.shift(); gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fbo); }
  }
  function flush() { pool.forEach(x => { gl.deleteTexture(x.tex); gl.deleteFramebuffer(x.fbo); }); pool = []; }

  function upload(source, filter) {
    gl.activeTexture(gl.TEXTURE0);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    params(filter || gl.NEAREST); return t;
  }
  function dataPatch(tex, x, y, w, h, data) {
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  }
  function dataTex(w, h, data, isFloat) {
    gl.activeTexture(gl.TEXTURE0);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, isFloat ? gl.RGBA32F : gl.RGBA8, w, h, 0, gl.RGBA, isFloat ? gl.FLOAT : gl.UNSIGNED_BYTE, data);
    params(isFloat ? gl.NEAREST : gl.LINEAR); return t;
  }
  const del = t => t && gl.deleteTexture(t);
  function read(dst, w, h) {
    const px = new Uint8Array(w * h * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  }

  /* مصدر الصورة على كارت الشاشة: كامل إن أمكن، وإلا على أجزاء */
  class Source {
    constructor(c) { this.c = c; this.w = c.width; this.h = c.height; this.full = this.w <= maxTex && this.h <= maxTex && this.w * this.h <= 30e6; this.tex = null; this.tmp = null; }
    region(x0, y0, x1, y1) {
      if (this.full) { this.tex = this.tex || upload(this.c); return { tex: this.tex, ox: 0, oy: 0 }; }
      const w = x1 - x0, h = y1 - y0;
      this.tmp = this.tmp || document.createElement('canvas');
      this.tmp.width = w; this.tmp.height = h;
      this.tmp.getContext('2d').drawImage(this.c, x0, y0, w, h, 0, 0, w, h);
      del(this.tex); this.tex = upload(this.tmp);
      return { tex: this.tex, ox: x0, oy: y0 };
    }
    patch(x, y, w, h) {
      if (!this.full || !this.tex) { del(this.tex); this.tex = null; return; }
      const t = document.createElement('canvas'); t.width = w; t.height = h;
      t.getContext('2d').drawImage(this.c, x, y, w, h, 0, 0, w, h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, t);
    }
    dispose() { del(this.tex); this.tex = null; this.tmp = null; }
  }

  const KERNELS = { lanczos: 0, catmull: 1, mitchell: 2, bilinear: 3, nearest: 4 };

  /* يرسم مستطيلاً من الصورة الناتجة بأي مقاس — نفس الحساب للمعاينة والتصدير */
  function render(st, o) {
    const sx = st.w / o.outW, sy = st.h / o.outH, m = o.margin;
    const X0 = o.x0 - m, Y0 = o.y0 - m, W = o.w + 2 * m, H = o.h + 2 * m;
    const exact = o.outW === st.w && o.outH === st.h;
    /* عند التصغير نستخدم Mitchell علشان مايطلعش حلقات حوالين الحواف */
  const kernel = exact ? 'nearest' : (sx > 1.01 || sy > 1.01) && o.kernel !== 'nearest' && o.kernel !== 'bilinear' ? 'mitchell' : o.kernel;
    const rad = 3 * Math.max(1, sx, sy) + 2;
    const rx0 = Math.max(0, Math.floor((X0 + .5) * sx - .5 - rad)), rx1 = Math.min(st.w, Math.ceil((X0 + W - .5) * sx - .5 + rad) + 1);
    const ry0 = Math.max(0, Math.floor((Y0 + .5) * sy - .5 - rad)), ry1 = Math.min(st.h, Math.ceil((Y0 + H - .5) * sy - .5 + rad) + 1);
    const reg = st.region(rx0, ry0, rx1, ry1);
    let res;
    if (kernel === 'edge' && sx < 1 && sy < 1) {
      res = target(W, H);
      draw(FS_EDGE, { uSrc: reg.tex, uScale: [sx, sy], uStart: [X0, Y0], uSrcOff: [reg.ox, reg.oy], uAR: o.antiRing }, res, W, H);
    } else {
      const k = KERNELS[kernel === 'edge' ? 'lanczos' : kernel];
      const tmp = target(W, ry1 - ry0);
      draw(FS_SEP, { uSrc: reg.tex, uAxis: 0, uKernel: k, uScale: sx, uStart: X0, uSrcOff: reg.ox, uCross: ry0 - reg.oy, uAR: o.antiRing }, tmp, W, ry1 - ry0);
      res = target(W, H);
      draw(FS_SEP, { uSrc: tmp.tex, uAxis: 1, uKernel: k, uScale: sy, uStart: Y0, uSrcOff: ry0, uCross: 0, uAR: o.antiRing }, res, W, H);
      release(tmp);
    }
    if (o.mat) {
      const mt = o.mat, gm = target(W, H), ga = target(W, H), gb = target(W, H), out = target(W, H);
      draw(FS_MGRAD, { uSrc: res.tex }, gm, W, H);
      draw(FS_GAUSS, { uSrc: gm.tex, uDir: [1, 0], uSigma: mt.sigma }, ga, W, H);
      draw(FS_GAUSS, { uSrc: ga.tex, uDir: [0, 1], uSigma: mt.sigma }, gb, W, H);
      draw(FS_MATERIAL, { uSrc: res.tex, uM: gb.tex, uMat: mt.tex, uOrg: [X0, Y0], uOutSize: [o.outW, o.outH], uScale: [o.outW / mt.gw, o.outH / mt.gh],
        uSigma: mt.sigma, uDmax: mt.dmax, uLine: mt.line, uSkin: mt.skin, uRough: mt.rough, uSmooth: mt.smooth, uSize: mt.size }, out, W, H);
      release(gm); release(ga); release(gb); release(res);
      res = out;
    }
    const u = Object.assign({}, o.uni, { uImg: res.tex, uOrigin: [o.x0, o.y0], uSize: [o.w, o.h], uMargin: m, uOutSize: [o.outW, o.outH] });
    if (o.toCanvas) { u.uFlip = 1; draw(FS_COLOR, u, null, o.w, o.h); release(res); return canvas; }
    const dst = target(o.w, o.h, false); u.uFlip = 0;
    draw(FS_COLOR, u, dst, o.w, o.h);
    const px = read(dst, o.w, o.h); release(dst); release(res);
    return px;
  }

  /* معالجة على دقة المصدر (ضوضاء / استعادة تفاصيل / حدة / ملمس) */
  function prep(srcCanvas, p) {
    const W = srcCanvas.width, H = srcCanvas.height;
    const out = document.createElement('canvas'); out.width = W; out.height = H;
    const octx = out.getContext('2d');
    const whole = W <= maxTex && H <= maxTex && W * H <= 9e6;
    const T = whole ? Math.max(W, H) : Math.min(2048, maxTex - 64), M = whole ? 0 : 32;
    const tile = document.createElement('canvas');
    for (let ty = 0; ty < H; ty += T) for (let tx = 0; tx < W; tx += T) {
      const x0 = Math.max(0, tx - M), y0 = Math.max(0, ty - M), x1 = Math.min(W, tx + T + M), y1 = Math.min(H, ty + T + M);
      const w = x1 - x0, h = y1 - y0;
      tile.width = w; tile.height = h;
      tile.getContext('2d').drawImage(srcCanvas, x0, y0, w, h, 0, 0, w, h);
      const src = upload(tile), owned = [];
      let cur = src;
      const pass = (fs, vals) => { const t = target(w, h); draw(fs, vals, t, w, h); owned.push(t); return t; };
      const done = (...ts) => ts.forEach(t => { const i = owned.indexOf(t); if (i >= 0) { owned.splice(i, 1); release(t); } });
      let curT = null;
      const step = (t) => { if (curT) done(curT); curT = t; cur = t.tex; };
      if (p.nrL > 0 || p.nrC > 0) step(pass(FS_DENOISE, { uSrc: cur, uL: p.nrL, uC: p.nrC }));
      if (p.restore > 0) {
        const s = cur, sT = curT; curT = null;
        let x = s, xT = null;
        for (let it = 0; it < 3; it++) {
          const a = pass(FS_CONV, { uSrc: x, uDir: [1, 0], uK: p.kernel9 });
          const b = pass(FS_CONV, { uSrc: a.tex, uDir: [0, 1], uK: p.kernel9 });
          const n = pass(FS_BACKPROJ, { uX: x, uS: s, uHX: b.tex, uLambda: p.restore });
          done(a, b); if (xT) done(xT); xT = n; x = n.tex;
        }
        if (sT) done(sT);
        curT = xT; cur = x;
      }
      const blur = (sigma) => {
        const a = pass(FS_GAUSS, { uSrc: cur, uDir: [1, 0], uSigma: sigma });
        const b = pass(FS_GAUSS, { uSrc: a.tex, uDir: [0, 1], uSigma: sigma });
        done(a); return b;
      };
      if (p.sharpen > 0) {
        const b = blur(p.radius);
        const n = pass(FS_USM, { uSrc: cur, uBlur: b.tex, uAmount: p.sharpen, uThresh: p.thresh, uHalo: p.halo, uStep: Math.max(1, Math.round(p.radius * 1.5)) });
        done(b); step(n);
      }
      if (p.texture !== 0) {
        const a = pass(FS_BILAT, { uSrc: cur, uStep: 0.6, uRange: 0.07 }), b = pass(FS_BILAT, { uSrc: cur, uStep: 2, uRange: 0.07 });
        const n = pass(FS_TEXTURE, { uSrc: cur, uA: a.tex, uB: b.tex, uAmount: p.texture });
        done(a, b); step(n);
      }
      const fin = target(w, h, false);
      draw(FS_COPY, { uSrc: cur }, fin, w, h);
      const px = read(fin, w, h);
      release(fin); owned.forEach(release); del(src);
      const cw = Math.min(T, W - tx), ch = Math.min(T, H - ty);
      octx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), x0, y0, tx - x0, ty - y0, cw, ch);
    }
    flush();
    return out;
  }

  /* يشيل الهالات من ناتج الذكاء الاصطناعي (dst) بمقارنته بالأصل (src)، ومن غير ما يلمس قوة الخطوط */
  function dehalo(dst, src, k, region, grain = 0) {
    const R = region || { x:0, y:0, w:dst.width, h:dst.height };
    const T = Math.min(1024, maxTex - 64), a = document.createElement('canvas'), b = document.createElement('canvas');
    const ctx = dst.getContext('2d');
    for (let ty = R.y; ty < Math.min(dst.height, R.y + R.h); ty += T) for (let tx = R.x; tx < Math.min(dst.width, R.x + R.w); tx += T) {
      const w = Math.min(T, R.x + R.w - tx, dst.width - tx), h = Math.min(T, R.y + R.h - ty, dst.height - ty);
      const sx0 = Math.max(0, Math.floor(tx / k) - 4), sy0 = Math.max(0, Math.floor(ty / k) - 4);
      const sx1 = Math.min(src.width, Math.ceil((tx + w) / k) + 4), sy1 = Math.min(src.height, Math.ceil((ty + h) / k) + 4);
      a.width = sx1 - sx0; a.height = sy1 - sy0; a.getContext('2d').drawImage(src, sx0, sy0, a.width, a.height, 0, 0, a.width, a.height);
      b.width = w; b.height = h; b.getContext('2d').drawImage(dst, tx, ty, w, h, 0, 0, w, h);
      const st = upload(a), at = upload(b);
      const bounds = target(a.width, a.height), out = target(w, h, false);
      draw(FS_DH_BOUNDS, { uSrc: st, uGrain: grain }, bounds, a.width, a.height);
      draw(FS_DH_CLAMP, { uImg: at, uB: bounds.tex, uOrg: [tx, ty], uSrcOrg: [sx0, sy0], uK: k }, out, w, h);
      const px = read(out, w, h);
      release(bounds); release(out); del(st); del(at);
      ctx.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), tx, ty);
    }
  }

  Object.assign(api, { init, render, prep, dehalo, Source, upload, dataTex, dataPatch, del, flush });
  return Object.defineProperties(api, { maxTex:{ get:() => maxTex }, lost:{ get:() => gl.isContextLost() } });
})();
