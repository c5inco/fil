import { blurOf, FX_MAX, normEffect, rgbOf } from '../effects.js';
import { frameOf, sourceTime } from './edit.js';
import { cropOf, fitSize, seenOf, shotsAt, shownOf } from './frame.js';
import { cutBack, cutBlur, guideSize } from './cutout.js';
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
  'teal_orange',
  'noir',
  'silver',
  'retro',
  'vignette',
  'posterize',
  'overlay',
  'grain',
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
  if (videos.some((c) => c.cut && !matteClip(c))) return 'cuts';
  return (videos.length &&
    (motionEffect() || edit.clips.some((c) => c.kind === 'image'))) ||
    videos.some((c) => c.ov) ||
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
export function videoStack(edit, t, media, picture = media.picture) {
  const shots = shotsAt(edit, t);
  if (planOf(edit, shots) || shots.some((s) => s.clip.behind)) return null;
  const F = frameOf(edit.ratio),
    layers = [];
  const motion = motionEffect();
  shotsLoop: for (const shot of shots) {
    const { clip: c, pose: p } = shot;
    // A bitmap between camera layers can stay resident as its pose changes.
    // Leave unsupported overlays on Fil. If a video follows one, the
    // check below rejects the whole stack to preserve the drawing order.
    const still = c.kind === 'image';
    if (c.kind !== 'video' && (!still || motion || c.cut)) break;
    if (
      layers.length === 8 ||
      !c.asset ||
      c.html ||
      c.lift ||
      c.grp ||
      isScreen(c) ||
      hasBack(c) ||
      matteClip(c) ||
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
      break;
    const time = sourceTime(c, Math.max(c.at, Math.min(t, c.at + c.dur)));
    const fx = [];
    for (const e of c.fx || []) {
      if (e.off || e.t === 'blur') continue;
      const id = looks.indexOf(e.t);
      if (id < 0 || fx.length === FX_MAX) break shotsLoop;
      const { v, s, f, c: color } = normEffect(e);
      if (e.t === 'grain') {
        // Match fxPixels: a freeze holds the pattern, a retime changes it.
        fx.push([id, v, s, Math.round(time * (edit.fps || 30)) % 997]);
      } else if (color) {
        const [r, g, b] = rgbOf(color);
        fx.push([id, v, r + (g << 8) + (b << 16)]);
      } else fx.push([id, v, s ?? 0, f ?? 0]);
    }
    const crop = cropOf(c);
    const frame = media(c, time);
    if (!frame) break;
    const { img, w, h } = frame;
    if (
      still &&
      !(typeof ImageBitmap === 'function' && img instanceof ImageBitmap)
    )
      break;
    let width = img.displayWidth || img.width,
      height = img.displayHeight || img.height;
    // Segment only the visible picture. A decoder texture is sampled
    // through the crop; a canvas is cropped once on upload.
    let origin;
    if (c.cut && crop) {
      origin = [Math.round(width * crop[0]), Math.round(height * crop[1])];
      width = Math.round(width * crop[2]) - origin[0];
      height = Math.round(height * crop[3]) - origin[1];
    }
    const decoded =
      typeof VideoFrame === 'function' && img instanceof VideoFrame;
    const directMask = decoded && !!c.cut;
    if (!decoded && c.cut === 'blur' && fx.length) return null;
    const limit = c.cut && !directMask ? 4096 : 8192;
    if (!(width > 0 && height > 0 && Math.max(width, height) <= limit)) break;
    const [bw, bh] = fitSize(...shownOf(c, w, h), F, c.fit);
    const backdrop = c.cut === 'remove' && cutBack(c.cutBg);
    const photo = backdrop?.asset && picture?.(backdrop.asset)?.img;
    if (
      backdrop?.asset &&
      (!directMask ||
        typeof ImageBitmap !== 'function' ||
        !(photo instanceof ImageBitmap) ||
        !photo.width ||
        !photo.height ||
        Math.max(photo.width, photo.height) > 8192)
    )
      return null;
    layers.push({
      id: c.id,
      still,
      sigma: Math.hypot(p.blur > 0.3 ? p.blur : 0, blurOf(c.fx) * p.s),
      img,
      width,
      height,
      bw,
      bh,
      crop: c.cut && !decoded ? null : crop,
      directMask,
      decoded,
      origin,
      photo,
      backdrop: photo ? null : backdrop,
      fx,
      p,
      clipRect: shot.clipRect,
      clipCircle: shot.clipCircle,
      dip: shot.dip,
      cut: c.cut,
      blur: cutBlur(c, width / bw),
      mask: c.cut === 'remove' && !backdrop ? null : c.mask,
      rad: c.rad,
    });
  }
  if (
    !layers.some((l) => !l.still) ||
    (layers.length === 1 &&
      !motion &&
      !layers.some(
        (l, i) => l.cut || l.sigma || l.fx.length || shots[i].clip.trans?.type,
      ))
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
      'removed',
      'replaced',
      'defocused',
      'background',
      'softX',
      'softY',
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
          : ['estimate', 'background', 'softX', 'softY'].includes(name)
            ? 'rgba16float'
            : null;
      state[name] = [
        'image',
        'decoded',
        'removed',
        'replaced',
        'defocused',
      ].includes(name)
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
  function surface(
    key,
    w,
    h,
    format = state.format,
    usage = GPUTextureUsage.RENDER_ATTACHMENT,
  ) {
    let tex = surfaces.get(key);
    if (tex?.width !== w || tex.height !== h) {
      tex?.destroy();
      tex = device.createTexture({
        size: [w, h],
        format,
        usage: GPUTextureUsage.TEXTURE_BINDING | usage,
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
  // A decoder import leaves the slot's ordinary texture free for a photo.
  // Keep it across frames, just like a still placed on its own track.
  async function upload(slot, layer) {
    const { img, width, height, still, cut } = layer;
    const format = cut ? state.format : 'rgba8unorm';
    if (
      slot.tex?.width !== width ||
      slot.tex.height !== height ||
      slot.tex.format !== format
    ) {
      slot.tex?.destroy();
      slot.bitmap = null;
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
    if (still && slot.bitmap === img) return;
    slot.bitmap = still ? img : null;
    if (cut) await cuts.layer(img, layer.blur, slot.view, layer);
    else
      device.queue.copyExternalImageToTexture(
        { source: img },
        { texture: slot.tex, premultipliedAlpha: true },
        [width, height],
      );
  }
  async function draw(
    { F, layers, motion, t, fps, generation, background },
    W,
    H,
    canvas,
  ) {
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
    const masks = new Map();
    const encoder = device.createCommandEncoder();
    for (const [i, layer] of layers.entries()) {
      const { img, width, height, bw, bh, p, cut, blur, crop, mask, rad, fx } =
        layer;
      const [mw, mh] = layer.directMask ? guideSize(width, height) : [0, 0];
      const slot = (slots[i] ??= { data: new Float32Array(44 + FX_MAX * 4) });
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
        crop && !cut ? width * (crop[2] - crop[0]) : width,
        crop && !cut ? height * (crop[3] - crop[1]) : height,
        ...(layer.clipRect || [0, 0, 1, 1]),
        layer.clipCircle ?? -1,
        w,
        h,
        sigma / divisor,
        ...(seenOf(p, F, bw, bh) || [0, 0, 1, 1]),
        ...(layer.backdrop ? rgbOf(layer.backdrop.c) : [0, 0, 0, 0]),
        ...(layer.backdrop
          ? rgbOf(layer.backdrop.c2 || layer.backdrop.c)
          : [0, 0, 0, 0]),
        (blur * mw) / width,
        (blur * mh) / height,
        bw,
        bh,
      ]);
      for (const [j, effect] of fx.entries()) data.set(effect, 44 + 4 * j);
      device.queue.writeBuffer(slot.uniform, 0, data);
      // The caller holds the decoder surface until submission. The import
      // expires with that frame, unlike the reusable cutout texture below.
      slot.pipeline = state.image;
      if (layer.decoded) {
        const video = device.importExternalTexture({ source: img });
        let matte;
        if (layer.directMask) {
          // All synchronized copies see exactly the same person. Only
          // immutable VideoFrames can reuse a mask across held frames.
          if (!crop) matte = masks.get(img);
          if (!matte) {
            matte = surface(
              `mask${i}`,
              mw,
              mh,
              'rgba8unorm',
              GPUTextureUsage.STORAGE_BINDING,
            );
            if (crop || slot.masked !== img)
              await cuts.mask(video, width, height, matte, crop);
            slot.masked = crop ? null : img;
            if (!crop) masks.set(img, matte);
          }
        }
        const uniform = { buffer: slot.uniform };
        const inputs = [uniform, sampler, matte, video];
        slot.pipeline = matte ? state.removed : state.decoded;
        if (blur) {
          const a = surface(`back${i}`, mw, mh, 'rgba16float');
          const b = surface(`soft${i}`, mw, mh, 'rgba16float');
          filter(a, state.background, inputs);
          filter(b, state.softX, [uniform, null, a]);
          filter(a, state.softY, [uniform, null, b]);
          slot.pipeline = state.defocused;
          inputs.push(a);
        } else if (layer.photo) {
          const { photo } = layer;
          await upload(slot, {
            img: photo,
            width: photo.width,
            height: photo.height,
            still: true,
          });
          slot.pipeline = state.replaced;
          inputs.push(slot.view);
        }
        slot.input = bind(slot.pipeline, inputs);
        continue;
      }
      await upload(slot, layer);
      slot.input = slot.group;
    }
    function begin(view, clearValue) {
      return encoder.beginRenderPass({
        colorAttachments: [
          { view, clearValue, loadOp: 'clear', storeOp: 'store' },
        ],
      });
    }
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
    const pass = begin(current, background);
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
      // Playback: present the GPU surface below a transparent title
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
