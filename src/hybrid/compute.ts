/** Shared validation, a JavaScript correctness baseline, and genuine browser GPU work. */
export const MAXIMUM_COMPUTE_VALUES = 100_000;
export const DEFAULT_COMPUTE_VALUES = [1, 2, 3, 4, 5];
export function validateComputeValues(input: unknown = DEFAULT_COMPUTE_VALUES): number[] {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAXIMUM_COMPUTE_VALUES)
    throw new Error('计算输入需要 1～100000 个有限数字。');
  for (let index = 0; index < input.length; index++) {
    if (
      typeof input[index] !== 'number' ||
      !Number.isFinite(input[index]) ||
      Math.abs(input[index]) > 1e9
    )
      throw new Error('计算输入必须是有限数字，绝对值最多 1e9，不能包含空位。');
  }
  return input.slice() as number[];
}
export interface NumberSummary {
  count: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
  variance: number;
}
export function summarizeJavaScript(input: unknown): NumberSummary {
  const values = validateComputeValues(input);
  let sum = 0,
    compensation = 0,
    mean = 0,
    m2 = 0,
    min = Infinity,
    max = -Infinity;
  values.forEach((value, index) => {
    const adjusted = value - compensation,
      next = sum + adjusted;
    compensation = next - sum - adjusted;
    sum = next;
    const delta = value - mean;
    mean += delta / (index + 1);
    m2 += delta * (value - mean);
    min = Math.min(min, value);
    max = Math.max(max, value);
  });
  return {
    count: values.length,
    sum,
    mean: sum / values.length,
    min,
    max,
    variance: Math.max(0, m2 / values.length),
  };
}
export interface ComputeWasmExports {
  memory: WebAssembly.Memory;
  sum(pointer: number, count: number): number;
  mean(pointer: number, count: number): number;
}
export async function instantiateComputeWasm(bytes: Uint8Array): Promise<ComputeWasmExports> {
  // A detached copy makes Buffer/SharedArrayBuffer ownership irrelevant to WebAssembly.
  const binary = Uint8Array.from(bytes);
  if (!WebAssembly.validate(binary))
    throw new Error('打包的 compute.wasm 不是有效 WebAssembly 模块。');
  const { instance } = await WebAssembly.instantiate(binary);
  const exports = instance.exports;
  if (
    !(exports.memory instanceof WebAssembly.Memory) ||
    typeof exports.sum !== 'function' ||
    typeof exports.mean !== 'function'
  )
    throw new Error('WASM 缺少 memory / sum / mean 导出。');
  return exports as unknown as ComputeWasmExports;
}
export function calculateWasm(exports: ComputeWasmExports, input: unknown) {
  const values = validateComputeValues(input),
    required = values.length * Float64Array.BYTES_PER_ELEMENT;
  if (required > exports.memory.buffer.byteLength)
    exports.memory.grow(Math.ceil((required - exports.memory.buffer.byteLength) / 65536));
  new Float64Array(exports.memory.buffer, 0, values.length).set(values);
  const started = performance.now();
  const sum = exports.sum(0, values.length),
    mean = exports.mean(0, values.length);
  const durationMs = performance.now() - started;
  const baseline = summarizeJavaScript(values);
  const tolerance = Math.max(1, Math.abs(baseline.sum)) * 1e-12;
  return {
    count: values.length,
    sum,
    mean,
    durationMs,
    baseline: { sum: baseline.sum, mean: baseline.mean },
    verified:
      Math.abs(sum - baseline.sum) <= tolerance && Math.abs(mean - baseline.mean) <= tolerance,
    memoryBytes: exports.memory.buffer.byteLength,
  };
}

