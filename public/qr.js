/* small QR code generator (byte mode, error correction L or M, versions 1-10). window.qrSvg(text, px) returns an <svg> string */
(function(){
var ECC={L:{f:1,per:[7,10,15,20,26,18,20,24,30,18],blk:[1,1,1,1,1,2,2,2,2,4]},M:{f:0,per:[10,16,26,18,24,16,18,22,22,26],blk:[1,1,1,2,2,4,4,4,5,5]}};
function mul(x,y){var z=0;for(var i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x}return z}
function divisor(d){var r=[];for(var i=0;i<d-1;i++)r.push(0);r.push(1);var root=1;for(i=0;i<d;i++){for(var j=0;j<r.length;j++){r[j]=mul(r[j],root);if(j+1<r.length)r[j]^=r[j+1]}root=mul(root,2)}return r}
function rem(data,div){var r=div.map(function(){return 0});data.forEach(function(b){var f=b^r.shift();r.push(0);div.forEach(function(c,i){r[i]^=mul(c,f)})});return r}
function raw(v){var r=(16*v+128)*v+64;if(v>=2){var n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36}return r}
function utf8(s){return Array.prototype.slice.call(unescape(encodeURIComponent(s))).map(function(c){return c.charCodeAt(0)})}
function align(v){if(v==1)return[];var n=Math.floor(v/7)+2,size=v*4+17,step=Math.ceil((v*4+4)/(n*2-2))*2,r=[6];for(var p=size-7;r.length<n;p-=step)r.splice(1,0,p);return r}
function make(text,lv){var e=ECC[lv||"M"],bytes=utf8(text),v,cap;
 for(v=1;v<=10;v++){cap=Math.floor(raw(v)/8)-e.per[v-1]*e.blk[v-1];var need=4+(v<=9?8:16)+bytes.length*8;if(need<=cap*8)break}
 if(v>10)throw new Error("too long");
 var bits=[];function put(val,len){for(var i=len-1;i>=0;i--)bits.push((val>>>i)&1)}
 put(4,4);put(bytes.length,v<=9?8:16);bytes.forEach(function(b){put(b,8)});
 var cb=cap*8;put(0,Math.min(4,cb-bits.length));put(0,(8-bits.length%8)%8);
 for(var pad=0xEC;bits.length<cb;pad^=0xEC^0x11)put(pad,8);
 var data=[];for(var i=0;i<bits.length;i+=8){var x=0;for(var j=0;j<8;j++)x=(x<<1)|bits[i+j];data.push(x)}
 var nb=e.blk[v-1],eccLen=e.per[v-1],rawCw=Math.floor(raw(v)/8),nShort=nb-rawCw%nb,shortLen=Math.floor(rawCw/nb),blocks=[],div=divisor(eccLen),k=0;
 for(i=0;i<nb;i++){var dl=shortLen-eccLen+(i<nShort?0:1),dat=data.slice(k,k+dl);k+=dl;var ecc=rem(dat,div);if(i<nShort)dat.push(0);blocks.push(dat.concat(ecc))}
 var all=[];for(i=0;i<blocks[0].length;i++)blocks.forEach(function(b,j){if(i!=shortLen-eccLen||j>=nShort)all.push(b[i])});
 var size=v*4+17,m=[],fn=[];for(i=0;i<size;i++){m.push(new Array(size).fill(false));fn.push(new Array(size).fill(false))}
 function set(x,y,c){m[y][x]=c;fn[y][x]=true}
 for(i=0;i<size;i++){set(6,i,i%2==0);set(i,6,i%2==0)}
 function finder(x,y){for(var dy=-4;dy<=4;dy++)for(var dx=-4;dx<=4;dx++){var d=Math.max(Math.abs(dx),Math.abs(dy)),xx=x+dx,yy=y+dy;if(xx>=0&&xx<size&&yy>=0&&yy<size)set(xx,yy,d!=2&&d!=4)}}
 finder(3,3);finder(size-4,3);finder(3,size-4);
 var ap=align(v),na=ap.length;
 for(i=0;i<na;i++)for(j=0;j<na;j++){if((i==0&&j==0)||(i==0&&j==na-1)||(i==na-1&&j==0))continue;for(var dy=-2;dy<=2;dy++)for(var dx=-2;dx<=2;dx++)set(ap[i]+dx,ap[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!=1)}
 function fmt(mask){var d=(e.f<<3)|mask,r=d;for(var q=0;q<10;q++)r=(r<<1)^((r>>>9)*0x537);var b=((d<<10)|r)^0x5412;function g(q){return((b>>>q)&1)!=0}
  for(q=0;q<=5;q++)set(8,q,g(q));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(q=9;q<15;q++)set(14-q,8,g(q));
  for(q=0;q<8;q++)set(size-1-q,8,g(q));for(q=8;q<15;q++)set(8,size-15+q,g(q));set(8,size-8,true)}
 fmt(0);
 if(v>=7){var r2=v;for(i=0;i<12;i++)r2=(r2<<1)^((r2>>>11)*0x1F25);var vb=(v<<12)|r2;for(i=0;i<18;i++){var c=((vb>>>i)&1)!=0,a=size-11+i%3,b2=Math.floor(i/3);set(a,b2,c);set(b2,a,c)}}
 var n=0;for(var right=size-1;right>=1;right-=2){if(right==6)right=5;for(var vert=0;vert<size;vert++)for(j=0;j<2;j++){var x=right-j,up=((right+1)&2)==0,y=up?size-1-vert:vert;if(!fn[y][x]&&n<all.length*8){m[y][x]=((all[n>>>3]>>>(7-(n&7)))&1)!=0;n++}}}
 function inv(mk,x,y){switch(mk){case 0:return(x+y)%2==0;case 1:return y%2==0;case 2:return x%3==0;case 3:return(x+y)%3==0;case 4:return(Math.floor(x/3)+Math.floor(y/2))%2==0;case 5:return x*y%2+x*y%3==0;case 6:return(x*y%2+x*y%3)%2==0;default:return((x+y)%2+x*y%3)%2==0}}
 function apply(mk){for(var y=0;y<size;y++)for(var x=0;x<size;x++)if(!fn[y][x]&&inv(mk,x,y))m[y][x]=!m[y][x]}
 function pen(){var p=0,y,x,run,dark=0;for(y=0;y<size;y++){run=1;for(x=1;x<size;x++){if(m[y][x]==m[y][x-1]){run++;if(run==5)p+=3;else if(run>5)p++}else run=1}}
  for(x=0;x<size;x++){run=1;for(y=1;y<size;y++){if(m[y][x]==m[y-1][x]){run++;if(run==5)p+=3;else if(run>5)p++}else run=1}}
  for(y=0;y<size-1;y++)for(x=0;x<size-1;x++)if(m[y][x]==m[y][x+1]&&m[y][x]==m[y+1][x]&&m[y][x]==m[y+1][x+1])p+=3;
  for(y=0;y<size;y++)for(x=0;x<size;x++)if(m[y][x])dark++;p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10;return p}
 var best=0,bp=1e9;for(var mk=0;mk<8;mk++){apply(mk);fmt(mk);var pp=pen();if(pp<bp){bp=pp;best=mk}apply(mk)}
 apply(best);fmt(best);return m}
window.qrMatrix=make;
window.qrSvg=function(text,px,lv){var m=make(text,lv),n=m.length,q=3,d="";for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(m[y][x])d+="M"+(x+q)+" "+(y+q)+"h1v1h-1z";return'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+(n+2*q)+" "+(n+2*q)+'" width="'+px+'" height="'+px+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>'};
})();
