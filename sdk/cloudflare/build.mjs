// Build with the repository's native Flow seed, not a substitute compiler.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sdk = dirname(fileURLToPath(import.meta.url));
const root = resolve(process.env.FLOW_REPO_ROOT ?? resolve(sdk, '../..'));
const compilerRoot = resolve(process.env.FLOW_COMPILER_ROOT ?? root);
const build = resolve(sdk, 'build');
const seed = resolve(root, 'bootstrap/linux-x86_64/flowc_native');
const maxBuffer = 128 * 1024 * 1024;

function sourceLines(source) {
  const text = readFileSync(source, 'utf8').replace(/\r\n/g, '\n');
  return text.endsWith('\n') ? text.slice(0, -1).split('\n') : text.split('\n');
}

function payload(mode, path) {
  const lines = sourceLines(path);
  return [mode, '1', String(lines.length), ...lines].join('\n') + '\n';
}

function run(binary, input) {
  return execFileSync(binary, [], {
    input, encoding: 'utf8', maxBuffer, timeout: 120_000,
    env: { PATH: '' },
  });
}

function decode(output, marker) {
  const lines = output.split(/\r?\n/);
  const start = lines.indexOf(marker + '_BEGIN');
  const end = lines.indexOf(marker + '_END', start + 1);
  if (start < 0 || end <= start || lines.some(l => /^FLOW_ERR:|^FLOWVM_ERR:/.test(l))) {
    throw new Error('Flow compilation failed: ' + output.split(/\r?\n/).filter(Boolean).slice(-16).join('\n').slice(0, 3000));
  }
  const hex = lines.slice(start + 1, end).join('').replace(/\s/g, '');
  if (!hex || hex.length % 2 || !/^[0-9a-f]+$/i.test(hex)) throw new Error('Invalid Flow compiler hex output');
  return Buffer.from(hex, 'hex');
}

function verifySeed() {
  if (process.platform !== 'linux' || process.arch !== 'x64') {
    throw new Error('The checked-in native bootstrap needs Linux x86-64 (e.g. GitHub Actions or WSL2 x64).');
  }
  const sums = readFileSync(resolve(root, 'bootstrap/SHA256SUMS'), 'utf8');
  const expected = sums.match(/^([0-9a-f]{64})\s+\*?linux-x86_64\/flowc_native\s*$/mi)?.[1];
  const actual = createHash('sha256').update(readFileSync(seed)).digest('hex');
  if (!expected || actual !== expected.toLowerCase()) throw new Error('Flow bootstrap checksum mismatch');
}

function nativeTool(name, source) {
  const out = resolve(build, name);
  writeFileSync(out, decode(run(seed, payload('native-x64', source)), 'FLOW_ELF_HEX'));
  chmodSync(out, 0o755);
  return out;
}

function vmInput(bytecode, lines) {
  return ['run', String(bytecode.length), ...Array.from(bytecode, b => b.toString(16).padStart(2,'0')), String(lines.length), ...lines].join('\n') + '\n';
}

export function buildCompiler() {
  mkdirSync(build, { recursive: true });
  verifySeed();
  const flowc = nativeTool('flowc', resolve(root, 'compiler/flowc.flow'));
  const flowvm = nativeTool('flowvm', resolve(root, 'runtime/flowvm.flow'));
  const wasmCompiler = decode(run(flowc, payload('compile', resolve(compilerRoot, 'compiler/flowc_wasm.flow'))), 'FLOWB_HEX');
  return { flowvm, wasmCompiler };
}

export function compileFlow(compiler, source, output) {
  const lines = sourceLines(source);
  const vmOut = run(compiler.flowvm, vmInput(compiler.wasmCompiler, ['wasm', '1', String(lines.length), ...lines]));
  const wasm = decode(vmOut, 'WASM_HEX');
  if (!WebAssembly.validate(wasm)) throw new Error('Flow emitted an invalid WebAssembly module');
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, wasm);
  console.log('Flow Wasm:', output, '(' + wasm.length + ' bytes)');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const compiler = buildCompiler();
  if (!args.length) {
    compileFlow(compiler, resolve(sdk, 'examples/payroll.flow'), resolve(build, 'payroll.wasm'));
    compileFlow(compiler, resolve(sdk, 'examples/echo.flow'), resolve(build, 'echo.wasm'));
    compileFlow(compiler, resolve(sdk, 'examples/overflow.flow'), resolve(build, 'overflow.wasm'));
  } else if (args.length === 3 && args[1] === '-o') {
    compileFlow(compiler, resolve(args[0]), resolve(args[2]));
  } else {
    throw new Error('Usage: node build.mjs [program.flow -o output.wasm]');
  }
}
