// All passes use the same coordinates, top left first. LiteRT's tensors
// are packed NHWC float32, without row padding.
@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var linearClamp: sampler;
@group(0) @binding(2) var<storage, read_write> rgb: array<f32>;
@group(0) @binding(3) var<storage, read> confidence: array<f32>;
@group(0) @binding(4) var<storage, read_write> moments: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> lines: array<vec2f>;
@group(0) @binding(6) var guide: texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(7) var<uniform> params: vec4f; // guide size, window radius, blur in source pixels
@group(0) @binding(8) var background: texture_2d<f32>;
@group(0) @binding(9) var blurred: texture_storage_2d<rgba16float, write>;
@group(0) @binding(10) var soft: texture_2d<f32>;
@group(0) @binding(11) var video: texture_external;
@group(0) @binding(12) var<uniform> region: vec4f;

fn sample4(uv: vec2f, d: vec2f) -> vec3f {
  return (textureSampleLevel(source, linearClamp, uv - d, 0).rgb +
          textureSampleLevel(source, linearClamp, uv + d, 0).rgb +
          textureSampleLevel(source, linearClamp, uv + vec2f(d.x,-d.y), 0).rgb +
          textureSampleLevel(source, linearClamp, uv + vec2f(-d.x,d.y), 0).rgb) * 0.25;
}

// MediaPipe reads a canvas with its original aspect ratio before scaling
// to the landscape model. Reconstruct its pixel centers even for portraits.
fn smallSize(size: vec2f) -> vec2f {
  return max(vec2f(2), floor(size * min(1.0, 512.0/max(size.x,size.y)) + 0.5));
}

fn pixel(p: vec2f, size: vec2f) -> vec2f {
  return (clamp(p, vec2f(0), size-1.0) + 0.5) / size;
}

fn modelPixel(id: vec3u, color: vec3f) {
  let i = (id.y * 256 + id.x) * 3;
  rgb[i] = color.r;
  rgb[i+1] = color.g;
  rgb[i+2] = color.b;
}

@compute @workgroup_size(8,8)
fn resize(@builtin(global_invocation_id) id: vec3u) {
  let size = smallSize(vec2f(textureDimensions(source)));
  let pos = (vec2f(id.xy)+0.5) * size / vec2f(256,144) - 0.5;
  let p = floor(pos);
  let f = fract(pos);
  let a = textureSampleLevel(source,linearClamp,pixel(p,size),0);
  let b = textureSampleLevel(source,linearClamp,pixel(p+vec2f(1,0),size),0);
  let c = textureSampleLevel(source,linearClamp,pixel(p+vec2f(0,1),size),0);
  let d = textureSampleLevel(source,linearClamp,pixel(p+1.0,size),0);
  modelPixel(id,mix(mix(a,b,f.x),mix(c,d,f.x),f.y).rgb);
}

fn videoPixel(q: vec2f) -> vec4f {
  return textureSampleBaseClampToEdge(video,linearClamp,mix(region.xy,region.zw,q));
}

fn videoSize() -> vec2f {
  return smallSize(vec2f(textureDimensions(video))*(region.zw-region.xy));
}

@compute @workgroup_size(8,8)
fn resizeVideo(@builtin(global_invocation_id) id: vec3u) {
  let size = videoSize();
  let pos = (vec2f(id.xy)+0.5) * size / vec2f(256,144) - 0.5;
  let p = floor(pos);
  let f = fract(pos);
  let a = videoPixel(pixel(p,size));
  let b = videoPixel(pixel(p+vec2f(1,0),size));
  let c = videoPixel(pixel(p+vec2f(0,1),size));
  let d = videoPixel(pixel(p+1.0,size));
  modelPixel(id,mix(mix(a,b,f.x),mix(c,d,f.x),f.y).rgb);
}

fn score(p: vec2i) -> f32 {
  let q = clamp(p, vec2i(0), vec2i(255,143));
  return confidence[q.y * 256 + q.x];
}

fn index(p: vec2i) -> i32 { return p.y * i32(params.x) + p.x; }

fn alpha(pixel: vec2f, size: vec2f) -> f32 {
  let uv = (clamp(pixel, vec2f(0), size-1.0) + 0.5) / size;
  let pos = uv * vec2f(256,144) - 0.5;
  let p = vec2i(floor(pos));
  let f = fract(pos);
  let c = mix(mix(score(p), score(p+vec2i(1,0)), f.x),
              mix(score(p+vec2i(0,1)), score(p+vec2i(1)), f.x), f.y);
  return smoothstep(0.35, 0.65, c);
}

