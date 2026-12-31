import {
  getWebGpuDevice,
  loadAndCompile,
  loadLiteRt,
  Tensor,
} from '@litertjs/core';
import code from './cut.wgsl?raw';
import { MODEL, guideSize } from './cutout.js';

// Compile once per page. The model, its input and all the cutout passes
// share LiteRT's device, so no mask has to come back to JavaScript.
let ready;
async function compile() {
  await loadLiteRt('/litert_wasm_internal.js');
  const device = getWebGpuDevice();
  if (!device) throw new Error('No WebGPU device');
  const format = navigator.gpu.getPreferredCanvasFormat();
  const module = device.createShaderModule({ code });
  const compute = (entryPoint, constants) =>
    device.createComputePipelineAsync({
      layout: 'auto',
      compute: { module, entryPoint, constants },
    });
  const pipelines = await Promise.all([
    compute('resize'),
    compute('measure'),
    compute('fit'),
    compute('refine'),
    compute('blur', { horizontal: 1 }),
    compute('blur', { horizontal: 0 }),
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'triangle' },
      fragment: { module, entryPoint: 'composite', targets: [{ format }] },
    }),
  ]);
  const model = await loadAndCompile(MODEL, { accelerator: 'webgpu' });
  const runtime = { device, format, pipelines, model };
  device.lost.then(() => {
    runtime.lost = true;
  });
  return runtime;
}

export async function gpuCuts(stopped) {
  const runtime = await (ready ??= compile());
  if (stopped()) return null;
  if (runtime.lost) throw new Error('WebGPU device lost');
  const { device, format, pipelines, model } = runtime;
  const [resize, measure, fit, refine, horizontal, vertical, composite] =
    pipelines;
  const sampler = device.createSampler({
    minFilter: 'linear',
    magFilter: 'linear',
  });
  const canvas = new OffscreenCanvas(2, 2);
  const ctx = canvas.getContext('webgpu');
  ctx.configure({ device, format, alphaMode: 'premultiplied' });
  const rgb = device.createBuffer({
    size: 256 * 144 * 3 * 4,
    usage:
      GPUBufferUsage.STORAGE |
      GPUBufferUsage.COPY_SRC |
      GPUBufferUsage.COPY_DST,
  });
  const input = new Tensor(rgb, [1, 144, 256, 3], 'float32');
  const params = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const scratch = [];
  let source, w, h, radius, groups, measureInputs;
  function group(pipeline, entries) {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: Object.entries(entries).map(([binding, resource]) => ({
        binding: Number(binding),
        resource,
      })),
    });
  }
  function size(width, height) {
    for (const item of scratch.splice(0)) item.destroy();
    canvas.width = width;
    canvas.height = height;
    [w, h, radius] = guideSize(width, height);
    const texture = (format, size, usage) => {
      const t = device.createTexture({
        size,
        format,
        usage: usage | GPUTextureUsage.TEXTURE_BINDING,
      });
      scratch.push(t);
      return t;
    };
    const buffer = (bytes) => {
      const buffer = device.createBuffer({
        size: w * h * bytes,
        usage: GPUBufferUsage.STORAGE,
      });
      scratch.push(buffer);
      return { buffer };
    };
    source = texture(
      'rgba8unorm',
      [width, height],
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST,
    );
    const guide = texture(
      'rgba8unorm',
      [w, h],
      GPUTextureUsage.STORAGE_BINDING,
    ).createView();
    const tmp = texture(
      'rgba16float',
      [w, h],
      GPUTextureUsage.STORAGE_BINDING,
    ).createView();
    const soft = texture(
      'rgba16float',
      [w, h],
      GPUTextureUsage.STORAGE_BINDING,
    ).createView();
    const image = { 0: source.createView(), 1: sampler };
    const config = { 7: { buffer: params } };
    const windows = { 4: buffer(16), 5: buffer(8), ...config };
    measureInputs = { ...image, 4: windows[4], ...config };
    groups = new Map([
      [resize, group(resize, { ...image, 2: { buffer: rgb } })],
      [fit, group(fit, windows)],
      [refine, group(refine, { ...image, ...windows, 6: guide })],
      [
        horizontal,
        group(horizontal, { ...image, ...config, 8: guide, 9: tmp }),
      ],
      [vertical, group(vertical, { ...image, ...config, 8: tmp, 9: soft })],
      [
        composite,
        group(composite, { ...image, ...config, 8: guide, 10: soft }),
      ],
    ]);
  }
  function dispatch(encoder, pipeline, bindings = groups.get(pipeline)) {
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindings);
    pass.dispatchWorkgroups(
      pipeline === resize ? 32 : Math.ceil(w / 8),
      pipeline === resize ? 18 : Math.ceil(h / 8),
    );
    pass.end();
  }
  function compose(output, blur, target) {
    device.queue.writeBuffer(params, 0, new Float32Array([w, h, radius, blur]));
    const encoder = device.createCommandEncoder();
    dispatch(
      encoder,
      measure,
      group(measure, { ...measureInputs, 3: { buffer: output.toGpuBuffer() } }),
    );
    dispatch(encoder, fit);
    dispatch(encoder, refine);
    if (blur) {
      dispatch(encoder, horizontal);
      dispatch(encoder, vertical);
    }
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: target ?? ctx.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });
    pass.setPipeline(composite);
    pass.setBindGroup(0, groups.get(composite));
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
  return {
    device,
    // The layer is good until the next call. Submit all work using the
    // model's output before releasing it back to LiteRT. A timeline gives
    // each layer its own texture to keep until all tracks are ready.
    async layer(img, blur, target) {
      if (runtime.lost) throw new Error('WebGPU device lost');
      device.pushErrorScope('validation');
      device.pushErrorScope('out-of-memory');
      let output;
      try {
        const width = img.displayWidth || img.width;
        const height = img.displayHeight || img.height;
        if (source?.width !== width || source.height !== height)
          size(width, height);
        device.queue.copyExternalImageToTexture(
          { source: img },
          { texture: source, premultipliedAlpha: true },
          [width, height],
        );
        const encoder = device.createCommandEncoder();
        dispatch(encoder, resize);
        device.queue.submit([encoder.finish()]);
        [output] = await model.run(input);
        compose(output, blur, target);
      } finally {
        output?.delete();
        const errors = await Promise.all([
          device.popErrorScope(),
          device.popErrorScope(),
        ]);
        for (const error of errors) if (error) throw new Error(error.message);
      }
      if (runtime.lost) throw new Error('WebGPU device lost');
      if (!target) return { canvas, blur };
    },
    close() {
      input.delete();
      rgb.destroy();
      params.destroy();
      for (const item of scratch) item.destroy();
      ctx.unconfigure();
    },
  };
}
