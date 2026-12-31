// LHD exterior study · units in metres · Y up, +Z toward the photo viewpoint.
// All routes and terminal identifiers are illustrative.
function createModel(){
const {cos:C,sin:S,PI,abs,max,min,ceil,round,hypot}=Math,T=2*PI,D=PI/180;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],
dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
len=a=>hypot(...a),unit=a=>mul(a,1/(len(a)||1)),mix=(a,b,k)=>add(a,mul(sub(b,a),k)),
Y=[0,1,0],X=[1,0,0],Z=[0,0,1],up=(a,y)=>add(a,[0,y,0]),pol=(t,r,h,s=0)=>[r*C(t)-s*S(t),h,r*S(t)+s*C(t)];
const steel='b9bab7',light='e6e4dd',silver='d3d2ce',dark='5f6466',shadow='34383e',black='252934',blue='23529d',yellow='ffbf11',red='ac4529',teal='76aea8',orange='f38a23',green='b5cf9f',cream='d1c3a9',gold='c39c54';
const parts=[], routes=[], bounds=[];
function footprint(id,x,z,l,w,low,high,t=0){
 const p=world([x,0,z]);bounds.push({id,x:p[0],z:p[2],w:l,d:w,t:t+angle,low,high})
}

let g, origin=[0,0,0],angle=0;
function group(type,name){g={type,name,p:[],n:[],c:[],i:[]};parts.push(g);return g}
function local(x,z,t,fn){const a=angle,b=origin;origin=world([x,0,z]);angle+=t;fn();angle=a;origin=b}
function world(p){return add(origin,pol(angle,p[0],p[1],p[2]))}
function vertex(p,n,c){
 const rgb=parseInt(c,16),m=[steel,silver,light,dark,shadow,gold].includes(c)?1:.16;
 g.p.push(...p);g.n.push(...n);g.c.push(rgb>>16,(rgb>>8)&255,rgb&255,round(m*255))
}
function quad(a,b,c,d,col){
 const n=unit(cross(sub(b,a),sub(c,a))),i=g.p.length/3;
 for(const p of [a,b,c,d])vertex(p,n,col);
 g.i.push(i,i+1,i+2,i,i+2,i+3)
}
function boxAxes(p,u,v,w,c){
 const h=[u,v,w];
 for(let j=0;j<3;j++){
 let a=h[j],b=h[(j+1)%3],e=h[(j+2)%3];
 for(let s of [-1,1]){
 const f=add(p,mul(a,s)),t=mul(b,s);
 quad(sub(sub(f,t),e),sub(add(f,t),e),add(add(f,t),e),add(sub(f,t),e),c)
 }}
}
function box(x,y,z,l,h,w,c=steel,t=0){boxAxes(world([x,y,z]),pol(angle+t,l/2,0),[0,h/2,0],pol(angle+t,0,0,w/2),c)}
function brace(a,b,w,c=steel,h=w){
 a=world(a);b=world(b);const u=unit(sub(b,a)),v=unit(cross(abs(u[1])>.98?Z:Y,u));
 boxAxes(mix(a,b,.5),mul(sub(b,a),.5),mul(v,w/2),mul(cross(u,v),h/2),c)
}
function rounded(points,r){
 const out=[points[0]];
 for(let i=1;i<points.length-1;i++){
 let a=points[i-1],b=points[i],c=points[i+1],d=min(r,len(sub(a,b))*.42,len(sub(c,b))*.42);
 const p=add(b,mul(unit(sub(a,b)),d)),q=add(b,mul(unit(sub(c,b)),d));
 for(let k=0;k<=5;k++){let t=k/5;out.push(mix(mix(p,b,t),mix(b,q,t),t))}
 }
 out.push(points.at(-1));return out
}
// Parallel-transport cross sections keep elbows smooth.
function sweep(pts,r,col,n=10,caps=true){
 let v,t,u,base=g.p.length/3;
 for(let i=0;i<pts.length;i++){
 let p=pts[i];t=unit(sub(pts[min(i+1,pts.length-1)],pts[max(i-1,0)]));
 u=unit(cross(v||(abs(t[1])>.91?X:Y),t));v=unit(cross(t,u));
 let k=base+i*n;
 for(let j=0;j<n;j++){
 const a=T*j/n,l=add(mul(u,C(a)),mul(v,S(a)));
 vertex(add(p,mul(l,r)),l,col);
 if(i){let a=k+j,b=k+(j+1)%n;g.i.push(a-n,b-n,a,a,b-n,b)}
 }
 if(caps&&(i===0||i===pts.length-1)){
 let f=g.p.length/3,normal=mul(t,i?1:-1);
 for(let j=0;j<n;j++){let a=(k+j)*3;vertex(g.p.slice(a,a+3),normal,col)}
 for(let j=1;j<n-1;j++)g.i.push(f,f+j+(i?0:1),f+j+(i?1:0));
 }
 if(i===0&&caps)base+=n
 }
 // First cap is between rings in the array. Reconnect the initial strip.
 if(caps){
 const m=g.i.length-(pts.length-1)*n*6-(n-2)*3;
 for(let j=m;j<m+6*n;j++)if(g.i[j]>=base&&g.i[j]<base+n)g.i[j]-=n
 }
}
function rod(a,b,r,c=steel,n=10){sweep([world(a),world(b)],r,c,n)}
function cyl(x,y,z,r,h,c=steel,n=24){rod([x,y-h/2,z],[x,y+h/2,z],r,c,n)}
function arc(r,y,a=0,b=T,n=64,x=0,z=0){return Array.from({length:n+1},(_,i)=>add([x,0,z],pol(a+(b-a)*i/n,r,y)))}
function ring(r,y,w,c=steel,x=0,z=0,n=48){sweep(arc(r,y,0,T,n,x,z).map(world),w,c,8,false)}
function band(r0,r1,h0,h1,c,a=0,b=T,n=96,shell=false){
 const closed=abs(b-a-T)<1e-6;
 function face(a,b,c,d,col,skip){
   quad(a,b,c,d,col);
   if(skip)g.i.length-=6;
 }
 for(let j=0;j<n;j++){
 let t=a+(b-a)*j/n,q=a+(b-a)*(j+1)/n;
 const p=[[r1,h0],[r1,h1],[r0,h1],[r0,h0]],A=p.map(([r,h])=>world(pol(t,r,h))),B=p.map(([r,h])=>world(pol(q,r,h)));
 for(let k=0;k<4;k++){let l=(k+1)%4;face(A[k],A[l],B[l],B[k],c,shell&&((k===1&&h1<7.93)||(k===3&&h0>1.05)))}
 if(j===0)face(...A.slice().reverse(),c,closed);if(j===n-1)face(...B,c,closed)
 }}