/** Renderer path demonstrates Chromium WebAssembly and the application's CSP. */
export async function runWasmDemo(input: unknown = DEFAULT_COMPUTE_VALUES) {
  const values = validateComputeValues(input);
  const module = await import('../../resources/hybrid/compute.wasm?url');
  const response = await fetch(module.default);
  if (!response.ok) throw new Error('渲染进程无法加载真实 WASM 文件：HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const started = performance.now();
  const exports = await instantiateComputeWasm(bytes);
  const compilationMs = performance.now() - started;
  const result = calculateWasm(exports, values);
  return {
    ...result,
    engine: 'Chromium WebAssembly renderer',
    implementation: 'Bundled WAT → WebAssembly f64',
    compilationMs,
    moduleBytes: bytes.length,
    message: result.verified
      ? '渲染进程加载的真实 WASM 已通过 JavaScript 基准核对；CSP 仅允许 wasm-unsafe-eval，不放开任意 JavaScript eval。计时不代表 WASM 比 JavaScript 更快。'
      : 'WASM 已运行，但未通过结果核对。',
  };
}

export interface GpuDemoResult {
  available: boolean;
  implementation: 'WebGL2 fragment shader';
  message: string;
  webgpuAvailable: boolean;
  webgpuAdapterAvailable?: boolean;
  webgpuFeatures?: string[];
  webgpuMessage?: string;
  values: number[];
  actualPixels?: number[];
  expectedPixels?: number[];
  verified?: boolean;
  submitMs?: number;
  readbackMs?: number;
  vendor?: string;
  renderer?: string;
  hardwareAccelerationGuaranteed: false;
}
/** Calculates f(x)=x*x+1 in a real fragment shader, reads pixels, then releases all GL resources. */
export async function runGpuDemo(input: unknown = [1, 2, 3, 4]): Promise<GpuDemoResult> {
  const values = validateComputeValues(input);
  if (
    values.length > 64 ||
    values.some((value) => !Number.isInteger(value) || value < 0 || value > 15)
  )
    throw new Error('GPU 像素实验需要 1～64 个 0～15 的整数，以便精确编码到 8 位像素。');
  const webgpuAvailable = typeof navigator !== 'undefined' && 'gpu' in navigator;
  const base: GpuDemoResult = {
    available: false,
    implementation: 'WebGL2 fragment shader',
    message: '',
    webgpuAvailable,
    values,
    hardwareAccelerationGuaranteed: false,
  };
  if (webgpuAvailable) {
    const gpu = (
      navigator as unknown as {
        gpu?: { requestAdapter(): Promise<{ features: Iterable<string> } | null> };
      }
    ).gpu;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const adapter = await Promise.race([
        gpu!.requestAdapter(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('WebGPU adapter 检测超过 3 秒。')), 3_000);
        }),
      ]);
      base.webgpuAdapterAvailable = Boolean(adapter);
      base.webgpuFeatures = adapter ? Array.from(adapter.features).slice(0, 24) : [];
      base.webgpuMessage = adapter
        ? '真实 requestAdapter 返回适配器；没有创建设备或执行 WebGPU 推理。'
        : 'WebGPU API 存在，但 requestAdapter 返回 null。';
    } catch (error) {
      base.webgpuAdapterAvailable = false;
      base.webgpuMessage = error instanceof Error ? error.message : String(error);
    } finally {
      if (timer) clearTimeout(timer);
    }
  } else base.webgpuMessage = '当前浏览器没有提供 WebGPU API。';
  if (typeof document === 'undefined')
    return { ...base, message: 'WebGL 实验需要真实的浏览器渲染进程。' };
  const canvas = document.createElement('canvas');
  canvas.width = values.length;
  canvas.height = 1;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false,
  });
  if (!gl)
    return { ...base, message: '当前运行环境无法创建 WebGL2 上下文，请检查 Chromium 图形环境。' };
  const shaders: WebGLShader[] = [];
  let program: WebGLProgram | null = null,
    vertexArray: WebGLVertexArrayObject | null = null;
  const shader = (kind: number, source: string) => {
    const compiled = gl.createShader(kind);
    if (!compiled) throw new Error('创建 GPU 着色器失败。');
    shaders.push(compiled);
    gl.shaderSource(compiled, source);
    gl.compileShader(compiled);
    if (!gl.getShaderParameter(compiled, gl.COMPILE_STATUS))
      throw new Error('GLSL 编译失败：' + gl.getShaderInfoLog(compiled));
    return compiled;
  };
  try {
    const vertex = shader(
      gl.VERTEX_SHADER,
      '#version 300 es' +
        String.fromCharCode(10) +
        'void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }',
    );
    const fragment = shader(
      gl.FRAGMENT_SHADER,
      '#version 300 es' +
        String.fromCharCode(10) +
        'precision highp float; uniform float values[64]; out vec4 color; void main(){ int i=int(gl_FragCoord.x); float x=values[i]; color=vec4((x*x+1.0)/255.0,0.0,0.0,1.0); }',
    );
    program = gl.createProgram();
    if (!program) throw new Error('创建 GPU 程序失败。');
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error('GLSL 链接失败：' + gl.getProgramInfoLog(program));
    vertexArray = gl.createVertexArray();
    gl.bindVertexArray(vertexArray);
    gl.useProgram(program);
    const uniforms = new Float32Array(64);
    uniforms.set(values);
    gl.uniform1fv(gl.getUniformLocation(program, 'values[0]'), uniforms);
    gl.viewport(0, 0, canvas.width, 1);
    gl.disable(gl.DITHER);
    gl.disable(gl.BLEND);
    const started = performance.now();
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const submitMs = performance.now() - started;
    const bytes = new Uint8Array(values.length * 4),
      readbackStarted = performance.now();
    gl.readPixels(0, 0, values.length, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    const readbackMs = performance.now() - readbackStarted;
    if (gl.getError() !== gl.NO_ERROR) throw new Error('GPU 像素回读失败。');
    const actualPixels = values.map((_, index) => bytes[index * 4]),
      expectedPixels = values.map((value) => value * value + 1);
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = String(gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR));
    const renderer = String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const verified = actualPixels.every((value, index) => value === expectedPixels[index]);
    return {
      ...base,
      available: true,
      actualPixels,
      expectedPixels,
      verified,
      submitMs,
      readbackMs,
      vendor,
      renderer,
      message: verified
        ? '片元着色器实际计算与像素回读验证通过。可能使用硬件 GPU 或软件图形后端；提交/回读计时不是纯 GPU 执行时间，也不证明比 JavaScript 更快。'
        : 'WebGL2 已执行，但像素值与预期不同，请查看图形后端和数据。',
    };
  } finally {
    gl.bindVertexArray(null);
    if (vertexArray) gl.deleteVertexArray(vertexArray);
    gl.useProgram(null);
    if (program) gl.deleteProgram(program);
    shaders.forEach((item) => gl.deleteShader(item));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.width = 0;
    canvas.height = 0;
  }
}
