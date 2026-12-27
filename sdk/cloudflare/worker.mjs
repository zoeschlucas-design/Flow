// Wrangler bundles this .wasm import as a precompiled WebAssembly.Module on Workers.
import payrollModule from './build/payroll.wasm';
import { createPayrollWorker } from './handler.mjs';

export default createPayrollWorker(payrollModule);