function flange(p,d,r,w=.085,n=16){
 let a=unit(d);
 for(let [s,h,k,c] of [[0,.55,1.31,dark],[-.47,.44,1.43,light],[.47,.44,1.43,silver]])
 rod(add(p,mul(a,w*(s-h/2))),add(p,mul(a,w*(s+h/2))),r*k,c,n)
}
function route(label,points,r,wire=false,col=light,elbow=.34,clamps=true){
 const old=g,id=(wire?'C-':'P-')+String(1+routes.filter(v=>v.wire===wire).length).padStart(3,'0');
 const pts=(elbow?rounded(points,elbow):points).map(world);
 group(wire?'wire':'pipe',id+' '+label);
 let length=0;for(let i=1;i<pts.length;i++)length+=len(sub(pts[i],pts[i-1]));
 const data={id,label,pts,r,wire,length,part:parts.length-1};
 routes.push(data);sweep(pts,r,col,r>.19?24:r>.075?14:9);
 if(clamps){
 for(let i=1;i<points.length;i++){
 let a=points[i-1],b=points[i],l=len(sub(b,a)),d=unit(sub(b,a));
 if(l<1.2)continue;
 let n=ceil(l/(r>.16?1.1:2.1));
 for(let j=0;j<n;j++){
 let p=mix(a,b,(j+.5)/n);
 if(!wire&&r>=.095&&j%4===0)flange(p,d,r,min(.115,r*.66));
 else rod(add(p,mul(d,-.024)),add(p,mul(d,.024)),r*1.17,wire?dark:steel,10)
 }
 }
 }
 g=old;return data
}
function rail(a,b,h=.97){
 const count=ceil(len(sub(a,b))/1.45);
 for(let k=0;k<=count;k++){let p=mix(a,b,k/count);rod(p,up(p,h),.026,silver,7)}
 for(let y of [h*.48,h])rod(up(a,y),up(b,y),.025,light,8);
 brace(up(a,.065),up(b,.065),.041,steel,.13)
}
function frame(x,y,z,l,h,w,s=.105,diag=true){
 for(let f of [-1,1]){
 for(let e of [-1,1])box(x+e*l/2,y+h/2,z+f*w/2,s,h,s);
 for(let H of [y,y+h]){box(x,H,z+f*w/2,l+s,s,s);box(x+f*l/2,H,z,s,s,w)}
 if(diag)brace([x-l/2,y,z+f*w/2],[x+l/2,y+h,z+f*w/2],s*.72)
 }}
function plate(x,y,z,l,w,n=6,c=light){
 box(x,y-.115,z,l,.2,w,dark);
 for(let j=0;j<n;j++)box(x-l/2+(j+.5)*l/n,y-.03,z,l/n-.018,.06,w,c)
}
function walk(a,b,z,y,w,legs=true){
 plate((a+b)/2,y,z,b-a,w,ceil(b-a));
 for(let f of [-1,1])rail([a,y,z+f*w/2],[b,y,z+f*w/2]);
 if(legs){let n=ceil((b-a)/3.8),s=(b-a)/n;
 for(let j=0;j<n;j++){frame(a+s*(j+.5),.12,z,s,y-.39,w-.18,.18);
 for(let f of [-1,1])brace([a+j*s,y-.3,z+f*(w-.18)/2],[a+(j+1)*s,.18,z+f*(w-.18)/2],.13)}}
}
function cabinet(x,y,z,l,h,w,c){
 box(x,y+h/2,z,l,h,w,c);
 box(x,y+.09,z,l+.08,.18,w+.08,dark);
 box(x,y+h,z,l+.04,.07,w+.04,c);
 for(let f of [-1,1]){
 for(let j=0;j<3;j++){let xx=x+(j-1)*l*.32;
 box(xx,y+h*.53,z+f*(w/2+.014),l*.31,h*.9,.026,c);
 box(xx+.1*l,y+h*.57,z+f*(w/2+.043),.034,.25,.04,dark);
 for(let i=0;i<5;i++)box(xx,y+h*.22+i*.054,z+f*(w/2+.033),l*.2,.018,.02,dark)
 box(xx,y+h*.87,z+f*(w/2+.032),l*.14,.1,.03,light);
 box(xx,y+h*.765,z+f*(w/2+.038),l*.172,.14,.044,shadow);
 for(let k=-1;k<=1;k++)box(xx+k*.115,y+h*.765,z+f*(w/2+.07),.053,.053,.025,[teal,yellow,red][k+1]);
 for(let y1 of [.18,.72])box(xx-l*.144,y+h*y1,z+f*(w/2+.042),.035,.16,.046,steel)
 }}
}
const sec=i=>'上部 '+String(i+1).padStart(2,'0');

