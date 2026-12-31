struct Layer {
  frame: vec4f, // reference width, height and offset from centre
  box: vec4f,   // scaled width, height, cosine and sine
  look: vec4f,  // opacity, effect count, mask kind and corner radius
  crop: vec4f,
  pixel: vec4f, // reference units per pixel, source dimensions
  rect: vec4f,  // transition window, in fractions of the output frame
  iris: vec4f,  // circle radius as a fraction of half the diagonal, output size
  effects: array<vec4f, 16>,
}
@group(0) @binding(0) var<uniform> layer: Layer;
@group(0) @binding(1) var linearClamp: sampler;
@group(0) @binding(2) var source: texture_2d<f32>;
@group(0) @binding(3) var video: texture_external;

struct Point {
  @builtin(position) position: vec4f,
  @location(0) local: vec2f,
}

@vertex fn place(@builtin(vertex_index) i: u32) -> Point {
  let sign = vec2f(f32(i % 2u), f32(i / 2u)) * 2.0 - 1.0;
  let b = layer.box;
  let border = select(0.0, min(b.x, b.y) * 0.18, layer.look.z > 0);
  let p = sign * (b.xy * 0.5 + border);
  let turned = vec2f(b.z*p.x-b.w*p.y, b.w*p.x+b.z*p.y);
  let pos = (turned + layer.frame.zw) * vec2f(2,-2) / layer.frame.xy;
  return Point(vec4f(pos,0,1), p);
}

fn sat(c: vec3f, l: f32, s: f32) -> vec3f { return mix(vec3f(l), c, s); }
fn curve(c: vec3f, k: f32) -> vec3f {
  let b = saturate(c);
  return mix(c, b*b*(3.0-2.0*b), k);
}

// Fil's fxRender colour passes, in list order. Keep each pass's clamp
// even though the intermediate colours no longer need their own textures.
fn grade(input: vec3f) -> vec3f {
  var c = input;
  for (var i = 0; i < i32(layer.look.y); i++) {
    let e = layer.effects[i];
    let v = e.y * 0.01;
    let l = dot(c, vec3f(0.2126,0.7152,0.0722));
    switch i32(e.x) {
      case 0: { c *= 1.0 + v; } // brightness
      case 1: { c = (c - 0.5) * (1.0 + v) + 0.5; } // contrast
      case 2: { c = sat(c, dot(c,vec3f(0.213,0.715,0.072)), 1.0+v); }
      case 3: { c *= 1.0 + vec3f(0.16,0.03,-0.18)*v; } // warmth
      case 4: { c *= 1.0 + vec3f(0.08,-0.14,0.08)*v; } // tint
      case 5: { c = sat(c,l,1.0-v); } // mono
      case 6: { c = v + (1.0-2.0*v)*c; } // invert
      case 7: { // sepia
        let sepia = mat3x3f(vec3f(0.393,0.349,0.272), vec3f(0.769,0.686,0.534), vec3f(0.189,0.168,0.131));
        c = mix(c,sepia*c,v);
      }
      case 8: { // hue
        let a = radians(e.y);
        let y = dot(c,vec3f(0.213,0.715,0.072));
        let skew = mat3x3f(vec3f(-0.213,0.143,-0.787), vec3f(-0.715,0.140,0.715), vec3f(0.928,-0.283,0.072));
        c = sat(c,y,cos(a)) + sin(a)*(skew*c);
      }
      case 9: { c += vec3f(v*smoothstep(0.35,1.0,l)*0.35); } // highlights
      case 10: { c += vec3f(v*(1.0-smoothstep(0.0,0.6,l))*0.35); } // shadows
      case 11: { // vibrance
        let range = max(c.r,max(c.g,c.b)) - min(c.r,min(c.g,c.b));
        c = sat(c,l,1.0+v*(1.0-range)*1.4);
      }
      case 12: { // exposure in linear light
        let rgb = select(c/12.92,pow((c+0.055)/1.055,vec3f(2.4)),c>=vec3f(0.04045))*exp2(2.0*v);
        c = select(rgb*12.92,1.055*pow(rgb,vec3f(1.0/2.4))-0.055,rgb>=vec3f(0.0031308));
      }
      case 13: { // film
        let x = curve(sat(c,l,0.88),0.55);
        let tone = mix(vec3f(0.94,1,1.06),vec3f(1.05,1,0.92),smoothstep(0.2,0.8,l));
        c = mix(c,x*tone*0.93+0.045,v);
      }
      case 14: { c = mix(c,curve(sat(c,l,1.3),0.4),v); } // vivid
      case 15: { // cool
        let x = curve(c*vec3f(0.92,0.99,1.1),0.25);
        c = mix(c,sat(x,dot(x,vec3f(0.2126,0.7152,0.0722)),0.92),v);
      }
      case 16: { c = mix(c,sat(c,l,0.78)*0.78+0.13,v); } // faded
      case 17: { c = mix(c,curve(c*vec3f(1.1,1,0.84),0.35)*0.96+vec3f(0.04,0.02,0),v); } // golden
      default: {}
    }
    c = saturate(c);
  }
  return c;
}

