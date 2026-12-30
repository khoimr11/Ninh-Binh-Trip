"use strict";
/* Tường gạch pastel, nắng, bóng lá và tấm kính lỏng (WebGL2). Không có WebGL2 thì trang vẫn chạy với nền ảnh. */
const glass = (() => {
  const cv = document.getElementById("glass"), gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  const G = { p: 0, show: 0, want: 0, card: null, pill: null, ok: !!gl, light: [0, 0] };
  if (!gl) return G;
  const FS = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 R,uC,uH,uPc,uPh,uL; uniform float T,P,S,D; uniform sampler2D wall,leaf,inn,gly;
float ss(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}
float box(vec2 q,vec2 h,float r){q=abs(q)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec3 below(vec2 x,float b){                      // cảnh phía sau kính, b = độ nhoè (px)
  vec2 a=vec2(1080.,2340.),k=R/a;float s=max(k.x,k.y);vec2 u=(x-R*.5+uL*7.*D)/(a*s*1.03)+.5;
  vec3 c=textureLod(wall,u,log2(max(1.,b/s*.7))).rgb;
  vec2 q=x/R.x;float w=sin(T*.55)*.012+sin(T*.93+1.)*.007;mat2 m=mat2(cos(w),-sin(w),sin(w),cos(w));
  float l=textureLod(leaf,m*(q*vec2(.92,.80)+vec2(.0,-.02))+vec2(sin(T*.4)*.006,0.)+uL*.01,1.+b*.05).r;
  float l2=textureLod(leaf,m*(vec2(1.05,1.62)-q*vec2(.70,.62))+vec2(sin(T*.31+2.)*.008,0.),3.+b*.05).r;
  float sun=ss(1.5,.1,length(q-vec2(.12,.10)));c*=1.+sun*.10*vec3(1.,.86,.62);
  c*=mix(vec3(1.),vec3(.74,.72,.86),clamp(l*.62+l2*.40,0.,.75));
  if(S>.001){vec2 z=x-uC;float d=box(z,uH,26.*D);float sh=ss(60.*D,-20.*D,box(z-vec2(6.,20.)*D,uH,30.*D));c*=1.-.30*sh*S*vec3(.9,1.,.8);
    float e=ss(.8+b,-.8-b,d)*S;if(e>0.){vec3 i=textureLod(inn,(z/uH)*.5+.5,log2(max(1.,b*.9*1080./(uH.x*2.)))).rgb;c=mix(c,i,e);}}
  return c;}
void main(){vec2 x=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);vec3 c=below(x,0.);
  if(S>.001){
    float e=P*P*(3.-2.*P),ey=clamp(e*1.12,0.,1.),ex=clamp(e*1.0,0.,1.);
    vec2 h=vec2(mix(uH.x+10.*D,uPh.x,ex*ex),mix(uH.y+10.*D,uPh.y,ey)),cc=vec2(uC.x,mix(uC.y,uPc.y,ey));float r=min(mix(36.*D,uPh.y,e),min(h.x,h.y));
    float wob=sin(P*3.14159);h.x*=1.-.05*wob;
    vec2 z=x-cc;float d=box(z,h,r);
    float sh=ss(46.*D,-10.*D,box(z-vec2(0.,16.)*D,h,r));c*=1.-.20*sh*step(0.,d)*S*vec3(.8,1.,.7);
    if(d<1.5){vec2 E=vec2(.75,0.);vec2 n=vec2(box(z+E.xy,h,r)-box(z-E.xy,h,r),box(z+E.yx,h,r)-box(z-E.yx,h,r));float nL=length(n);n=nL>.3?n/nL:vec2(0.);
      float bw=mix(30.,20.,e)*D,t=clamp(-d/bw,0.,1.),sl=pow(1.-t,2.4);vec2 off=-n*sl*46.*D;
      float fr=ss(.62,.0,P),g=0.,ga=0.;vec2 gn=vec2(0.);vec2 gu=(x-uC)/(uH+10.*D)*.5+.5;float ge=ss(.42,.02,P);
      if(ge>0.&&all(greaterThan(gu,vec2(0.)))&&all(lessThan(gu,vec2(1.)))){vec2 px=vec2(3.)/vec2(textureSize(gly,0));vec4 q=texture(gly,gu);gn=vec2(texture(gly,gu+vec2(px.x,0.)).g-texture(gly,gu-vec2(px.x,0.)).g,texture(gly,gu+vec2(0.,px.y)).g-texture(gly,gu-vec2(0.,px.y)).g)*ge;g=q.r*ge;ga=q.b*ge;off+=gn*62.*D;}
      float bl=mix(0.,24.*D,fr)*(1.-.72*g);vec3 s=vec3(0.),w=vec3(0.);float ja=fract(sin(dot(x,vec2(12.98,78.2)))*43758.5)*6.283;
      for(int i=0;i<11;i++){float f=(float(i)+.5)/11.;vec3 ch=clamp(1.-abs(f*2.-vec3(.35,1.,1.65))*1.15,0.,1.)+.05;float a=float(i)*2.39996+ja;vec2 sp=vec2(cos(a),sin(a))*sqrt(f)*bl;s+=below(x+off*(1.+(f-.5)*.26)+sp,bl*.55)*ch;w+=ch;}
      s/=w;vec3 v=s;float lum=dot(v,vec3(.3,.6,.1));v=mix(vec3(lum),v,1.22);v=mix(v,vec3(1.),.05+.26*fr*(1.-.55*g));
      vec2 ld=normalize(vec2(-.6,-.8)+uL*1.3+vec2(sin(T*.35),cos(T*.28))*.22);float nl=dot(n,ld);
      float rim=ss(2.4*D,.2*D,abs(-d-1.3*D));v+=rim*(.22+.85*pow(max(nl,0.),2.)+.50*pow(max(-nl,0.),3.));
      v+=sl*sl*(.20*max(nl,0.)+.10*max(-nl,0.));v-=sl*(1.-sl)*.10*max(-nl,0.);
      float gm=length(gn);if(gm>.002){vec2 gd=gn/gm;float k=clamp(gm*3.2,0.,1.);float a=dot(-gd,ld);v+=k*(.75*pow(max(a,0.),2.)+.30*pow(max(-a,0.),3.));v-=k*.16*max(-a,0.);}
      v+=g*.05;v=mix(v,vec3(.27,.23,.38),ga*.92);
      vec2 b=z/h;float band=dot(b,normalize(vec2(1.,.45)))-(-1.6+mod(T*.17+uL.x*.6,1.)*3.6);v+=.12*exp(-band*band*26.)*(1.-.4*e);
      c=mix(c,v,ss(.9,-.9,d)*S);}
  }
  c+=(fract(sin(dot(x+T,vec2(91.3,47.7)))*43758.5)-.5)/170.;o=vec4(c,1.);}`;
  const VS = "#version 300 es\nin vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const sh = (t, s) => { const k = gl.createShader(t); gl.shaderSource(k, s); gl.compileShader(k); if (!gl.getShaderParameter(k, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(k)); return k; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "a"); gl.vertexAttribPointer(gl.getAttribLocation(pr, "a"), 2, gl.FLOAT, false, 0, 0);
  const U = {}, u = n => U[n] ??= gl.getUniformLocation(pr, n);
  const names = ["wall", "leaf", "inn", "gly"], tx = names.map((n, i) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(i ? [0, 0, 0, 255] : [240, 222, 226, 255])); gl.uniform1i(u(n), i); return t;
  });
  G.tex = (n, src) => { const i = names.indexOf(n); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
  for (const [n, f] of [["wall", "wall.jpg"], ["leaf", "leaf.jpg"]]) { const i = new Image(); i.onload = () => G.tex(n, i); i.src = f; }
  let lt = [0, 0], q = 0, slow = 0, last = 0;
  addEventListener("pointermove", e => { lt = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
  const D0 = () => Math.min(2, devicePixelRatio || 1) * (1 - q);
  function frame(t) {
    G.raf = requestAnimationFrame(frame);
    if (cv.hidden || document.hidden) { last = 0; return; }
    if (last && t - last > 34) { if (++slow > 40 && q < .45) { q += .15; slow = 0; } } else slow = Math.max(0, slow - 1); last = t;   /* máy yếu: giảm độ phân giải, giữ mượt */
    const d = D0(), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); G.show += (G.want - G.show) * .07; G.light = G.light.map((v, i) => v + (lt[i] - v) * .06);
    const c = G.card || { x: innerWidth / 2, y: innerHeight / 2, w: 300, h: 420 }, b = G.pill || { x: innerWidth / 2, y: innerHeight - 70, w: 190, h: 56 };
    gl.uniform2f(u("R"), w, h); gl.uniform1f(u("D"), d); gl.uniform1f(u("T"), t / 1000); gl.uniform1f(u("P"), G.p); gl.uniform1f(u("S"), G.want || G.show > .004 ? G.show : 0);
    gl.uniform2f(u("uC"), c.x * d, c.y * d); gl.uniform2f(u("uH"), c.w * d / 2, c.h * d / 2); gl.uniform2f(u("uPc"), b.x * d, b.y * d); gl.uniform2f(u("uPh"), b.w * d / 2, b.h * d / 2); gl.uniform2f(u("uL"), ...G.light);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  requestAnimationFrame(frame);
  return G;
})();