// Central cryostat, deck and port assemblies
group('body','Cryostat');
for(let [a,b,y,h,c] of [[1.45,5.5,1.04,.46,dark],[1.34,5.99,1.5,.62,steel],[1.26,6.14,2.12,4.43,steel],[1.24,5.99,6.55,1.15,silver],[1.2,6.73,7.7,.24,dark]])band(a,b,y,y+h,c,0,T,120,true);
for(let y of [1.72,2.32,3.05,5.75,6.42,7.51])band(6.02,6.24,y,y+.096,silver);
for(let j=0;j<4;j++)band(6.1,6.35,6.72+j*.184,6.87+j*.184,red);
for(let i=0;i<40;i++)local(0,0,i*T/40,()=>{
 box(6.15,4.32,0,.065,4.27,.045,dark);
 box(6.31,7.04,0,.24,.85,.085,steel);
 if(i%2===0){
 box(5.08,.54,0,1.19,1.08,.77,'273955');box(5.08,.11,0,1.69,.22,1.04,dark);
 let r=i%4?.55:.76;
 rod([5.82,4.45,0],[6.75,4.45,0],r,silver,32);
 flange([6.59,4.45,0],X,r,.16,32);
 rod([6.745,4.45,0],[6.77,4.45,0],r*.81,shadow,32);
 for(let j=0;j<12;j++)box(6.73,4.45+S(j*T/12)*r*1.2,C(j*T/12)*r*1.2,.09,.07,.07,steel);
 }
});
group('deck','Annular work platform');
for(let i=0;i<80;i++){
 let t=T*i/80;
 for(let j=0;j<3;j++)band(1.28+1.8*j,3.064+1.8*j,7.958,8,i%9===3?'cfcac3':light,t+.0015,t+T/80,2);
 if(i%2===0&&![10,20,46,64].includes(i))rod(pol(t,6.62,8),pol(t,6.62,8.92),.025,silver,8)
}
for(let y of [8.04,8.46,8.92])for(let [a,b] of [[-66,37],[51,79],[89,198],[212,284]])sweep(arc(6.62,y,a*D,b*D,ceil((b-a)/3)),.029,steel,9);
for(let t of [37,51,79,89,198,212,284,294])rod(pol(t*D,6.62,8),pol(t*D,6.62,8.92),.039,silver);
for(let y of [8.12,8.55,8.97])ring(1.28,y,.035,silver);
for(let j=0;j<9;j++)rod(pol(j*T/9,1.28,8),pol(j*T/9,1.28,8.97),.034);
band(6.66,6.69,8.04,8.86,'e2b13e',.92,1.33,24);
for(let j=0;j<4;j++)local(0,0,.975+.1*j,()=>{
 box(6.708,8.45,0,.029,.56,.047,'c89838');
 for(let f of [-1,1])box(6.706,8.45+.23*f,0,.029,.035,.56,'b18634')
})
for(let i=0;i<10;i++)local(0,0,(i*36+16)*D,()=>{
 group('deck','Port '+(i+1));
 const x=4.18;
 cyl(x,8.14,0,1.02,.28,steel,32);
 for(let j=0;j<12;j++)local(x,0,T*j/12,()=>{
 box(.97,8.26,0,.17,.24,.43,j%3===0?steel:red);
 cyl(.87,8.416,0,.048,.09,dark,6)
 });
 cyl(x,8.35,0,.91,.13,silver,36);ring(.83,8.44,.04,light,x,0);
 cyl(x,8.57,0,.51,.34,steel);cyl(x,8.78,0,.63,.11,light);
 for(let j=0;j<16;j++){
 let q=j*T/16;
 cyl(x+C(q)*.719,8.48,S(q)*.719,.035,.12,dark,6);
}
 for(let j=0;j<6;j++){
 let q=j*T/6,xx=x+C(q)*.46,zz=S(q)*.46;
 cyl(xx,8.93,zz,.109,.24,steel,12);cyl(xx,9.06,zz,.149,.07,light,12);
 cyl(xx,9.15,zz,.074,.13,j===2?blue:dark,10);
 }
 let h=[1.72,1.03,2.15,1.4,.8,1.9,1,1.6,1.4,1.12][i];
 cyl(x,8.85+h/2,0,.155,h,silver);
 for(let k=0;k<4;k++)cyl(x,8.99+h*k*.22,0,.188,.047,light,14);
 rod([x,9.24,0],[x+.48,9.24,0],.103,silver);
 flange([x+.36,9.24,0],X,.112);
 rod([x+.47,9.24,0],[x+.54,9.24,0],.107,shadow,12);
 cyl(x+.27,9.38,0,.054,.28,steel,10);cyl(x+.27,9.56,0,.112,.07,i%3===0?red:dark,12);flange([x,9.03+h*.4,0],Y,.184);
 cyl(x,8.95+h,0,.126,.62,yellow,12);cyl(x,9.29+h,0,.145,.07,light,16);
 if(i%3!==1){
 frame(3.38,8.03,0,1.88,2.48,1.76,.042,false);
 rail([2.61,9.57,-.86],[4.33,9.57,-.86],.91);
 for(let k=0;k<3;k++){
 let z=k*.19-.3;
 box(2.59,9.4,z,.33,.67,.121,steel);
 box(2.42,9.39,z,.029,.31,.08,dark)
 }
}
 frame(3.12,8.02,0,1.1,1.77,1.65,.056,false);
 for(let s of [-1,1]){
 box(3.07,9.44,s*.82,1.27,.07,.06);
 cyl(3.27,8.92,s*.56,.13,1.75,silver);
 flange([3.27,9.65,s*.56],Y,.135);
 route(sec(i)+' ／ 分岐管 '+(s>0?'A':'B'),[[4.18,8.82,s*.48],[4.18,9.51,s*.48],[3.27,9.51,s*.48],[3.27,9.51,s*1.09],[2.7,9.51,s*1.09],[2.7,8,s*1.09]],.066,false,silver,.21,false)
 }
 const a=36*D;
 route(sec(i)+' ／ 隣接ポート連絡管',[[3.27,9.73,.56],[3.27,10.14,.56],pol(a/2,3.48,10.14),pol(a,3.27,10.14,-.56),pol(a,3.27,9.73,-.56)],.109);
 for(let j=0;j<2;j++){
 const s=j?.76:-.76;
 route(sec(i)+' ／ 側面引き下ろし '+(j+1),[[4.36,8.4,s*.78],[4.36,9+j*.18,s*.78],[5.43,9+j*.18,s],[5.43,9+j*.18,s*1.71],[6.96+j*.22,9+j*.18,s*1.71],[6.96+j*.22,6.52+j*.18,s*1.71],[6.52,6.52+j*.18,s*.31],[6.4,5.73+j*.22,s*.31],[6.1,5.73+j*.22,s*.31]],.069+j*.017,false,j?silver:steel,.26)
 }
 for(let j=0;j<3;j++){
 let z=1.15+j*.11;
 if(!j){
 box(4.18,9.13,.54,.44,.19,.23,dark);
 cyl(4.18,8.97,.54,.094,.28,steel,10)
 }
 let jack=4.18+(j-1)*.134;
 cyl(jack,9.249,.54,.053,.097,silver,9);
 route(sec(i)+' ／ 計測ケーブル '+(j+1),[[jack,9.29,.54],[jack,9.48+j*.08,.54],[4.56,9.34,z],[4.92,8.35,z],[5.5,8.12,z],[6.58,8.12,z],[6.88,7.64,z],[6.79,6.42,z],[6.34,6.26,z],[6.05,6.26,z]],.037,true,[black,'435e84','8c5934'][j],.35,false)
 }
});
// Tangential arms and radial housings. Approximate positions in the reference view.
function beam(t,offset,size,tag,color){
 local(0,0,t*D,()=>{
 group('machine','Beam line '+tag);
 const start=Math.sqrt(6*6-offset*offset), end=start+size, mid=start+size*.5;
 rod([start-.3,4.47,offset],[end,4.47,offset],.83,silver,32);
 for(let x of [start+.51,start+1.07,end-1.32,end-.56])flange([x,4.47,offset],X,.85,.17,32);
 let a=start+1.7,l=size-4.05;
 for(let f of [-1,1]){
 box(mid,2.86,offset+f*1.29,size,.27,.26,dark);
 frame(mid,.08,offset+f*1.2,l,2.67,.42,.16);
 box(a+l/2,3.09,offset+f*1.22,l,.24,.23,steel)
 }
 box(a+l/2,4.63,offset,l,2.86,2.94,steel);
 const m=round(l/.88);
 for(let k=0;k<m;k++){
 let x=a+l*(k+.5)/m;
 for(let f of [-1,1]){
 let z=offset+f*1.56;
 box(x,4.6,z,l/m-.044,2.69,.21,silver);
 for(let j=0;j<4;j++)box(x,5.32-j*.23,z+f*.145,l/m-.15,.155,.105,light);
 rod([x,4.09,z],[x,4.09,z+f*.42],.174,dark,14);
 flange([x,4.09,z+f*.36],Z,.16,.09,12);
 route(tag+' ／ 側面ケーブル '+(f>0?'A':'B')+(k+1),[[x,4.09,z+f*.37],[x,4.09,z+f*.78],[x,3.71,z+f*1.06],[x,2.54,z+f*.85],[x+.25,2.18,z+f*.14],[x+.25,2.75,offset+f*1.22]],.063,true,k%3===1?'28478b':blue,.36,false)
 }
 box(x,6.05,offset,l/m-.036,.17,2.82,light)
 }
 walk(start+1.64,end-.18,offset-.44,6.38,1.38,false);
 rail([start+1.64,6.38,offset-1.13],[start+1.64,6.38,offset+.25]);
 rail([end-.18,6.38,offset-1.13],[end-.18,6.38,offset+.25]);
 for(let f of [-1,1]){
 box(end-1.34,5.984,offset-.44+f*.58,2.6,.28,.12,dark);
 box(end-.48,5.36,offset-.44+f*.58,.15,1.51,.15,steel);
 }
 footprint('beam '+tag,a+l/2,offset,l,3.68,3.19,6.135);
 footprint('end cabinet '+tag,end+1.66,offset,2.9,3.22,1.1,6.86);
 box(end+1.63,.99,offset,3.17,.25,3.49,steel);
 for(let f of [-1,1])for(let z of [-1,1])box(end+1.63+1.56*f,.061,offset+z*1.755,.34,.13,.34,dark);
 for(let s of [-1,1]){
 for(let k=0;k<2;k++){
 let y=1.84+k*.24;
 rod([end+1.83,y,offset+s*1.49],[end+1.83,y,offset+s*1.68],.104,steel,14)
 }
 for(let j=0;j<2;j++)route(tag+' ／ 下部配管 '+(s>0?'A':'B')+(j+1),[[start,4.45,offset+s*.7],[start+.92,4.45,offset+s*.7],[start+.92,3.21+j*.23,offset+s*2.06],[end+.4,3.21+j*.23,offset+s*2.06],[end+.4,1.84+j*.24,offset+s*2.06],[end+1.83,1.84+j*.24,offset+s*2.06],[end+1.83,1.84+j*.24,offset+s*1.55]],.088,false,silver)
 }
 frame(end+1.63,.1,offset,3.12,7.53,3.51,.15,false);
 cabinet(end+1.66,1.11,offset,2.78,5.41,3.09,color);
 for(let f of [-1,1]){
 box(end+1.56,6.68,offset+f*.88,1.9,.28,.68,dark);
 route(tag+' ／ 上部引き回し '+(f>0?'A':'B'),[[end+.78,6.75,offset+f*.88],[end+.78,7.38,offset+f*.88],[end+2.92,7.38,offset+f*.88],[end+2.92,6.58,offset+f*.88]],.082,true,black)
 }
 })
}
beam(10,3.65,9.5,'右手前',light);
beam(180,3.67,10.45,'左奥',steel);
beam(98,-3.64,9.8,'手前',light);
beam(-15,0,8.24,'右側',orange);
beam(152,0,8.5,'左側',green);
// Service plinths, access ladders and instruments on the beam housings.
group('frame','Equipment access');
let station=0;
for(let [x,z,theta,width,y] of [[-12.27,-7.72,26,2.6,7.65],[5.78,16.71,25,3.9,6.55],[-17.42,5.94,-31,3.32,5.35],[7.89,-6.08,-12,3.2,5.91],[5.18,20.13,63,4.7,6.64],[-2.28,15.96,132,2.7,6.45]]){
 local(x,z,theta*D,()=>{
 footprint('platform '+(++station),0,0,width+.38,1.71,y-.29,y+1.1);
 for(let f of [-1,1])for(let s of [-1,1])box(f*width*.5,.075,s*.78,.247,.19,.25,dark);
frame(0,.16,0,width,y-.389,1.56,.094);
 plate(0,y,0,width,1.64,6);for(let f of [-1,1]){
 rail([-width/2,y,f*.79],[width/2,y,f*.79]);
 rod([width/2+.13,.006,f*.32],[width/2+.13,y+.89,f*.32],.043,steel,8);
 }
 for(let i=0;i<y/.32;i++)rod([width/2+.13,.34+i*.32,-.32],[width/2+.13,.34+i*.32,.32],.027,silver,7);
 for(let j=0;j<2;j++){
 let x=(j?1:-1)*width*.22;
 box(x,y+.34,0,.63,.7,.75,silver);
 box(x,y+.74,0,.67,.1,.79,light);
 box(x,y+.48,.39,.43,.17,.05,dark);
 for(let f of [-1,1])box(x+f*.14,y+.48,.422,.058,.055,.03,f>0?yellow:blue);
 cyl(x,y+.89,.13,.066,.28,silver,10)
 }
 })
}
// Perimeter vessels, their guard cages, valve heads and distribution lines.
function tower(x,z,r,h,id,cap){
 local(x,z,0,()=>{
 group('machine','Vessel '+id);
 footprint(id,0,0,2*r+.16,2*r+.16,1.42,h+.29);
 for(let i=0;i<6;i++){
 let t=T*i/6;
 box(C(t)*(r+.035),h-.98,S(t)*(r+.035),.043,.37,.34,'f3ece2',t);
 box(C(t)*(r+.064),h-.93,S(t)*(r+.064),.026,.086,.27,blue,t);
 }
 for(let i=0;i<4;i++){
 let t=T*i/4;box(C(t)*r*.7,.75,S(t)*r*.7,.31,1.5,.32,dark)
 }
 cyl(0,(h+1.45)/2,0,r,h-1.45,steel,40);
 for(let j=0;j<6;j++){
 let y=1.5+(h-1.56)*j/5;
 cyl(0,y,0,r+.035,j===0||j===5?.16:.043,light,40)
 }
 cyl(0,h+.12,0,r*.91,.22,silver,40);cyl(0,h+.27,0,.54,.21,dark);
 ring(r*.79,h+.37,.085,silver);
 for(let j=0;j<12;j++){
 local(0,0,T*j/12,()=>{
 box(r+.011,h-.86,0,.032,.34,.195,light);box(r+.035,h-.82,0,.024,.11,.06,shadow);
 rod([r+.08,h-.12,0],[r+.08,h+1.23,0],.028,light,7);
 if(j%2===0){
 cyl(r*.66,h+.53,0,.125,.68,silver,12);cyl(r*.66,h+.93,0,.167,.184,cap,12);
 cyl(r*.66,h+1.075,0,.068,.13,dark,8);
 route(id+' ／ 弁まわり '+(j/2+1),[[r*.64,h+.65,0],[r+.26,h+.65,0],[r+.26,h-2.1,0],[r-.021,h-2.1,0]],.052,false,light,.19,false)
 }
 })
 }
 for(let k=0;k<3;k++)ring(r+.08,h+.15+k*.54,.032,silver);
 if(h>8){frame(0,h+.34,0,1.67,1.94,1.56,.053,false);cyl(0,h+1.22,0,.23,1.8,silver)}
 else cyl(0,h+.57,0,.46,.52,cap);
 const t=Math.atan2(z,x),d=hypot(x,z);
 for(let j=0;j<3;j++){
 let a=.33*(j-1),y=2.1+.54*j;
 route(id+' ／ 本体側連絡管 '+(j+1),[pol(t,-r+.064,y,a),pol(t,-r-.61,y,a),pol(t,-r-1,y,a+1),pol(t,7-d,y,a+1),pol(t,7-d,4.37+j*.35,a+1),pol(t,6.106-d,4.37+j*.35,a)],.118,false,silver)
 }
 })
}
tower(7.71,-9.62,1.62,10.27,'奥の縦型槽',yellow);
tower(12.68,1.35,1.43,7.23,'右の縦型槽',steel);
tower(-6.59,9.12,1.55,6.24,'左手前の縦型槽',yellow);
tower(-2.84,9.86,1.34,7.32,'手前の縦型槽',steel);
tower(-0.6,-9.35,1.17,8.43,'奥中央の縦型槽',yellow);
tower(-5.8,-8.53,1.47,8.22,'左奥の縦型槽',silver);
group('frame','Overhead structures');
local(0,0,120*D,()=>{
 walk(1.6,7.33,0,9.85,2.38,false);
 for(let s of [-1,1]){cyl(7.03,4.83,s*1.29,.349,9.66,steel);for(let y of [1,5.5,8.61,9.37])cyl(7.03,y,s*1.29,.395,.11,silver)}
 box(4.52,9.79,0,5.79,.29,2.95,light);
 for(let s of [-1,1]){
 for(let j=0;j<4;j++)box(4.48,10.21+j*.225,s*.621,2.82,.034,.05,steel)
}
for(let j=0;j<5;j++){box(3.4+j*.55,10.42,0,.526,.87,1.21,'494342');box(3.4+j*.55,10.907,0,.513,.09,1.32,j%2?dark:'856356')}
 frame(4.48,9.94,0,3.17,1.3,1.48,.06,false)
});
// Service bridges with continuous stringers, landing gates and supported ends.
function spanDeck(a,b,z,y,w,stop=true){
 walk(a,b,z,y,w,false);
 for(let f of [-1,1]){
 let zz=z+f*(w*.5-.046);
 box((a+b)/2,y-.272,zz,b-a,.15,.115,steel);
 for(let u=a+.04;u<b-.05;u+=1.5)box(u,y+.005,zz-f*.046,.061,.011,.077,yellow);
 }
 if(stop)rail([b,y,z-w*.5],[b,y,z+w*.5]);
 for(let u=a+.6;u<b;u+=1.47)box(u,y-.29,z,.084,.12,w,steel)
}
local(-4.62,2.2,-.155,()=>{
 spanDeck(-10.6,0,0,9.65,1.43,false);
 rail([-10.6,9.65,-.715],[-10.6,9.65,.715]);
 for(let [x,y] of [[-10.25,7.42],[-6.6,6.14],[-3.23,6.14]])for(let f of [-1,1]){
 let z=f*.62,base=x===-10.25?(f<0?6.79:0):y;
 box(x,(9.36+base)/2,z,.16,9.36-base,.16,steel);box(x,base+.047,z,.36,.104,.36,dark);
 brace([x,8.21,z],[x+1.31,9.34,z],.12)
 }
 box(-10.23,7.46,0,.24,.18,1.73,steel);
 box(-6.6,6.229,0,.25,.18,1.74,steel);
for(let x=-9.9;x<-.5;x+=1.4)box(x,9.88,-.04,.085,.47,.65,steel);
 box(-5.4,10.04,-.036,9.84,.048,.66,dark)
});
for(let [degrees,end,w] of [[205,16.1,1.47],[44,18.39,1.51],[-71,14.85,1.26]])local(0,0,degrees*D,()=>{
 spanDeck(6.55,end,0,8,w);
 for(let s of [-1,1]){
 for(let i=0;i<3;i++){
 let x=end-.19-i*(end-7.8)/2,z=s*(w/2-.071);
 box(x,7.13,z,.146,1.24,.146,steel);
 brace([x,6.6,z],[x-.96,7.72,z],.125);
 box(x,6.48,z,.275,.153,.32,dark)
 }
 box((end+7.4)/2,6.39,s*(w/2-.071),end-7.4,.113,.18,dark)
 }
});
// Beam-side pedestals and grounded end columns.
for(let [deg,end,w] of [[205,16.1,1.47],[44,18.39,1.51],[-71,14.85,1.26]])local(0,0,deg*D,()=>{
 for(let s of [-1,1])for(let x of [7.64,end-.19]){
 let z=s*(w*.5-.071);
 let base=x<8&&deg!==-71?6.142:0;
 box(x,(6.41+base)/2,z,.148,6.41-base,.148,steel);box(x,base+.058,z,.339,.127,.339,dark)
 }
});
local(.76,0,PI/2,()=>{
 spanDeck(6.52,14.38,0,8,1.01);
 for(let x=6.96;x<=13.16;x+=1.21){
 box(x,7.768,.48,.124,.18,1.65,steel);
 box(x,8.165,1.07,.112,.78,.116,steel);
 box(x,8.538,1.07,.16,.086,.44,dark);
 }
 for(let x of [7.67,13.88])for(let z of [-.4,.4]){
 box(x,7.12,z,.115,1.28,.124,steel);box(x,6.435,z,.46,.169,.41,dark)
 }
});
for(let z of [13.31,13.77]){
 box(-1.42,4.46,z,.129,8.91,.127,steel);box(-1.42,.069,z,.326,.144,.34,dark)
}
for(let h of [4.45,5.47,8.28])box(-1.25,h,13.73,.49,.093,.128,steel);