fn distanceToMask(p: vec2f) -> f32 {
  let halfSize = layer.box.xy * 0.5;
  let r = min(halfSize.x, halfSize.y);
  if layer.look.z == 2 { return length(p)-r; }
  let corner = min(layer.look.w, r);
  let q = abs(p)-halfSize+corner;
  return length(max(q,vec2f(0))) + min(max(q.x,q.y),0.0) - corner;
}

fn finish(point: Point, sample: vec4f) -> vec4f {
  let p = point.local;
  let color = grade(sample.rgb/max(0.0001,sample.a));
  var alpha = layer.look.x * sample.a;
  var shadow = 0.0;
  if layer.look.z > 0 {
    let d = distanceToMask(p);
    let unit = min(layer.box.x,layer.box.y);
    let offset = vec2f(layer.box.w,layer.box.z)*unit*0.025;
    let soft = distanceToMask(p-offset) / (unit*0.045);
    let coverage = saturate(0.5 - d/layer.pixel.x);
    alpha *= coverage;
    // Approximate the stage's blurred black silhouette under the mask.
    shadow = layer.look.x * mix(0.32/(1.0 + exp(1.7*soft)), 1.0, coverage);
  }
  // Clip the shadow too, in stage coordinates even when the shot moves.
  let size = layer.iris.yz;
  let xy = point.position.xy;
  let edge = min(xy - layer.rect.xy*size, layer.rect.zw*size - xy);
  var coverage = saturate(min(edge.x,edge.y)+0.5);
  if layer.iris.x >= 0.0 {
    coverage *= saturate(0.5 + layer.iris.x*length(size)*0.5 - length(xy-size*0.5));
  }
  return coverage * vec4f(color*alpha, alpha+shadow*(1.0-alpha));
}

fn uv(p: vec2f) -> vec2f {
  return mix(layer.crop.xy, layer.crop.zw, saturate(p/layer.box.xy+0.5));
}

// Inset videos can cover only a fraction of their source. Sample across
// the output pixel to avoid shimmer as they move, as Fil's mipmaps do.
fn small() -> bool {
  let ratio = layer.pixel.zw * (layer.crop.zw-layer.crop.xy) * layer.pixel.xy / layer.box.xy;
  return layer.look.y > 0 && max(ratio.x,ratio.y) > 1.5;
}

@fragment fn image(p: Point) -> @location(0) vec4f {
  if small() {
    let d = layer.pixel.xy * 0.25;
    let f = d * vec2f(1,-1);
    let sum = textureSampleLevel(source,linearClamp,uv(p.local-d),0) +
              textureSampleLevel(source,linearClamp,uv(p.local+d),0) +
              textureSampleLevel(source,linearClamp,uv(p.local-f),0) +
              textureSampleLevel(source,linearClamp,uv(p.local+f),0);
    return finish(p, sum*0.25);
  }
  return finish(p,textureSampleLevel(source,linearClamp,uv(p.local),0));
}

@fragment fn decoded(p: Point) -> @location(0) vec4f {
  if small() {
    let d = layer.pixel.xy * 0.25;
    let f = d * vec2f(1,-1);
    let sum = textureSampleBaseClampToEdge(video,linearClamp,uv(p.local-d)) +
              textureSampleBaseClampToEdge(video,linearClamp,uv(p.local+d)) +
              textureSampleBaseClampToEdge(video,linearClamp,uv(p.local-f)) +
              textureSampleBaseClampToEdge(video,linearClamp,uv(p.local+f));
    return finish(p, sum*0.25);
  }
  return finish(p,textureSampleBaseClampToEdge(video,linearClamp,uv(p.local)));
}

@vertex fn screen(@builtin(vertex_index) i: u32) -> Point {
  let st = vec2f(f32(i % 2u), f32(i / 2u));
  return Point(vec4f(st*vec2f(2,-2)+vec2f(-1,1),0,1), st);
}

