import { blurOf, FX_MAX, normEffect } from '../effects.js';
import { frameOf, sourceTime } from './edit.js';
import { cropOf, fitSize, shotsAt, shownOf } from './frame.js';
import { cutBlur } from './cutout.js';
import { hasBack } from './fitBack.js';
import { matteClip } from './matteCloud.js';
import { isScreen } from './screenFx.js';
import { planOf } from './trackMattes.js';
import { timelineEnabled } from './timelineEnabled.js';

// Ordered like the cases in timeline.wgsl. Never drop an unsupported look.
const looks = [
  'brightness',
  'contrast',
  'saturation',
  'warmth',
  'tint',
  'mono',
  'invert',
  'sepia',
  'hue',
  'highlights',
  'shadows',
  'vibrance',
  'exposure',
  'film',
  'vivid',
  'cool',
  'faded',
  'golden',
];

function motionEffect() {
  try {
    const name = localStorage.getItem('fil.webgpuMotion');
    if (['flow', 'denoise', 'shutter'].includes(name)) return name;
  } catch {
    // Storage unavailable.
  }
}

export function timelineMode(edit) {
  if (!timelineEnabled()) return null;
  const videos = edit.clips.filter((c) => c.kind === 'video' && c.asset);
  if (videos.some((c) => c.cut && !c.cutBg && !c.crop && !matteClip(c)))
    return 'cuts';
  return (videos.length && motionEffect()) ||
    videos.some(
      (c) =>
        c.trans?.type ||
        c.blur ||
        c.keys?.blur ||
        c.fx?.some((e) => !e.off && (looks.includes(e.t) || e.t === 'blur')),
    )
    ? 'layers'
    : null;
}

// Only flatten a contiguous stack. A matte or a title behind a person can
// reach back into a lower lane, so keep the entire frame on Fil in that case.
export function videoStack(edit, t, media, screen) {
  const shots = shotsAt(edit, t);
  if (planOf(edit, shots) || shots.some((s) => s.clip.behind)) return null;
  const F = frameOf(edit.ratio),
    layers = [];
  for (const shot of shots) {
    const { clip: c, pose: p } = shot;
    if (c.kind !== 'video') break;
    if (
      layers.length === 4 ||
      !c.asset ||
      c.html ||
      c.lift ||
      c.grp ||
      isScreen(c) ||
      hasBack(c) ||
      matteClip(c) ||
      c.cutBg ||
      layers.at(-1)?.dip ||
      shot.streak ||
      p.rx ||
      p.ry ||
      p.win ||
      p.mask != null ||
      p.reveal < 1 ||
      p.draw < 1 ||
      p.s <= 0.001
    )
      return null;
    const fx = [];
    for (const e of c.fx || []) {
      if (e.off || e.t === 'blur') continue;
      const id = looks.indexOf(e.t);
      if (id < 0 || fx.length === FX_MAX) return null;
      fx.push([id, normEffect(e).v]);
    }
    // Fil blurs the graded background. Grading a blurred result would
    // change nonlinear effects, so leave that combination to Fil.
    const crop = cropOf(c);
    if (c.cut && (crop || (c.cut === 'blur' && fx.length))) return null;
    const frame = media(
      c,
      sourceTime(c, Math.max(c.at, Math.min(t, c.at + c.dur))),
    );
    if (!frame) return null;
    const { img, w, h } = frame;
    const width = img.displayWidth || img.width,
      height = img.displayHeight || img.height;
    if (
      !(
        width > 0 &&
        height > 0 &&
        Math.max(width, height) <= (c.cut ? 4096 : 8192)
      )
    )
      return null;
    const [bw, bh] = fitSize(...shownOf(c, w, h), F, c.fit);
    layers.push({
      id: c.id,
      sigma: Math.hypot(p.blur > 0.3 ? p.blur : 0, blurOf(c.fx) * p.s),
      img,
      width,
      height,
      bw,
      bh,
      crop,
      fx,
      p,
      clipRect: shot.clipRect,
      clipCircle: shot.clipCircle,
      dip: shot.dip,
      cut: c.cut,
      blur: cutBlur(c, width / bw),
      mask: c.cut === 'remove' ? null : c.mask,
      rad: c.rad,
    });
  }
  const motion = motionEffect();
  if (
    !layers.length ||
    (!motion &&
      !layers.some(
        (l, i) => l.cut || l.sigma || l.fx.length || shots[i].clip.trans?.type,
      ))
  )
    return null;
  // Without a direct presentation surface the extra Canvas2D copy can
  // cause repeated frames on high-rate, colour-only stacks.
  if (
    media.live &&
    !screen &&
    edit.fps > 30 &&
    !layers.some((l) => l.cut) &&
    layers.reduce((sum, l) => sum + l.width * l.height, 0) > 3840 * 2160
  )
    return null;
  const overlays = shots.slice(layers.length);
  if (overlays.some((s) => s.clip.kind === 'video')) return null;
  return { F, layers, overlays, motion, t, fps: edit.fps };
}