for(let j=0;j<6;j++){
 let x=4.53+j*1.62;
 frame(x,7.19,-4,1.6,3.68,1.88,.105);
 if(j===0||j===3||j===5){
 for(let k of [-1,1]){
 let base=j===3&&k===1?6.142:0;
 box(x,(7.2+base)/2,-4+k*.94,.148,7.2-base,.148,steel);box(x,base+.078,-4+k*.94,.38,.16,.38,dark)
 }
 }
 for(let y of [7.27,9.91,10.68])box(x,y,-4,1.6,.12,1.97,silver);
 for(let f of [-1,1])brace([x-.8,10.74,-4+f*.88],[x+.8,6.82,-4+f*.88],.062);
 box(x,9.08,-4,.7,1.28,.92,steel);
 for(let y of [8.51,9.18,9.69])box(x,y,-4,.78,.06,1.04,light);
 for(let k=0;k<3;k++)box(x+.16*k-.16,9.26,-3.45,.062,.3,.13,k===0?gold:dark)
}
for(let j=0;j<3;j++)frame(-7.56+j*1.27,8.12,-5,1.23,3.55,1.65,.085);
box(-6.29,8.02,-5,4.1,.22,1.92,steel);
for(let f of [-1,1]){
 let base=f===1?6.142:0;
 box(-8.11,(8+base)/2,-5+f*.78,.14,8-base,.14,steel);
 box(-8.11,base+.037,-5+f*.78,.32,.09,.32,dark)
}
frame(7.71,.07,-9.62,3.84,11.11,3.77,.14,false);
for(let f of [-1,1]){
 box(7.71,5.13,-9.62+f*1.885,3.98,.18,.18,steel);
 brace([5.79,.22,-9.62+f*1.885],[9.63,5.13,-9.62+f*1.885],.114)
}
// Signature overhead runs and the insulated line above the near bridge.
for(let j=0;j<2;j++){
 let x=7.24+j*.82;
 cyl(3.37+j*.81,8.13,-3.19,.32,.26,silver);
 flange([3.37+j*.81,8.29,-3.19],Y,.275,.096,22);
 route('奥の縦型槽 ／ 太管 '+(j?'B':'A'),[[x,9.79,-8.16],[x,9.79,-6.63+j*.72],[6.9,9.79,-6.01+j*.72],[5.36,9.79,-6.01+j*.72],[3.37+j*.81,9.79,-3.19],[3.37+j*.81,8.16,-3.19]],.274,false,light,.53)
}
route('手前の連絡橋 ／ 主管',[[-.31,8.56,4.24],[-.31,9.15,4.24],[-.31,9.15,5.07],[-.31,8.77,5.52],[-.31,8.77,12.4],[-1.12,8.77,13.27],[-1.12,8.77,13.8],[-1.12,3.82,13.8],[-1.12,3.82,11.85],[-2.84,3.82,11.85],[-2.84,3.82,11.17]],.19,false,light,.4);
box(2.37,8.19,-.58,.54,.38,1.66,steel);
 box(11.35,6.38,-4,.54,.46,1.9,steel);
 for(let f of [-1,1])box(11.35,6.85,-4+f*.86,.103,.594,.111,steel);