@fragment fn blit(p: Point) -> @location(0) vec4f {
  return textureSampleLevel(source,linearClamp,p.local,0);
}

// Filter premultiplied colour and coverage together. Outside the layer
// the taps contribute transparent black, not a stretched edge pixel.
fn gaussian(p: Point, axis: vec2i) -> vec4f {
  let sigma = max(layer.iris.w, 0.01);
  let radius = i32(ceil(sigma*3));
  let size = vec2i(textureDimensions(source));
  var sum = vec4f(0);
  var weight = 0.0;
  for (var i = -radius; i <= radius; i++) {
    let w = exp(-0.5*f32(i*i)/(sigma*sigma));
    let pos = vec2i(p.position.xy) + axis*i;
    if all(pos >= vec2i(0)) && all(pos < size) { sum += textureLoad(source,pos,0)*w; }
    weight += w;
  }
  return sum/weight;
}
@fragment fn horizontal(p: Point) -> @location(0) vec4f { return gaussian(p,vec2i(1,0)); }
@fragment fn vertical(p: Point) -> @location(0) vec4f { return gaussian(p,vec2i(0,1)); }

@group(0) @binding(4) var previous: texture_2d<f32>;
@group(0) @binding(5) var vectors: texture_2d<f32>;

@fragment fn luma(p: Point) -> @location(0) f32 {
  let d = fwidth(p.local)*0.25;
  let f = d*vec2f(1,-1);
  let sum = textureSampleLevel(source,linearClamp,p.local-d,0) +
            textureSampleLevel(source,linearClamp,p.local+d,0) +
            textureSampleLevel(source,linearClamp,p.local-f,0) +
            textureSampleLevel(source,linearClamp,p.local+f,0);
  return dot(sum.rgb,vec3f(0.2126,0.7152,0.0722))*0.25;
}

// Backward optical flow. For each four-pixel block, search the previous
// luminance image at successively finer offsets. Prefer stillness on ties.
fn residual(center: vec2f, offset: vec2f, pixel: vec2f) -> f32 {
  var error = 0.0;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let q = center + vec2f(f32(x),f32(y))*pixel;
      error += abs(textureSampleLevel(source,linearClamp,q,0).r -
                   textureSampleLevel(previous,linearClamp,q+offset*pixel,0).r);
    }
  }
  return error/25.0;
}
@fragment fn estimate(p: Point) -> @location(0) vec4f {
  let pixel = 1.0/vec2f(textureDimensions(source));
  var best = vec2f(0);
  var score = residual(p.local,best,pixel);
  for (var stepSize = 4.0; stepSize >= 0.5; stepSize *= 0.5) {
    let center = best;
    for (var y = -1; y <= 1; y++) {
      for (var x = -1; x <= 1; x++) {
        if x == 0 && y == 0 { continue; }
        let delta = center + vec2f(f32(x),f32(y))*stepSize;
        let cost = residual(p.local,delta,pixel) + length(delta)*0.0008;
        if cost < score { score = cost; best = delta; }
      }
    }
  }
  return vec4f(best*pixel,1.0-smoothstep(0.025,0.10,score),length(best));
}

// Diagnostic: rightward motion increases red, downward motion green.
@fragment fn flow(p: Point) -> @location(0) vec4f {
  let v = textureSampleLevel(vectors,linearClamp,p.local,0);
  return vec4f(0.5-v.xy*vec2f(textureDimensions(vectors))*0.25*v.z,v.w*v.z/8.0,1);
}

@fragment fn denoise(p: Point) -> @location(0) vec4f {
  let v = textureSampleLevel(vectors,linearClamp,p.local,0);
  let a = textureSampleLevel(source,linearClamp,p.local,0);
  let b = textureSampleLevel(previous,linearClamp,p.local+v.xy,0);
  // Reject occlusions and cuts even inside a well-matched block.
  return mix(a,b,0.5*v.z*(1.0-smoothstep(0.06,0.21,length(a-b))));
}

@fragment fn shutter(p: Point) -> @location(0) vec4f {
  let v = textureSampleLevel(vectors,linearClamp,p.local,0);
  let delta = v.xy*v.z/12.0;
  var sum = textureSampleLevel(source,linearClamp,p.local,0);
  if v.w*v.z < 0.25 { return sum; }
  for (var i = 1; i <= 6; i++) {
    sum += textureSampleLevel(source,linearClamp,p.local+delta*f32(i),0);
  }
  return sum/7.0;
}
