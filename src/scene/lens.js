import * as T from "three";
// A linear scene buffer and a short screen-space lens pass. The light is anchored to the sun in 3D.
export function lens(renderer, scene, camera, sun, vision = null) {
  const depth = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const rt = new T.WebGLRenderTarget(1, 1, {
    depthTexture: depth,
    type: renderer.extensions.has("EXT_color_buffer_float")
      ? T.HalfFloatType
      : T.UnsignedByteType,
  });
  const post = new T.Scene(),
    ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const shader = new T.ShaderMaterial({
    uniforms: {
      frame: { value: rt.texture },
      zbuf: { value: depth },
      res: { value: new T.Vector2() },
      sun: { value: new T.Vector2() },
      ...(vision?.uniforms || {}),
    },
    depthWrite: false,
    depthTest: false,
    vertexShader: `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D frame,zbuf;uniform vec2 res,sun;varying vec2 v;
 float linearZ(vec2 p){return 5.4/(90.-texture2D(zbuf,p).r*89.94);}
 float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
 float random(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 ${vision?.declarations || ""}
 void main(){vec2 uv=v;vec2 dir=sun-uv;vec2 metric=vec2(res.x/res.y,1.);float d=length(dir*metric);float noise=random(gl_FragCoord.xy);float z=linearZ(uv);
 vec3 src=texture2D(frame,uv).rgb;float ao=0.;vec3 blurred=vec3(0.);vec3 glow=vec3(0.);
 float coc=clamp((5.6-z)*2.13,0.,5.)+smoothstep(12.,16.,z)*.85;
 ${vision?.focus || ""}
 float phi=noise*6.283;vec2 u=vec2(sin(phi),cos(phi));
 for(int i=0;i<12;i++){
 float f=(float(i)+noise)/12.;u=mat2(-.7374,.6755,-.6755,-.7374)*u;
 vec2 offset=u/res;float ndz=linearZ(uv+offset*(1.2+f*160./max(3.,z)));float dz=z-ndz;
 ao+=smoothstep(.016,.16,dz)*(1.-smoothstep(.19,1.24,dz));
 blurred+=texture2D(frame,uv+offset*sqrt(f)*coc).rgb;
 vec3 p=texture2D(frame,uv+offset*(2.+f*f*res.y*.064)).rgb;
 glow+=min(vec3(2.),p)*smoothstep(.22,.9,lum(p));
 }
 vec3 c=mix(src,blurred/12.,.78*smoothstep(.05,1.,coc));c*=max(.39,1.-ao*.118);
 float shafts=0.;vec2 anchor=sun+vec2(.17,.14)/metric;
 for(int i=0;i<20;i++){
 float k=(float(i)+noise)*.038;vec2 samplePos=mix(uv,anchor,k);
 shafts+=smoothstep(.32,.93,lum(texture2D(frame,samplePos).rgb))*(1.-k*.72);
 }
 vec3 tint=vec3(1.,.688,.291);float dist=length((v-.5)*metric);
 float flare=exp(-d*6.1);float smoke=exp(-pow(abs(dot((dir*metric),vec2(.802,-.596))),2.)*15.);
 float exposure=${vision?.uniforms.sunExposure ? "sunExposure" : "1."};
 c+=exposure*tint*shafts*.012*smoke*(1.-smoothstep(.72,1.,d))*(1.-smoothstep(11.,14.,z));
 c+=exposure*flare*tint*.21+glow/12.*.12;
 c=mix(c,vec3(.011,.031,.038),.085*smoothstep(0.,10.,z));
 c*=1.-smoothstep(.31,1.28,dist)*.54;
 c=1.-exp(-c*1.78);c=pow(max(c,vec3(0.)),vec3(.49));
 c=mix(vec3(lum(c)),c,1.06);c+=vec3(-.011,.019,.032)*(1.-smoothstep(.18,.52,lum(c)));
 c=c*1.09-.042+(noise-.5)*.024;
 ${vision?.process || ""}
 gl_FragColor=vec4(c,1.);
 }`,
  });
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader));
  return () => {
    const size = renderer.getDrawingBufferSize(shader.uniforms.res.value);
    rt.setSize(size.x, size.y);
    const q = sun.clone().project(camera);
    if (q.z > 1 || q.z < -1) shader.uniforms.sun.value.set(-5, -5);
    else shader.uniforms.sun.value.set(q.x * 0.5 + 0.5, q.y * 0.5 + 0.5);
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(post, ortho);
  };
}
