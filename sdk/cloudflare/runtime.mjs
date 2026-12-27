// Flow host ABI v1. Works in Workers and Node without filesystem or Node APIs.
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MIN_I64 = -(1n << 63n), MAX_I64 = (1n << 63n) - 1n;
const CAPACITY = 65536;
export class FlowRunError extends Error {
  constructor(status) {
    super(`Flow execution failed (status ${status})`);
    this.name = 'FlowRunError';
    this.status = status;
  }
}

export function encodeInputs(inputs) {
  if (!Array.isArray(inputs)) throw new TypeError('Flow inputs must be an array');
  const buffer = new Uint8Array(CAPACITY);
  const view = new DataView(buffer.buffer);
  let pos = 0;
  for (const value of inputs) {
    let tag, size, bytes, number;
    if (typeof value === 'string') {
      // Reject clearly oversized strings before creating their UTF-8 representation.
      if (value.length > CAPACITY) throw new RangeError('Flow input capacity exceeded');
      tag = 3; bytes = encoder.encode(value); size = bytes.length;
    } else if (typeof value === 'boolean') {
      tag = 4; size = 8; number = value ? 1n : 0n;
    } else if (typeof value === 'bigint' || Number.isSafeInteger(value)) {
      tag = 1; size = 8; number = BigInt(value);
      if (number < MIN_I64 || number > MAX_I64) throw new RangeError('Flow whole number out of signed 64-bit range');
    } else {
      throw new TypeError('Flow input must be text, boolean, bigint, or safe integer');
    }
    if (pos + 8 + size > CAPACITY) throw new RangeError('Flow input capacity exceeded');
    view.setUint32(pos, tag, true);
    view.setUint32(pos + 4, size, true);
    if (bytes) buffer.set(bytes, pos + 8);
    else view.setBigInt64(pos + 8, number, true);
    pos += 8 + size;
  }
  return buffer.subarray(0, pos);
}

/** A precompiled, trusted Flow Wasm module; a fresh instance isolates each call. */
export function runFlow(module, inputs = []) {
  if (!(module instanceof WebAssembly.Module)) throw new TypeError('Expected a precompiled Flow WebAssembly.Module');
  if (WebAssembly.Module.imports(module).length !== 0) throw new TypeError('Flow Wasm must have zero imports');
  const packed = encodeInputs(inputs);
  const { exports: e } = new WebAssembly.Instance(module);
  if (e.flow_abi_version?.value !== 1 || !(e.memory instanceof WebAssembly.Memory) ||
      typeof e.run !== 'function' || !(e.length instanceof WebAssembly.Global) ||
      !(e.input_length instanceof WebAssembly.Global) || e.input_capacity?.value !== CAPACITY) {
    throw new TypeError('Incompatible Flow host ABI');
  }
  const ptr = e.input_ptr?.value;
  if (!Number.isSafeInteger(ptr) || ptr < 0 || ptr + CAPACITY > e.memory.buffer.byteLength) {
    throw new TypeError('Invalid Flow input buffer');
  }
  new Uint8Array(e.memory.buffer, ptr, packed.length).set(packed);
  e.input_length.value = packed.length;
  const status = e.run();
  if (status !== 0) throw new FlowRunError(status);
  const length = e.length.value;
  if (!Number.isSafeInteger(length) || length < 0 || length > ptr || length > e.memory.buffer.byteLength) {
    throw new RangeError('Invalid Flow output buffer');
  }
  return decoder.decode(new Uint8Array(e.memory.buffer, 0, length));
}
