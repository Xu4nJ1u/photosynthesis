import { Vector4 } from "three";

// The two phases share a boundary pose. In stance the foot travels back by
// exactly the distance the player covers. In swing it clears the floor,
// passes the support leg, then slows into the next heel strike.
export function createGait(scale) {
  const left = { value: new Vector4() },
    right = { value: new Vector4() };
  const torso = { value: new Vector4() };
  const extent = 0.44 / scale;
  function foot(target, cycle, gait) {
    const swing = cycle >= 1;
    const u = cycle % 1;
    const reach = swing ? -Math.cos(Math.PI * u) : 1 - 2 * u;
    const lift = swing ? Math.sin(Math.PI * u) ** 2 : 0;
    const amount = gait.strength;
    const stride = extent * reach * amount;
    // On a sidestep, narrow the stride so the inside toes cannot cross.
    target.set(
      stride * gait.side * 0.49,
      0.28 * lift * amount,
      stride * gait.forward,
      0.23 * lift * amount * Math.cos(Math.PI * u),
    );
  }
  return {
    uniforms: { leftFoot: left, rightFoot: right, upperBody: torso },
    update(gait) {
      const cycle = gait.phase / Math.PI;
      foot(left.value, cycle, gait);
      foot(right.value, (cycle + 1) % 2, gait);
      const amplitude = gait.strength;
      const sway = Math.sin(gait.phase) * amplitude;
      const drive = gait.forward + 0.49 * gait.side;
      torso.value.set(
        Math.cos(gait.phase - 0.31) * amplitude * drive,
        sway,
        0.045 * Math.cos(2 * gait.phase) * amplitude,
        amplitude,
      );
    },
  };
}

// The original forearms and fingertips are welded into the pale belly.
// Rotate a continuous band along its curvature, not just the brown vertices:
// the palms slide on the belly without opening holes at any colour seam.
export const skinning = `
uniform vec4 leftFoot, rightFoot, upperBody;
mat2 rotatePair(float angle){
  float c=cos(angle),s=sin(angle);return mat2(c,s,-s,c);
}
vec3 walkPose(vec3 p){
  float y=p.y;
  vec4 foot=mix(rightFoot,leftFoot,smoothstep(-.24,.24,p.x));
  float leg=1.-smoothstep(.24,1.57,y);
  float knee=1.-smoothstep(.0,.59,abs(y-.785));
  float sole=1.-smoothstep(.23,.6,y);
  float hip=smoothstep(.28,1.35,y)*(1.-smoothstep(1.72,3.7,y));
  float body=smoothstep(.3,1.66,y);
  float swing=upperBody.x;
  float balance=upperBody.y;
  float stride=upperBody.w;
  // Ankle roll and a flexing knee. No ankle tilt during support.
  p.yz=rotatePair(foot.w*sole)*(p.yz-vec2(.21,-.04))+vec2(.21,-.04);
  p+=leg*foot.xyz;
  p.z+=knee*(foot.y*.74+.053*stride);
  p.y+=body*(upperBody.z-.061*stride);
  p.x+=balance*body*(.096-.043*smoothstep(2.55,4.5,y));
  p.xz=rotatePair(.081*hip*swing)*p.xz;
  float armband=smoothstep(1.92,2.41,y)*(1.-smoothstep(3.02,3.64,y));
  float outer=smoothstep(.88,1.39,abs(p.x));
  float arms=armband*max(outer,smoothstep(.39,1.12,p.z));
  float split=smoothstep(-.34,.34,p.x);
  float hand=arms*mix(-1.,1.,split);
  float pump=swing*hand;
  p.yz=rotatePair(.207*pump-.025*arms*stride)*(p.yz-vec2(2.47,.07))+vec2(2.47,.07);
  p.xz=rotatePair(-.123*hand*stride-.098*swing*arms)*p.xz;
  p.z+=arms*(.037*stride-.106*pump*outer);
  p.y-=.075*pump*outer;
  // Counter-rotation at the shoulders; the face keeps looking ahead.
  float chest=smoothstep(1.55,2.69,y)*(1.-smoothstep(3.19,4.21,y));
  p.xz=rotatePair(-.106*swing*chest)*p.xz;
  p.x+=.013*balance*chest;
  return p;
}`;
