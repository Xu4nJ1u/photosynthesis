// Each lost channel is evaluated on the live exterior frame. A reduced-motion
// session gets one continuous desaturation and loss of focus instead of cuts.
export function sight() {
  const uniforms = {
    focusDistance: { value: 0 },
    sunExposure: { value: 0 },
    damage: { value: 0 },
    pulse: { value: 0 },
    channel: { value: 0 },
    stamp: { value: 0 },
    outdoors: { value: 0 },
  };
  // Each entry holds for at least 0.46 s. A dip in signal, never a white flash.
  const channels = [5, 3, 4, 2, 6, 1, 4, 5, 3, 2, 1, 0];
  return {
    uniforms,
    declarations: `uniform float focusDistance, damage, pulse, channel, stamp, outdoors, sunExposure;
    float signal(vec2 p){return sqrt(clamp(lum(texture2D(frame,p).rgb),0.,1.));}
    float gradientAt(vec2 p){
      vec2 dx=vec2(1.45/res.x,0.),dy=vec2(0.,1.45/res.y);
      float a=signal(p-dx-dy),b=signal(p+dx-dy),d=signal(p-dx+dy),e=signal(p+dx+dy);
      vec2 slope=vec2(b+e-a-d+2.*(signal(p+dx)-signal(p-dx)),d+e-a-b+2.*(signal(p+dy)-signal(p-dy)));
      return 1.-exp(-length(slope)*1.85);
    }`,
    focus: `if(focusDistance>0.) coc=clamp(abs(z-focusDistance)/max(z,1.)*1.65,0.,3.);
      if(damage>0. && channel<0.5) coc+=damage*24.;`,
    process: `c=mix(c, c*vec3(1.04,.94,.82)+vec3(.045,.012,0.),outdoors);
    if(damage>0.){
      vec3 fail=c;
      float y=lum(c);
      if(channel<0.5){fail=vec3(y*.32)*smoothstep(.04,.42,y);}
      else if(channel<1.5){fail=vec3(.85,.94,.96)*gradientAt(uv);}
      else if(channel<2.5){fail=vec3(y);}
      else if(channel<3.5){fail=vec3(.68*y+.48*(random(gl_FragCoord.xy+stamp)-.46));}
      else if(channel<4.5){fail=mix(vec3(y*.38),c*1.18,smoothstep(.12,.24,c.r-c.b));}
      else if(channel<5.5){
        vec2 lag=vec2(.022,.004)*(1.+.3*sin(uv.y*16.));
        fail=.52*c+.28*sqrt(max(vec3(0.),texture2D(frame,uv+lag).rgb))+.2*sqrt(max(vec3(0.),texture2D(frame,uv+2.*lag).rgb));
      }else{fail=mix(vec3(.025,.086,.112),vec3(.96,.79,.48),smoothstep(1.,42.,z));}
      c=mix(c,clamp(fail,0.,1.),damage)*(1.-.38*pulse);
    }`,
    drive(time, age, outdoor, focus, still) {
      uniforms.outdoors.value = outdoor;
      uniforms.focusDistance.value = focus;
      uniforms.stamp.value = Math.floor(time * 22);
      if (age < 0) {
        uniforms.pulse.value = uniforms.damage.value = 0;
        return;
      }
      if (still) {
        uniforms.channel.value = 0;
        uniforms.damage.value = Math.min(1, age / 3);
        uniforms.pulse.value = 0;
        return;
      }
      const step = age / 0.49;
      uniforms.channel.value =
        channels[Math.min(channels.length - 1, Math.floor(step))];
      const f = step % 1;
      uniforms.damage.value =
        Math.min(1, age * 12) * (0.78 + 0.22 * Math.sin(f * Math.PI));
      uniforms.pulse.value = Math.max(0, 1 - f * 5);
    },
  };
}