for(let j=0;j<4;j++){
 cyl(2.37,8.4,-1.14+j*.37,.17,.1,dark,16);
 let h=11.05+j*.12,z=-3.25-j*.47;
 route('右奥の架台 ／ 横引き管 '+(j+1),[[2.37,8.4,-1.14+j*.37],[2.37,h,-1.14+j*.37],[3.59,h,-1.14+j*.37],[6.47,h,z],[12.31,h,z],[12.31,7.52,z],[11.35,7.52,z],[11.35,6.607,z]],j===0?.177:.124,false,light,.45);
}
box(3.68,8.18,1.85,.29,.367,1.16,steel);
 for(let i=0;i<5;i++){
 let h=9.64+.17*i;
 route('中央上部 ／ 橋渡し管 '+(i+1),[[-6.47+i*.34,8.41,-7.89],[-6.47+i*.34,h,-7.89],[-6.47+i*.34,h,-4.6],[-4.74+i*.34,h,-2.83],[-4.74+i*.34,h,-.65],[-3.51,h,.36+i*.19],[2.14,h,.36+i*.19],[3.68,h,1.47+i*.19],[3.68,8.36,1.47+i*.19]],i===0?.103:.061,false,i%2?steel:silver,.3)
}
box(-3.55,10.36,3.55,.36,.31,.78,dark);
box(-3.31,10.36,3.55,.173,.24,.72,steel);
box(-3.43,10.14,3.55,.135,.47,.59,steel);
local(-15.4,2.23,-80*D,()=>box(-1.284,4.685,1.42,.64,.177,.219,steel));
for(let i=0;i<4;i++){
 let z=2+i*.14;
 route('左の連絡橋 ／ ケーブル '+(i+1),[[-14.194-i*.022,4.77,3.54+i*.131],[-14.194-i*.022,9.95,3.54+i*.131],[-12.59,10.12,z+1.25],[-5.18,10.12,z],[-4.21,10.13,2.47+i*.12],[-3.73,10.41,3.34+i*.14]],.048,true,i===2?'854434':black,.37)
}