// A colour-only timeline doesn't need LiteRT, its model or its WASM loader.
let graphics;
const pipelines = new WeakMap();
async function compile(device) {
  const { default: code } = await import('./timeline.wgsl?raw');
  const module = device.createShaderModule({ code });
  const format = navigator.gpu.getPreferredCanvasFormat();
  const over = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
  const targets = [{ format, blend: { color: over, alpha: over } }];
  const make = (entryPoint, vertex = 'place', output = targets) =>
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: vertex },
      fragment: { module, entryPoint, targets: output },
      primitive: { topology: 'triangle-strip' },
    });
  const state = { format };
  await Promise.all(
    [
      'image',
      'decoded',
      'horizontal',
      'vertical',
      'blit',
      'luma',
      'estimate',
      'flow',
      'denoise',
      'shutter',
    ].map(async (name) => {
      const target =
        name === 'luma'
          ? 'r8unorm'
          : name === 'estimate'
            ? 'rgba16float'
            : null;
      state[name] =
        name === 'image' || name === 'decoded'
          ? await make(name)
          : await make(name, 'screen', target ? [{ format: target }] : targets);
    }),
  );
  device.lost.then(() => {
    state.lost = true;
  });
  return state;
}

export async function openTimeline(mode, stopped) {
  const cuts =
    mode === 'cuts'
      ? await (await import('./cutGpu.js')).gpuCuts(stopped)
      : null;
  if (stopped()) {
    cuts?.close();
    return null;
  }
  try {
    const device =
      cuts?.device ??
      (await (graphics ??= navigator.gpu
        .requestAdapter()
        .then((a) => a?.requestDevice())));
    if (!device) throw new Error('No WebGPU device');
    if (!pipelines.has(device)) pipelines.set(device, compile(device));
    const state = await pipelines.get(device);
    if (stopped()) {
      cuts?.close();
      return null;
    }
    if (state.lost) throw new Error('WebGPU device lost');
    return compositor(device, state, cuts);
  } catch (error) {
    cuts?.close();
    throw error;
  }
}

