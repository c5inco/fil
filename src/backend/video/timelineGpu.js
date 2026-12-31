import { FX_MAX, normEffect } from '../effects.js';
import { frameOf, sourceTime } from './edit.js';
import { cropOf, fitSize, shotsAt, shownOf } from './frame.js';
import { cutBlur } from './cutout.js';
import { hasBack } from './fitBack.js';
import { matteClip } from './matteCloud.js';
import { isScreen } from './screenFx.js';
import { planOf } from './trackMattes.js';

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

export function timelineMode(edit) {
  try {
    if (!navigator.gpu || localStorage.getItem('fil.webgpuTimeline') !== '1')
      return null;
  } catch {
    return null;
  }
  const videos = edit.clips.filter((c) => c.kind === 'video' && c.asset);
  if (videos.some((c) => c.cut && !c.cutBg && !c.crop && !matteClip(c)))
    return 'cuts';
  return videos.some((c) => c.fx?.some((e) => !e.off && looks.includes(e.t)))
    ? 'layers'
    : null;
}

// Only flatten a contiguous stack. A matte or a title behind a person can
// reach back into a lower lane, so keep the entire frame on Fil in that case.
export function videoStack(edit, t, media) {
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
      shot.clipRect ||
      shot.clipCircle != null ||
      shot.dip ||
      shot.streak ||
      p.rx ||
      p.ry ||
      p.win ||
      p.blur ||
      p.mask != null ||
      p.reveal < 1 ||
      p.draw < 1 ||
      p.s <= 0.001 ||
      p.op <= 0.002
    )
      return null;
    const fx = [];
    for (const e of c.fx || []) {
      if (e.off) continue;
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
    if (!(width > 0 && height > 0 && Math.max(width, height) <= 4096))
      return null;
    const [bw, bh] = fitSize(...shownOf(c, w, h), F, c.fit);
    layers.push({
      img,
      width,
      height,
      bw,
      bh,
      crop,
      fx,
      p,
      cut: c.cut,
      blur: cutBlur(c, width / bw),
      mask: c.cut === 'remove' ? null : c.mask,
      rad: c.rad,
    });
  }
  if (!layers.some((l) => l.cut)) {
    if (!layers.some((l) => l.fx.length)) return null;
    // Above one UHD frame of inputs, high-rate colour-only playback
    // can repeat source frames even at 60 stage draws per second.
    if (
      media.live &&
      edit.fps > 30 &&
      layers.reduce((sum, l) => sum + l.width * l.height, 0) > 3840 * 2160
    )
      return null;
  }
  const overlays = shots.slice(layers.length);
  if (overlays.some((s) => s.clip.kind === 'video')) return null;
  return { F, layers, overlays };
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
  const pipeline = await device.createRenderPipelineAsync({
    layout: 'auto',
    vertex: { module, entryPoint: 'place' },
    fragment: { module, entryPoint: 'image', targets },
    primitive: { topology: 'triangle-strip' },
  });
  const state = { pipeline, format };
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
  const canvas = new OffscreenCanvas(2, 2);
  const ctx = canvas.getContext('webgpu');
  ctx.configure({ device, format: state.format, alphaMode: 'premultiplied' });
  const sampler = device.createSampler({
    minFilter: 'linear',
    magFilter: 'linear',
  });
  const slots = [];
  async function draw({ F, layers }, W, H) {
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    for (const [i, layer] of layers.entries()) {
      const { img, width, height, bw, bh, p, cut, blur, crop, mask, rad, fx } =
        layer;
      const slot = (slots[i] ??= { data: new Float32Array(20 + FX_MAX * 4) });
      const { data } = slot;
      slot.uniform ??= device.createBuffer({
        size: data.byteLength,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      const angle = (p.rot * Math.PI) / 180;
      const circle = mask === 'circle';
      data.set([
        F.w,
        F.h,
        p.x,
        p.y,
        bw * p.s,
        bh * p.s,
        Math.cos(angle),
        Math.sin(angle),
        Math.min(1, p.op),
        fx.length,
        circle ? 2 : mask === 'round' ? 1 : 0,
        Math.max(0, rad ?? 24),
        ...(crop || [0, 0, 1, 1]),
        F.w / W,
        F.h / H,
        width,
        height,
      ]);
      for (const [j, effect] of fx.entries()) data.set(effect, 20 + 4 * j);
      device.queue.writeBuffer(slot.uniform, 0, data);
      // Reuse each lane's texture and bindings across frames, whether
      // it takes a held playback frame or the export reader's canvas.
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
        slot.group = device.createBindGroup({
          layout: state.pipeline.getBindGroupLayout(0),
          entries: [
            { binding: 0, resource: { buffer: slot.uniform } },
            { binding: 1, resource: sampler },
            { binding: 2, resource: slot.view },
          ],
        });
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
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: ctx.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    pass.setPipeline(state.pipeline);
    for (let i = 0; i < layers.length; i++) {
      pass.setBindGroup(0, slots[i].group);
      pass.draw(4);
    }
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
  return {
    async render(stack, W, H) {
      if (state.lost) throw new Error('WebGPU device lost');
      device.pushErrorScope('validation');
      device.pushErrorScope('out-of-memory');
      try {
        await draw(stack, W, H);
      } finally {
        const errors = await Promise.all([
          device.popErrorScope(),
          device.popErrorScope(),
        ]);
        for (const e of errors) if (e) throw new Error(e.message);
      }
      if (state.lost) throw new Error('WebGPU device lost');
      return { canvas, overlays: stack.overlays };
    },
    close() {
      for (const slot of slots) {
        slot.tex?.destroy();
        slot.uniform?.destroy();
      }
      cuts?.close();
      ctx.unconfigure();
    },
  };
}