fn record(id: vec3u, size: vec2f, color: vec3f) {
  let uv = (vec2f(id.xy)+0.5)/params.xy;
  let pos = uv * size - 0.5;
  let p = floor(pos);
  let f = fract(pos);
  let a = mix(mix(alpha(p,size), alpha(p+vec2f(1,0),size), f.x),
              mix(alpha(p+vec2f(0,1),size), alpha(p+1.0,size), f.x), f.y);
  let l = dot(color, vec3f(0.299,0.587,0.114));
  moments[index(vec2i(id.xy))] = vec4f(l, a, l*l, l*a);
}

@compute @workgroup_size(8,8)
fn measure(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  let uv = (vec2f(id.xy)+0.5)/params.xy;
  record(id,smallSize(vec2f(textureDimensions(source))),sample4(uv,0.25/params.xy));
}

@compute @workgroup_size(8,8)
fn measureVideo(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  let uv = (vec2f(id.xy)+0.5)/params.xy;
  let d = 0.25/params.xy;
  let f = d*vec2f(1,-1);
  let sum = videoPixel(uv-d)+videoPixel(uv+d)+videoPixel(uv-f)+videoPixel(uv+f);
  record(id,videoSize(),sum.rgb*0.25);
}

// Same two clipped windows as refineMask. Fit one line per window,
// then average the lines that cover each pixel before applying its luma.
@compute @workgroup_size(8,8)
fn fit(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  let p = vec2i(id.xy);
  let lo = max(vec2i(0), p-i32(params.z));
  let hi = min(vec2i(params.xy)-1, p+i32(params.z));
  var sum = vec4f(0);
  for (var y = lo.y; y <= hi.y; y++) {
    for (var x = lo.x; x <= hi.x; x++) { sum += moments[index(vec2i(x,y))]; }
  }
  let n = hi-lo+1;
  let m = sum / f32(n.x*n.y);
  let slope = (m.w - m.x*m.y) / (m.z - m.x*m.x + 0.0001);
  lines[index(p)] = vec2f(slope, m.y - slope*m.x);
}

fn backdrop(p: vec2i) -> f32 {
  let lo = max(vec2i(0), p-i32(params.z));
  let hi = min(vec2i(params.xy)-1, p+i32(params.z));
  var sum = vec2f(0);
  for (var y = lo.y; y <= hi.y; y++) {
    for (var x = lo.x; x <= hi.x; x++) { sum += lines[index(vec2i(x,y))]; }
  }
  let n = hi-lo+1;
  let q = dot(sum, vec2f(moments[index(p)].x, 1)) / f32(n.x*n.y);
  return 1.0 - saturate((q-0.1)/0.8);
}

@compute @workgroup_size(8,8)
fn mask(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  textureStore(guide, id.xy, vec4f(1.0-backdrop(vec2i(id.xy))));
}

@compute @workgroup_size(8,8)
fn refine(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  let p = vec2i(id.xy);
  let bg = backdrop(p);
  let color = sample4((vec2f(p)+0.5)/params.xy, 0.25/params.xy);
  textureStore(guide, p, vec4f(color * bg, bg));
}

// Blur premultiplied background only. Cap the number of taps even for a
// large blur, and keep the alpha through both passes to normalize at edges.
@compute @workgroup_size(8,8)
fn blur(@builtin(global_invocation_id) id: vec3u) {
  if any(id.xy >= vec2u(params.xy)) { return; }
  let uv = (vec2f(id.xy)+0.5)/params.xy;
  let delta = params.w * params.xy / vec2f(textureDimensions(source));
  let sigma = max(0.5, dot(delta, axis));
  let taps = min(24, i32(ceil(sigma*3)));
  let step = 3.0 / f32(taps);
  var sum = vec4f(0);
  var weight = 0.0;
  for (var i = -taps; i <= taps; i++) {
    let x = f32(i) * step;
    let w = exp(-0.5*x*x);
    sum += textureSampleLevel(background, linearClamp, uv + axis*x*sigma/params.xy, 0) * w;
    weight += w;
  }
  textureStore(blurred, id.xy, sum/weight);
}
override horizontal: bool = true;
const right = vec2f(1,0);
const down = vec2f(0,1);
var<private> axis: vec2f = select(down, right, horizontal);

@vertex fn triangle(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let corners = array(vec2f(-1,-1), vec2f(3,-1), vec2f(-1,3));
  return vec4f(corners[i],0,1);
}

@fragment fn composite(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let uv = p.xy / vec2f(textureDimensions(source));
  let color = textureLoad(source, vec2i(p.xy), 0);
  let bg = textureSampleLevel(background, linearClamp, uv, 0).a;
  if params.w == 0 { return color * (1.0-bg); }
  let b = textureSampleLevel(soft, linearClamp, uv, 0);
  let fill = b.rgb / max(b.a, 0.0001);
  return vec4f(mix(color.rgb, fill, bg), 1);
}
