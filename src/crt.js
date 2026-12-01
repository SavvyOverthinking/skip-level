/* SKIP LEVEL — CRT post-process (curvature, scanlines, aperture grille, bloom). Falls back to plain 2D scaling without WebGL.
   With the CRT switched off the same shader runs with every effect at zero: a clean nearest-neighbour scale. */
(function () {
  'use strict';
  const SL = window.SL || (window.SL = {});
  const C = (SL.CRT = { gl: null, c2: null, canvas: null, U: {} });
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;varying vec2 v;uniform sampler2D T;uniform vec2 TS,OS;uniform float tm,cu,sc,ab,fl,no,bl,pw,vg;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 c=v-.5;float r2=dot(c,c);vec2 u=.5+c*(1.+cu*r2)*(1.-cu*.12);u.y=.5+(u.y-.5)/max(pw,.002);
if(u.x<0.||u.x>1.||u.y<0.||u.y>1.){gl_FragColor=vec4(0.,0.,0.,1.);return;}
vec2 a=vec2(ab,0.);vec3 col=vec3(texture2D(T,u+a).r,texture2D(T,u).g,texture2D(T,u-a).b);
if(bl>0.){vec2 px=1.5/TS;vec3 b=texture2D(T,u+vec2(px.x,0.)).rgb+texture2D(T,u-vec2(px.x,0.)).rgb+texture2D(T,u+vec2(0.,px.y)).rgb+texture2D(T,u-vec2(0.,px.y)).rgb
+texture2D(T,u+px*2.).rgb+texture2D(T,u-px*2.).rgb+texture2D(T,u+vec2(px.x,-px.y)*2.).rgb+texture2D(T,u+vec2(-px.x,px.y)*2.).rgb;b/=8.;col+=max(b-.5,0.)*bl*1.4+b*bl*.1;}
float s=.5+.5*cos((u.y*TS.y-.5)*6.2831853);col*=mix(1.,.64+.36*s,sc);
float m=mod(gl_FragCoord.x,3.);vec3 mk=vec3(step(m,1.),step(1.,m)*step(m,2.),step(2.,m));col*=mix(vec3(1.),.8+.28*mk,sc*.45);col*=1.+sc*.2;
col*=1.-smoothstep(.18,.5,r2)*vg;col+=(h(u*OS+tm*7.)-.5)*no;col=mix(col,vec3(1.),fl);col*=1.+(1.-pw)*2.;gl_FragColor=vec4(col,1.);}`;

  C.init = function (canvas) {
    C.canvas = canvas;
    try {
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
      if (!gl) throw new Error('no webgl');
      const mk = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = gl.createProgram();
      gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      for (const n of ['TS', 'OS', 'tm', 'cu', 'sc', 'ab', 'fl', 'no', 'bl', 'pw', 'vg']) C.U[n] = gl.getUniformLocation(pr, n);
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      C.gl = gl;
    } catch (e) {
      C.gl = null;
      const n = canvas.cloneNode(); canvas.replaceWith(n); C.canvas = n; C.c2 = n.getContext('2d');
    }
  };
  C.fit = function () {
    const cv = C.canvas, r = cv.getBoundingClientRect();
    let w = r.width, h = r.height;
    if (!w || !h) return;
    if (w / h > 4 / 3) w = h * 4 / 3;
    const d = Math.min(2, window.devicePixelRatio || 1), W = Math.round(Math.min(1800, w * d)), H = Math.round(W * 3 / 4);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  };
  C.present = function (src, P) {
    const cv = C.canvas;
    if (C.gl) {
      const gl = C.gl, U = C.U;
      gl.viewport(0, 0, cv.width, cv.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniform2f(U.TS, src.width, src.height); gl.uniform2f(U.OS, cv.width, cv.height);
      for (const n of ['tm', 'cu', 'sc', 'ab', 'fl', 'no', 'bl', 'pw', 'vg']) gl.uniform1f(U[n], P[n] || 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (C.c2) {
      const x = C.c2; x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, cv.width, cv.height);
      if (P.fl > 0) { x.fillStyle = `rgba(255,255,255,${P.fl})`; x.fillRect(0, 0, cv.width, cv.height); }
    }
  };
})();