// Auxiliary cabinets, cable trays, concrete gallery and ventilation ducts.
let rackNum=0;
for(let [x,z,t,h,c] of [[-10.95,10.26,-27,5.87,green],[16.01,1.08,90,6.17,green],[-4,-13,18,7.03,orange],[-9.96,-9.88,56,6.67,orange],[14.34,-8.38,106,7.1,orange],[-6.97,13.5,-38,4.97,steel],[6.46,14.13,29,5.55,steel],[12.05,10.39,-74,5.74,steel],[1.41,-14.3,2,6.82,light],[-15.4,2.23,-80,6.62,steel]]){
 local(x,z,t*D,()=>{
group('machine','Control skids '+(++rackNum));
 footprint('control '+rackNum,0,0,3.34,2.64,h-2.38,h+.165);
 frame(0,.08,0,3.24,h-2.52,2.6,.16);
 box(0,h-2.42,0,3.4,.096,2.74,dark);
 for(let f of [-1,1])for(let z of [-1,1])box(f*1.62,.058,z*1.3,.31,.122,.32,dark);
 cabinet(0,h-2.38,0,3.22,2.51,2.51,c);
 for(let s of [-1,1]){
 box(0,h+.34,s*.68,2.32,.37,.52,silver);
 for(let j=0;j<7;j++)box(-.98+j*.326,h+.53,s*.68,.12,.02,.39,dark);
 route('周辺盤 '+rackNum+' ／ 背面ケーブル '+(s>0?'A':'B'),[[-.78,h+.42,s*.74],[-.78,h+1.05,s*.74],[1.77,h+1.05,s*.74],[1.77,h-2.52,s*.74],[1.15,h-3.02,s*.74],[-.33,h-3.02,s*.74],[-.33,h-2.24,s*.74]],.052,true,black,.34)
 }
 })
}
// Low distribution racks sit beneath the beam housings, not across them.
for(let i=0;i<10;i++)local(0,0,(i*36+2)*D,()=>{
 group('frame','Distribution stand '+(i+1));
 let x=7.18;
 footprint('distribution '+i,x,0,.79,1.28,0,1.33);
 frame(x,.06,0,.66,1.25,1.19,.08,false);
 box(x,.69,0,.61,1.14,1.04,steel);
 for(let f of [-1,1])for(let j=0;j<3;j++){
 let y=.38+.34*j;
 rod([x,y,.48*f],[x,y,.79*f],.118,dark,12);
 flange([x,y,.675*f],Z,.113,.081,12);
 }
 for(let j=0;j<3;j++){
 let y=.38+.34*j;
 const pts=[[x,y,.74],[x,y,1.21],...arc(7.31,y,11*D,25*D,5),pol(36*D,x,y,-1.21),pol(36*D,x,y,-.74)];
 route('周囲架台 '+(i+1)+' ／ 連絡管 '+(j+1),pts,.083,false,j===1?steel:silver,.115);
 }
 let p=pol(18*D,7.31,0);local(p[0],p[2],18*D,()=>{
 box(-.16,.62,0,.08,1.24,.105,steel);
 for(let k=0;k<3;k++)box(0,.277+.34*k,0,.43,.047,.104,steel);
 box(-.16,.043,0,.39,.09,.28,dark)
 })
});

