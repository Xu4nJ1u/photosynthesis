// Only the final approach to the mirror leaves the fitted room frame.
function study(paint, x, y, r) {
  g.save();
  g.translate(x, y);
  g.scale(r / 100, r / 100);
  g.lineCap = g.lineJoin = "round";
  paint();
  g.restore();
}
function surface(width, height) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  return c;
}
function inRoom(layer, paint) {
  g.save();
  roomFrame.clip(g);
  g.translate(roomFrame.x, roomFrame.y);
  g.scale(roomFrame.s, roomFrame.s);
  g.beginPath();
  g.rect(0, 0, 1440, 900);
  g.clip();
  g.drawImage(layer, 0, 0);
  g.lineJoin = g.lineCap = "round";
  paint();
  g.restore();
}
function mark(points, col, width) {
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.strokeStyle = col;
  g.lineWidth = width;
  g.stroke();
}
function ellipse(x, y, a, b, color) {
  g.beginPath();
  g.ellipse(x, y, a, b, 0, 0, T);
  g.fillStyle = color;
  g.fill();
}
// A drop briefly bends the original floor lines. Sample the untouched room
// every time: there is no painted water surface, tint, silhouette or rim.
const dropPeriod = 4.7, flatten = 0.48, impactY = 12;
const waveAge = t => reduced() ? 0.39 : (t / dropPeriod) % 1;
const waveFront = u => 158 * (1 - (1 - u) ** 2);
let rippleField;
function refractFloor(t) {
  if (reduced()) return scene.edges;
  if (!rippleField) {
    const [cx,cy] = props[2], half = 164, height = 82;
    const x = cx - half, y = cy + impactY - height;
    const ctx = surface(1440,900).getContext("2d");
    ctx.drawImage(scene.edges,0,0);
    const src = ctx.getImageData(x,y,2*half,2*height);
    const frame = ctx.createImageData(src.width,src.height);
    // Group pixels along the projected wavefront; each band shares a slope.
    const bands = Array.from({length:159},()=>[]);
    for (let j=0;j<src.height;j++) for (let i=0;i<src.width;i++) {
      const d = Math.round(hypot(i-half,(j-height)/flatten));
      if (d < bands.length) bands[d].push(4*(j*src.width+i));
    }
    rippleField = {ctx,src,frame,bands,x,y,stamp:-1};
  }
  const {ctx,src,frame,bands,x,y} = rippleField;
  const stamp = Math.floor(t*36);
  if (stamp === rippleField.stamp) return ctx.canvas;
  rippleField.stamp = stamp;
  const u = waveAge(t), front = waveFront(u);
  const out = frame.data, pixels = src.data, row = src.width*4;
  out.set(pixels);
  for (let d=Math.max(0,Math.floor(front-54));d<=Math.min(158,Math.ceil(front+9));d++) {
    const gap = front-d;
    const dy = 3.4*sin(0.31*gap)*ease((gap+9)/10)*ease((54-gap)/44)*
      (1-u)**1.4*ease(front/14)*ease((158-d)/30);
    if (abs(dy)<0.03) continue;
    const offset = Math.floor(dy)*row, f = dy-Math.floor(dy);
    for (const i of bands[d]) {
      const k = i+offset;
      for (let c=0;c<3;c++) out[i+c] = pixels[k+c]*(1-f)+pixels[k+row+c]*f;
    }
  }
  ctx.putImageData(frame,x,y);
  return ctx.canvas;
}
function pool(t, focus) {
  const [cx,cy,r] = props[2];
  const u = waveAge(t), front = waveFront(u), age = u*dropPeriod;
  const still = reduced();
  g.save();
  g.translate(cx,cy+impactY);
  g.globalCompositeOperation = "lighter";
  // Broken glints on two advancing crests, never a closed outline.
  for (let j=0;j<2;j++) {
    const a = front-19*j;
    if (a<1) continue;
    const fade = ease(a/10)*ease((156-a)/93)*(j ? 0.36 : 0.66);
    for (let i=0;i<64;i++) {
      const angle = T*i/64 + j*0.42;
      const shine = Math.max(0,cos(angle*3+0.65)+0.4*sin(angle*7-a*0.05));
      if (shine<0.09) continue;
      g.beginPath();
      g.ellipse(0,0,a,a*flatten,0,angle,angle+T/64);
      g.lineWidth = 0.85+0.55*shine;
      g.strokeStyle = `rgba(206,231,242,${fade*shine})`;
      g.stroke();
    }
  }
  // The same four points are used by the closed-eye memory. Tiny horizontal
  // reflections pick them out successively instead of tracing a solid shape.
  const contour = shape(2);
  for (let i=0;i<240;i+=3) {
    const [a,b] = contour[i], x = a*r, y = b*r-impactY;
    const gap = front-hypot(x,y/flatten);
    const catchLight = still ? 0.72 : ease((gap+19)/25)*ease((100-gap)/74)*ease((1-u)/0.29);
    const tip = i%60===0;
    const sparkle = 0.5+0.5*cos(i*4.37+t*2.1);
    const strength = Math.max(focus*0.83,catchLight)*(tip ? 0.98 : 0.08+0.55*sparkle**2);
    if (strength<0.025) continue;
    const drift = tip ? 0 : sin(0.31*gap)*catchLight;
    const sx = x+drift*3.2, sy = y+drift*1.4;
    const width = tip ? 5.4 : 1.3+2.5*sparkle;
    mark([[sx-width,sy],[sx+width,sy]],`rgba(200,225,239,${strength*0.69})`,tip?1.6:1.05);
    if (tip) light("gray",sx,sy,6,strength*0.92,0.61);
  }
  if (!still && age<0.3) {
    for (const [dx,life,size] of [[-12,.19,1.3],[-6,.28,2.1],[3,.3,1.5],[9,.24,2],[13,.16,1]]) {
      const p = age/life;
      if (p<1) light("gray",dx*p,-490*age*(life-age),size,.85*(1-p*p));
    }
  }
  if (!still && u>0.89) {
    const p = (u-0.89)/0.11;
    light("gray",0,-84*(1-p*p),2.3,ease(p*4)*0.91,1.3+p);
  }
  g.restore();
}
// Generate independent sensor reads of one stable CRT trace. A rolling mean in
// display coordinates rejects changing snow; unattended static stays noisy.
function createReceiver() {
  const W = 264,
    H = 122,
    screen = surface(W, H),
    ctx = screen.getContext("2d");
  const base = ctx.createImageData(W, H),
    samples = [],
    sum = new Float32Array(W * H);
  const signal = Float32Array.from(sum, (_, i) => {
    const x = i % W,
      y = Math.floor(i / W),
      delta = y - H / 2 + 46.8 * sin((3 * PI * (x - 12)) / 240);
    return x >= 12 && x <= 252
      ? 125 * Math.exp((-delta * delta) / 4) +
          39 * Math.exp((-delta * delta) / 70)
      : 0;
  });
  let last = -1,
    capacity = 1;
  function sample(t, quiet) {
    if (t - last < 1 / 17 && !reduced()) return;
    if (reduced() && last >= 0) return;
    capacity = quiet
      ? Math.min(46, capacity + Math.min(2, (t - last) * 16))
      : Math.max(1, capacity - 2);
    last = t;
    const count = reduced() ? 25 : 1;
    for (let j = 0; j < count; j++) {
      const read = new Float32Array(sum.length);
      samples.push(read);
      for (let i = 0; i < sum.length; i++) {
        read[i] = signal[i] + 390 * (Math.random() - 0.5);
        sum[i] += read[i];
      }
    }
    while (samples.length > (reduced() ? 25 : Math.floor(capacity))) {
      const first = samples.shift();
      for (let i = 0; i < sum.length; i++) sum[i] -= first[i];
    }
    for (let i = 0; i < sum.length; i++) {
      const v = 52 + sum[i] / samples.length;
      base.data[i * 4] = base.data[i * 4 + 1] = base.data[i * 4 + 2] = v;
      base.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(base, 0, 0);
  }
  return { screen, sample };
}
let receiver,
  tracker,
  flightPoints = [];
function resetClues() {
  receiver = stage === 3 ? createReceiver() : null;
  panel.dataset.stored = "0";
}
function plantAt(t, color, bloom = 0, covered = false) {
  study(() => drawPlant(t, covered ? 4 : 5, color, bloom), ...props[4]);
}
function observe(t) {
  const time = reduced() ? 0 : clock,
    focus = attention();
  switch (stage) {
    case 2:
      inRoom(refractFloor(time), () => pool(time, focus));
      break;
    case 3:
      inRoom(vision.gray, () => {
        vision.noise(time, 0.74, 1440, 900);
        receiver.sample(t, foundAt !== null);
        monitor(false, focus);
      });
      break;
    case 4:
      inRoom(vision.gray, () => {
        g.globalAlpha = 0.67 + 0.33 * focus;
        plantAt(time, 0, 0, true);
      });
      break;
    case 5:
      inRoom(vision.color, () => {
        plantAt(time, 1);
        flight(time, focus);
      });
      break;
    case 6:
      inRoom([scene.edges, vision.isolate, vision.color][mode], () => {
        drawFragment(mode, time, focus);
        if (focus && (stored | (1 << mode)) === 7) {
          const [x, y, r] = fragmentPose(mode);
          for (const [i, [a, b]] of fragments6.entries())
            if (i !== mode) {
              const points = shape(6)
                .slice(a, b + 1)
                .map(([u, v]) => [x + u * r, y + v * r]);
              mark(points, `rgba(255,223,147,${focus * 0.56})`, 1.6);
            }
        }
      });
      break;
    case 7:
      inRoom(vision.color, () => {
        plantAt(time, 1, 0.54);
        study(() => drawPalm(time, -1), ...props[7]);
      });
      break;
  }
}
function reward(a) {
  const t = reduced() ? 0 : clock + a;
  switch (stage) {
    case 2:
      inRoom(vision.gray, () => {
        vision.noise(t, 0.77 * ease((a - 1.1) / 1.6), 1440, 900);
        g.save();
        g.globalAlpha = 1 - ease((a - 0.4) / 2.2);
        pool(t, 1);
        g.restore();
      });
      break;
    case 3:
      inRoom(vision.gray, () => {
        plantAt(t, 0, 0, true);
        monitor(true, 1);
      });
      break;
    case 4:
      inRoom(vision.tint(a, sites[4].slice(0, 2)), () => {
        plantAt(t, ease((a - 1) / 3));
        if (a > 9) {
          const k = ease((a - 10.6) / 2.9);
          g.globalAlpha = ease((a - 9) / 1.7);
          drawButterfly(
            g,
            1080 - 151 * k,
            575 - 178 * k + sin(t * 3) * 4,
            20,
            0.63 + 0.32 * sin(13 * t),
            0.23,
          );
        }
      });
      break;
    case 5:
      inRoom(vision.color, () => {
        plantAt(t, 1);
        motionEcho(t, a);
      });
      break;
    case 6:
      inRoom(vision.color, () => plantAt(t, 1, 0.54));
      systems(a);
      break;
    case 7: {
      inRoom(vision.color, () => {
        plantAt(t, 1, 0.54 + 0.46 * ease(a / 2.7));
        if (a < 3.9) study(() => drawPalm(t, a), ...props[7]);
      });
      if (a > 3.7) {
        if (!mirror) mirror = createMirror();
        const k = ease((a - 3.7) / 3.6),
          size = reduced() ? 1 : 0.27 + 0.73 * k;
        const lift = reduced() ? 0 : 0.68 * h * (1 - ease((a - 3.7) / 1.35));
        g.save();
        g.translate(
          cx,
          h * 0.5 + lift + (reduced() ? 0 : 7 * sin(a * 8) * sin(PI * k)),
        );
        g.scale(size, size);
        g.translate(-cx, -h * 0.5);
        mirror.draw(0, -1, reduced() ? 1 : k);
        g.restore();
      }
      break;
    }
  }
}