function compositor(device, state, cuts) {
  const offscreen = new OffscreenCanvas(2, 2);
  let ctx;
  const sampler = device.createSampler({
    minFilter: 'linear',
    magFilter: 'linear',
  });
  const slots = [];
  // Two scratch surfaces per active blur and two unfiltered history frames.
  // Never feed the temporal result back into itself (trails after a cut).
  const surfaces = new Map();
  let last,
    index = 0;
  function surface(key, w, h, format = state.format) {
    let tex = surfaces.get(key);
    if (tex?.width !== w || tex.height !== h) {
      tex?.destroy();
      tex = device.createTexture({
        size: [w, h],
        format,
        usage:
          GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
      });
      surfaces.set(key, tex);
    }
    return tex.createView();
  }
  function bind(pipeline, resources) {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.flatMap((resource, binding) =>
        resource ? [{ binding, resource }] : [],
      ),
    });
  }
  async function draw({ F, layers, motion, t, fps, generation }, W, H, canvas) {
    if (ctx?.canvas !== canvas) {
      ctx?.unconfigure();
      ctx = canvas.getContext('webgpu');
      ctx.configure({
        device,
        format: state.format,
        alphaMode: 'premultiplied',
      });
    }
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    for (const [i, layer] of layers.entries()) {
      const { img, width, height, bw, bh, p, cut, blur, crop, mask, rad, fx } =
        layer;
      const slot = (slots[i] ??= { data: new Float32Array(28 + FX_MAX * 4) });
      const { data } = slot;
      slot.uniform ??= device.createBuffer({
        size: data.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const angle = (p.rot * Math.PI) / 180;
      const circle = mask === 'circle';
      // Keep the separable kernel within twelve texels of the centre.
      const sigma = (layer.sigma * W) / F.w;
      const divisor = 2 ** Math.max(0, Math.ceil(Math.log2(sigma / 4)));
      const w = Math.ceil(W / divisor),
        h = Math.ceil(H / divisor);
      if (sigma) {
        slot.a = surface(`a${i}`, w, h);
        slot.b = surface(`b${i}`, w, h);
      }
      data.set([
        F.w,
        F.h,
        p.x,
        p.y,
        bw * p.s,
        bh * p.s,
        Math.cos(angle),
        Math.sin(angle),
        p.op > 0.002 ? Math.min(1, p.op) : 0,
        fx.length,
        circle ? 2 : mask === 'round' ? 1 : 0,
        Math.max(0, rad ?? 24),
        ...(crop || [0, 0, 1, 1]),
        F.w / w,
        F.h / h,
        width,
        height,
        ...(layer.clipRect || [0, 0, 1, 1]),
        layer.clipCircle ?? -1,
        w,
        h,
        sigma / divisor,
      ]);
      for (const [j, effect] of fx.entries()) data.set(effect, 28 + 4 * j);
      device.queue.writeBuffer(slot.uniform, 0, data);
      // The caller holds the decoder surface until submission. The import
      // expires with that frame, unlike the reusable cutout texture below.
      slot.external = null;
      if (
        !cut &&
        typeof VideoFrame === 'function' &&
        img instanceof VideoFrame &&
        device.importExternalTexture
      ) {
        slot.external = bind(state.decoded, [
          { buffer: slot.uniform },
          sampler,
          null,
          device.importExternalTexture({ source: img }),
        ]);
        continue;
      }
      const format = cut ? state.format : 'rgba8unorm';
      if (
        slot.tex?.width !== width ||
        slot.tex.height !== height ||
        slot.tex.format !== format
      ) {
        slot.tex?.destroy();
        slot.tex = device.createTexture({
          size: [width, height],
          format,
          usage:
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.RENDER_ATTACHMENT |
            GPUTextureUsage.COPY_DST,
        });
        slot.view = slot.tex.createView();
        slot.group = bind(state.image, [
          { buffer: slot.uniform },
          sampler,
          slot.view,
        ]);
      }
      if (cut) await cuts.layer(img, blur, slot.view);
      else
        device.queue.copyExternalImageToTexture(
          { source: img },
          { texture: slot.tex, premultipliedAlpha: true },
          [width, height],
        );
    }
    const encoder = device.createCommandEncoder();
    const begin = (view) =>
      encoder.beginRenderPass({
        colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }],
      });
    function paint(pass, pipeline, group) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(4);
    }
    function filter(view, pipeline, resources) {
      const pass = begin(view);
      paint(pass, pipeline, bind(pipeline, resources));
      pass.end();
    }
    for (const [i, layer] of layers.entries()) {
      const slot = slots[i];
      slot.pipeline = slot.external ? state.decoded : state.image;
      slot.input = slot.external || slot.group;
      if (!layer.sigma) continue;
      const { a, b, uniform } = slot;
      const first = begin(a);
      paint(first, slot.pipeline, slot.input);
      first.end();
      filter(b, state.horizontal, [{ buffer: uniform }, null, a]);
      filter(a, state.vertical, [{ buffer: uniform }, null, b]);
      slot.pipeline = state.blit;
      slot.input = bind(state.blit, [null, sampler, a]);
    }
    const output = ctx.getCurrentTexture().createView();
    const current = motion ? surface(`frame${index}`, W, H) : output;
    const pass = begin(current);
    for (let i = 0; i < layers.length; i++)
      paint(pass, slots[i].pipeline, slots[i].input);
    pass.end();
    if (motion) {
      const scale = Math.max(1, Math.ceil(Math.max(W, H) / 960));
      const w = Math.ceil(W / scale),
        h = Math.ceil(H / scale);
      const gray = surface(`gray${index}`, w, h, 'r8unorm');
      filter(gray, state.luma, [null, sampler, current]);
      const ids = layers.map((l) => l.id);
      if (
        last &&
        last.generation === generation &&
        last.W === W &&
        last.H === H &&
        t > last.t &&
        t - last.t <= 1.5 / fps &&
        last.ids.length === ids.length &&
        ids.every((id, i) => id === last.ids[i])
      ) {
        const vectors = surface(
          'vectors',
          Math.ceil(w / 4),
          Math.ceil(h / 4),
          'rgba16float',
        );
        filter(vectors, state.estimate, [null, sampler, gray, null, last.gray]);
        filter(output, state[motion], [
          null,
          sampler,
          motion === 'flow' ? null : current,
          null,
          motion === 'denoise' ? last.current : null,
          vectors,
        ]);
      } else filter(output, state.blit, [null, sampler, current]);
      last = { t, W, H, generation, ids, gray, current };
      index = 1 - index;
    } else last = null;
    device.queue.submit([encoder.finish()]);
  }
  return {
    async render(stack, W, H, screen) {
      if (state.lost) throw new Error('WebGPU device lost');
      device.pushErrorScope('validation');
      device.pushErrorScope('out-of-memory');
      try {
        await draw(stack, W, H, screen || offscreen);
      } finally {
        const errors = await Promise.all([
          device.popErrorScope(),
          device.popErrorScope(),
        ]);
        for (const e of errors) if (e) throw new Error(e.message);
      }
      if (state.lost) throw new Error('WebGPU device lost');
      // Full screen: present the GPU surface below a transparent title
      // canvas rather than copying the entire output through Canvas2D.
      return {
        canvas: screen ? null : offscreen,
        presented: !!screen,
        overlays: stack.overlays,
        dip: stack.layers.at(-1).dip,
      };
    },
    close() {
      for (const texture of surfaces.values()) texture.destroy();
      for (const slot of slots) {
        slot.tex?.destroy();
        slot.uniform?.destroy();
      }
      cuts?.close();
      ctx?.unconfigure();
    },
  };
}