group('frame','Rack extensions');
let rackId=0;
for(let [x,z,t] of [[-8.22,-13.03,13],[-11.47,0.85,96],[8.4,9.7,-26],[11.41,-8.19,-68],[-3.7,14.26,-42],[9.52,12.87,50],[3.07,-11.62,3]]){
local(x,z,t*D,()=>{
 let deckHeight=[1,2,6].includes(rackId)?3.86:5.57;
 let drop=5.57-deckHeight;
 footprint('rack '+(++rackId),0,0,3.82,1.86,5.36-drop,7.65-drop);
 for(let f of [-1,1])for(let s of [-1,1])box(f*1.81,.09,s*.855,.275,.22,.275,dark);
frame(0,.2,0,3.62,5.25-drop,1.71,.116);
 frame(0,5.45-drop,0,3.62,2.16,1.71,.071,false);
 plate(0,deckHeight,0,3.8,1.82,7,steel);
 for(let s of [-1,1])rail([-1.86,deckHeight,s*.88],[1.86,deckHeight,s*.88]);
 for(let j=0;j<4;j++){
 let u=j*.79-1.16;
 box(u,6.21-drop,0,.72,1.23,.94,j%2?steel:silver);
 for(let k=0;k<4;k++)box(u,5.89-drop+k*.205,.49,.61,.141,.09,k===2?dark:light);
 box(u,6.31-drop,.553,.23,.087,.058,black);
 for(let k=0;k<3;k++)cyl(u,6.95-drop,.32-k*.28,.076,.31,k===0?gold:steel,8)
 }
})
}
// Wall gallery. Local +X faces a wall, +Z is the direction along it.
// Four straight spans, four square turning bays, two ground and two upper staircases.
const hallAngle=29*D,inner=21,outer=23,walkY=5.82,stairs=[];
group('floor','Floor');
local(0,0,hallAngle,()=>{
 for(let j=-12;j<12;j++)for(let k=-12;k<12;k++)box(2*j+1,-.129,2*k+1,1.994,.25,1.994,(j+k)%2?'b7aa92':'b9ac95');
 // Painted circulation strip with diagonal markings at the stair approaches.
 for(let j=0;j<4;j++)local(0,0,j*PI/2,()=>{
 const lower=j%2===0;
 const y0=lower?0:walkY,y1=lower?walkY:9.48,rise=(y1-y0)/(lower?34:22),going=.285,n=lower?17:11;
 const x=20.16,base=-8.35,mid=base+n*going,mid2=mid+1.58,top=mid2+n*going,exit=top+1.74,entry=base-1.74;
 const gap0=lower?top:entry,gap1=lower?exit:base;
 group('floor','Aisle '+j);
 box(18.99,.002,0,.072,.01,38,yellow);
 for(let k=-9;k<=9;k++)box(20.97,.003,k*2,.083,.011,1.42,light);
 if(lower)for(let k=0;k<7;k++)box(19.62+k*.19,.008,entry+.42,.082,.012,.74,yellow,.48);
 group('wall','Concrete '+j);g.wall=pol(angle,1,0);
 for(let i=-5;i<5;i++){
 const z=2.3+i*4.6;
 for(let h=0;h<5;h++)box(23.21,1.8+h*3.6,z,.42,3.587,4.586,(i+h)%3?cream:'dacdb5');
 box(22.965,8.92,i*4.6,.068,17.8,.104,cream);
 if(lower){
 box(22.17,10.18,z,1.58,1.47,4.59,steel);
 for(let f of [-1,1]){
 rod([21.44,10.16,z+f*1.13],[20.54,10.16,z+f*1.13],.384,silver,24);
 rod([20.55,10.16,z+f*1.13],[20.47,10.16,z+f*1.13],.327,dark,24);
 for(let k=-2;k<=2;k++)box(20.447,10.16+.1*k,z+f*1.13,.04,.025,.46,silver)
 }
 }
 }
 for(let h of [2.55,12.73,15.13])box(22.89,h,0,.2,.115,45.8,steel);
 box(22.04,14.21,0,1.76,1.38,44.1,steel);
 for(let i=-21;i<=21;i++)box(22.04,14.21,i,1.81,1.435,.045,silver);
 if(j===2){
 box(22.08,12.02,-14,1.75,3.92,2.26,steel);
 for(let h=10.75;h<14.2;h+=.46)box(22.08,h,-14,1.79,.044,2.3,silver)
 }
 // Keep stairs and galleries independent of automatic wall hiding.
 group('gallery','Gallery '+(j+1));g.outer=pol(angle,1,0);
 function slab(x0,x1,z0,z1,y){
  box((x0+x1)/2,y-.111,(z0+z1)/2,x1-x0,.218,z1-z0,teal);
  box((x0+x1)/2,y-.019,(z0+z1)/2,x1-x0-.015,.038,z1-z0-.012,'a7c9c4');
 }
 slab(inner,outer,inner,outer,walkY);
 for(let i=0;i<28;i++){
 let z=-inner+1.5*i;
 slab(inner,outer,z,z+1.5,walkY);
 if(i%2===0){
 brace([22.93,4.09,z],[21.11,5.61,z],.122);
 box(22,5.53,z,1.99,.136,.15,steel)
 }
 }
 // No rails across corner bays or at the stair openings.
 for(let [a,b] of [[-inner,gap0],[gap1,inner]]){
 rail([inner,walkY,a],[inner,walkY,b],1.08);
 box(inner-.012,walkY+.23,(a+b)/2,.041,.44,b-a,teal);
 rod([inner,walkY+1.08,a],[inner,walkY+1.08,b],.039,teal,9)
 }
 for(let i=-7;i<=7;i++)box(21.16,walkY+.003,i*2.7,.04,.009,2.55,'efde9b');
 // Two flights rise exactly from the start surface to the end surface.
 stairs.push({base,mid,mid2,top,exit,entry,n,rise,going,x,y0,y1,angle,lower,gap0,gap1});
 if(!lower)slab(19.32,inner,entry,base,y0);
 else box(x,-.001,(base+entry)/2,1.68,.012,base-entry,'ada28c');
 slab(19.32,inner,mid,mid2,y0+n*rise);
 slab(19.32,lower?inner:outer,top,exit,y1);
 for(let [z,y] of [[base,y0],[mid2,y0+n*rise]]){
 for(let k=0;k<n;k++){
 const h=y+(k+1)*rise,p=z+(k+.5)*going;
 box(x,h-.042,p,1.6,.084,going+.004,teal);
 box(x,h-.012,p,1.58,.024,going-.009,'cbd9d5');
 box(x,h+.004,p-going/2+.029,1.58,.011,.051,yellow);
 box(x,h-rise/2,p-going/2+.013,1.57,rise,.026,'7da8a1')
 }
 for(let f of [-1,1]){
 let xx=x+f*.8;
 brace([xx,y-.04,z],[xx,y+n*rise-.04,z+n*going],.095,teal,.18);
 rail([xx,y,z],[xx,y+n*rise,z+n*going],1.06);
 rod([xx,y+1.06,z],[xx,y+n*rise+1.06,z+n*going],.035,teal,10)
 }
 }
 const ym=y0+n*rise;
 for(let f of [-1,1])rail([x+f*.8,ym,mid],[x+f*.8,ym,mid2],1.06);
 rail([19.36,y1,top],[19.36,y1,exit],1.06);
 rail([19.36,y1,exit],[lower?inner:22.9,y1,exit],1.06);
 if(!lower){
 rail([19.36,y0,entry],[19.36,y0,base],1.06);
 rail([19.36,y0,entry],[inner,y0,entry],1.06);
 rail([20.96,y1,top],[22.9,y1,top],1.06);
 let doorZ=(top+exit)*.5;
 box(22.935,y1+1.19,doorZ,.12,2.38,1.58,dark);
 box(22.856,y1+1.15,doorZ,.059,2.3,1.39,'59877e');
 box(22.817,y1+1.59,doorZ,.036,.67,.67,shadow);
 box(22.786,y1+1.61,doorZ,.032,.56,.58,'a4c6ca');
 box(22.77,y1+1,doorZ-.46,.081,.042,.21,light);
 box(22.823,y1+2.56,doorZ,.1,.21,.68,'3fa477');
 }else{
 for(let f of [-1,1])box(x+.82*f,.059,base,.21,.119,.38,dark)
 }
 for(let [z,h] of [[mid+.12,ym],[mid2-.12,ym],[top+.12,y1],[exit-.12,y1],...(!lower?[[base-.12,y0],[entry+.12,y0]]:[])]){
 for(let f of [-1,1]){
 let xx=x+f*.76;box(xx,(h-.18)/2,z,.112,h-.18,.112,steel);
 box(xx,.052,z,.28,.112,.28,dark)
 }
 box(x,h-.24,z,1.68,.14,.15,steel)
 }
 })
});


return {parts,routes,stairs,bounds,hallAngle,sweepMesh(points,r,c){let old=g;g={p:[],n:[],c:[],i:[]};sweep(points,r,c,12);const a=g;g=old;return a}}
}
if(typeof module!=='undefined')module.exports=createModel;

