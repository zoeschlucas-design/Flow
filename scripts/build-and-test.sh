#!/bin/sh
# Flow: rebuild and verify the entire toolchain from source with ZERO Rust and ZERO Cargo.
#
# Inputs : bootstrap/linux-x86_64/flowc_native  (deterministic native Linux x86-64 seed)
#          compiler/*.flow, runtime/*.flow, tools/*.flow, examples/, tests/fixtures/
# Tools  : POSIX sh, awk, core utilities; a C99 compiler (cc) for the embeddable
#          runtime; Node.js (optional) only for the browser-runtime Wasm check.
#
# Usage: sh scripts/build-and-test.sh
# Works on Linux x86-64. The seed and native binaries use direct Linux syscalls.

set -eu

root=$(CDPATH='' cd "$(dirname "$0")/.." && pwd)
cd "$root"
out="$root/build"
seed="$root/bootstrap/linux-x86_64/flowc_native"

FLOWC_FLOWB_SIZE=363610
FLOWVM_FLOWB_SIZE=275557

fail() { echo "build-and-test.sh: FAIL: $*" >&2; exit 1; }
note() { echo "build-and-test.sh: $*"; }
bytes() { wc -c < "$1" | tr -d ' '; }
lines() { wc -l < "$1" | tr -d ' '; }
clean_env() { env -i PATH="" "$@"; }

# Refuse to proceed if the seed does not match its recorded checksum.
if command -v sha256sum >/dev/null 2>&1; then
    (cd "$root/bootstrap" && sha256sum -c SHA256SUMS >/dev/null) || fail "bootstrap seed checksum mismatch"
fi

rm -rf "$out"
mkdir -p "$out/bin"

# Portable, byte-exact hex decoder (C99). Some awk versions (e.g. gawk in UTF-8
# locales, the default on GitHub's ubuntu-latest) turn printf "%c" bytes >= 128
# into multi-byte UTF-8, which corrupts decoded binaries.
command -v cc >/dev/null 2>&1 || fail "a C99 compiler (cc) is required"
cat > "$out/hex2bin.c" <<'EOF'
#include <stdio.h>
#include <string.h>
static int hv(int c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
int main(int argc, char **argv) {
    static char line[1 << 20];
    int on = 0, hi = -1;
    if (argc != 3) return 2;
    while (fgets(line, sizeof line, stdin)) {
        size_t n = strlen(line);
        while (n > 0 && (line[n - 1] == '\n' || line[n - 1] == '\r')) line[--n] = '\0';
        if (!on) { if (strcmp(line, argv[1]) == 0) on = 1; continue; }
        if (strcmp(line, argv[2]) == 0) { on = 0; continue; }
        for (size_t i = 0; i < n; i++) {
            int v = hv((unsigned char)line[i]);
            if (v < 0) continue;
            if (hi < 0) hi = v;
            else { putchar((hi << 4) | v); hi = -1; }
        }
    }
    return hi < 0 ? 0 : 1;
}
EOF
cc -std=c99 -O2 -o "$out/hex2bin" "$out/hex2bin.c" || fail "could not build hex decoder"

# native_input MODE FILE -> stdin protocol shared by the native compilers
native_input() {
    printf '%s\n1\n' "$1"
    lines "$2"
    cat "$2"
}

# hex_to_bin PREFIX : decode PREFIX_BEGIN/PREFIX_END hex block on stdin.
# Done with sed + bash printf '%b' because some awk versions (e.g. gawk in UTF-8
# locales, the default on GitHub's ubuntu-latest) encode printf "%c" bytes >= 128
# as multi-byte UTF-8, which corrupts the binary.
hex_to_bin() {
    "$out/hex2bin" "$1_BEGIN" "$1_END"
}

has_marker() { grep -q "^$2\$" "$1"; }

# compile_native COMPILER MODE SOURCE OUTBIN MARKER
compile_native() {
    native_input "$2" "$3" > "$out/.in"
    clean_env "$1" < "$out/.in" > "$out/.hex" 2> "$out/.err" || fail "native compile of $3 failed"
    has_marker "$out/.hex" "$5_BEGIN" || fail "native compile of $3 produced no $5_BEGIN (see $out/.hex, $out/.err)"
    hex_to_bin "$5" < "$out/.hex" > "$4"
    [ -s "$4" ] || fail "empty output for $3"
}

# bytecode_input SOURCE COLL -> stdin protocol for flowc_wasm (mode passed separately)
# ------------------------------------------------------------- Step 1: fixed point
note "Step 1: native self-hosting fixed point (env -i PATH=)"
[ -x "$seed" ] || fail "missing seed $seed"
native_input native-x64 "$root/compiler/flowc_native.flow" > "$out/fn_in.txt"
clean_env "$seed" < "$out/fn_in.txt" > "$out/s1.hex" 2> "$out/s1.err" || fail "seed failed to build s1"
has_marker "$out/s1.hex" FLOW_ELF_HEX_BEGIN || fail "seed produced no ELF output"
hex_to_bin FLOW_ELF_HEX < "$out/s1.hex" > "$out/flowc_native_s1"
chmod +x "$out/flowc_native_s1"
clean_env "$out/flowc_native_s1" < "$out/fn_in.txt" > "$out/s2.hex" 2> "$out/s2.err" || fail "s1 failed to build s2"
hex_to_bin FLOW_ELF_HEX < "$out/s2.hex" > "$out/flowc_native_s2"
chmod +x "$out/flowc_native_s2"
cmp -s "$seed" "$out/flowc_native_s1" || fail "seed != s1"
cmp -s "$out/flowc_native_s1" "$out/flowc_native_s2" || fail "s1 != s2"
note "PASS step 1: seed == s1 == s2 ($(bytes "$out/flowc_native_s2") bytes, byte-identical)"

# ------------------------------------------------ Step 2: native toolchain binaries
note "Step 2: build standalone native toolchain from s2 (env -i PATH=)"
for tool in flowc:compiler/flowc.flow flowvm:runtime/flowvm.flow flowpkg:tools/flowpkg.flow flowsdk:tools/flowsdk.flow flowtest:tools/flowtest.flow; do
    name=${tool%%:*}
    src=${tool#*:}
    compile_native "$out/flowc_native_s2" native-x64 "$root/$src" "$out/bin/$name" FLOW_ELF_HEX
    chmod +x "$out/bin/$name"
    note "  built build/bin/$name ($(bytes "$out/bin/$name") bytes)"
done
note "PASS step 2: 5/5 native toolchain binaries built"

# flowc_bytecode SOURCE OUT : compile Flow source to .flowb with native flowc (auto-links Use "<pkg>" modules)
flowc_bytecode() {
    pkgs=$(awk '/^[[:space:]]*Use[[:space:]]+"[^"]+"[[:space:]]+as[[:space:]]+/ { sub(/^[^"]*"/, ""); sub(/".*/, ""); print }' "$1" | sort -u)
    if [ -n "$pkgs" ]; then
        pcnt=$(printf '%s
' "$pkgs" | wc -l | tr -d ' ')
        {
            printf 'compile-modules
1
'
            lines "$1"
            cat "$1"
            printf '%s
' "$pcnt"
            for pkg in $pkgs; do
                msrc=""
                if [ -f "$root/stdlib/$pkg/src/lib.flow" ]; then
                    msrc="$root/stdlib/$pkg/src/lib.flow"
                elif [ -f "$root/flow-vendor/$pkg/main.flow" ]; then
                    msrc="$root/flow-vendor/$pkg/main.flow"
                else
                    fail "module package '$pkg' not found for $1"
                fi
                printf '%s
' "$pkg"
                lines "$msrc"
                cat "$msrc"
            done
        } > "$out/.in"
    else
        native_input compile "$1" > "$out/.in"
    fi
    clean_env "$out/bin/flowc" < "$out/.in" > "$2.hex" 2> "$2.err" || fail "native flowc failed on $1"
    has_marker "$2.hex" FLOWB_HEX_BEGIN || fail "native flowc produced no FLOWB for $1"
    hex_to_bin FLOWB_HEX < "$2.hex" > "$2"
}

# flowvm_run FLOWB OUT : run .flowb with native flowvm; program output written to OUT
flowvm_run() {
    {
        echo run
        bytes "$1"
        od -An -v -tx1 "$1" | awk '{ for (i = 1; i <= NF; i++) print $i }'
        echo 0
    } > "$1.vm.in"
    clean_env "$out/bin/flowvm" < "$1.vm.in" > "$1.vm.out" 2> "$1.vm.err" || fail "native flowvm failed on $1"
    has_marker "$1.vm.out" FLOWVM_OUT_BEGIN || fail "native flowvm produced no FLOWVM_OUT for $1"
    awk '$0 == "FLOWVM_OUT_BEGIN" { on = 1; next } $0 == "FLOWVM_OUT_END" { on = 0; next } on { print }' "$1.vm.out" > "$2"
}

# --------------------------------------------------------- Step 3: examples + parity
note "Step 3: run examples with fixtures through native flowc + flowvm + flowtest (env -i PATH=)"
passed=0
total=0
for fixture in "$root"/tests/fixtures/*.stdout; do
    [ -f "$fixture" ] || continue
    name=$(basename "$fixture" .stdout)
    src="$root/examples/$name.flow"
    [ -f "$src" ] || continue
    total=$((total + 1))
    flowc_bytecode "$src" "$out/$name.flowb"
    flowvm_run "$out/$name.flowb" "$out/$name.actual"
    {
        echo compare
        lines "$fixture"
        cat "$fixture"
        lines "$out/$name.actual"
        cat "$out/$name.actual"
    } > "$out/$name.flowtest.in"
    clean_env "$out/bin/flowtest" < "$out/$name.flowtest.in" > "$out/$name.flowtest.out" 2>&1 \
        || fail "native flowtest failed on $name"
    verdict=$(grep '^FLOWTEST_' "$out/$name.flowtest.out" || true)
    case "$verdict" in
        FLOWTEST_PASS:*) ;;
        *) fail "examples/$name.flow output differs from fixture ($verdict)" ;;
    esac
    cmp -s "$out/$name.actual" "$fixture" || fail "examples/$name.flow output is not byte-identical to fixture"
    note "  PASS examples/$name.flow ($verdict)"
    passed=$((passed + 1))
done
[ "$passed" -gt 0 ] || fail "no examples with fixtures found"

flowc_bytecode "$root/compiler/flowc.flow" "$out/flowc.flowb"
flowc_bytecode "$root/runtime/flowvm.flow" "$out/flowvm.flowb"
[ "$(bytes "$out/flowc.flowb")" = "$FLOWC_FLOWB_SIZE" ] || fail "flowc.flowb size $(bytes "$out/flowc.flowb") != $FLOWC_FLOWB_SIZE"
[ "$(bytes "$out/flowvm.flowb")" = "$FLOWVM_FLOWB_SIZE" ] || fail "flowvm.flowb size $(bytes "$out/flowvm.flowb") != $FLOWVM_FLOWB_SIZE"
note "PASS step 3: $passed/$total fixture examples byte-exact; flowc.flowb $FLOWC_FLOWB_SIZE B, flowvm.flowb $FLOWVM_FLOWB_SIZE B"

# ------------------------------------------------------ Step 4: C99 embeddable runtime
note "Step 4: zero-Rust C99 embeddable runtime"
# Build a PATH view that contains the system tools but never rustc/cargo/rustup.
norust_bin="$out/norust-bin"
mkdir -p "$norust_bin"
for d in /usr/local/sbin /usr/local/bin /usr/sbin /usr/bin /sbin /bin; do
    [ -d "$d" ] || continue
    for f in "$d"/*; do
        b=${f##*/}
        case "$b" in rustc|cargo|rustup|rustdoc|rustfmt|cargo-*|clippy-driver) continue ;; esac
        [ -e "$norust_bin/$b" ] || ln -s "$f" "$norust_bin/$b" 2>/dev/null || true
    done
done
if PATH="$norust_bin" command -v cargo >/dev/null 2>&1 || PATH="$norust_bin" command -v rustc >/dev/null 2>&1; then
    fail "rustc/cargo present on the clean PATH"
fi
PATH="$norust_bin" bash "$root/runtime/c_embed/test_c_runtime.sh" > "$out/c99.log" 2>&1 \
    || { cat "$out/c99.log" >&2; fail "C99 runtime suite failed"; }
grep -c 'ALL 10 C99 RUNTIME CHECKS PASSED' "$out/c99.log" | grep -q '^2$' || { cat "$out/c99.log" >&2; fail "C99 suite did not report 2 x 10 checks"; }
note "PASS step 4: C99 runtime 10/10 checks (shared + static linkage), no rustc/cargo on PATH"

# ------------------------------------------------------------- Step 5: WebAssembly
note "Step 5: pure-Flow WebAssembly emitter via native flowc + flowvm"
flowc_bytecode "$root/compiler/flowc_wasm.flow" "$out/flowc_wasm.flowb"
wasm_passed=0
wasm_total=4
for spec in \
    "web_counter:examples/web_counter.flow" \
    "web_pong:examples/web_pong.flow" \
    "ch08_canvas_bars:docs/course/examples/ch08_canvas_bars.flow" \
    "web_functions_text_lists:examples/web_functions_text_lists.flow"; do
    name=${spec%%:*}
    rel=${spec#*:}
    src="$root/$rel"
    {
        printf 'wasm\n1\n'
        lines "$src"
        cat "$src"
    } > "$out/$name.wasm.payload"
    {
        echo run
        bytes "$out/flowc_wasm.flowb"
        od -An -v -tx1 "$out/flowc_wasm.flowb" | awk '{ for (i = 1; i <= NF; i++) print $i }'
        lines "$out/$name.wasm.payload"
        cat "$out/$name.wasm.payload"
    } > "$out/$name.wasm.in"
    clean_env "$out/bin/flowvm" < "$out/$name.wasm.in" > "$out/$name.wasm.out" 2> "$out/$name.wasm.err" \
        || fail "flowc_wasm failed on $rel"
    has_marker "$out/$name.wasm.out" WASM_HEX_BEGIN || fail "no WASM_HEX_BEGIN for $rel (see $out/$name.wasm.out)"
    hex_to_bin WASM_HEX < "$out/$name.wasm.out" > "$out/$name.wasm"
    magic=$(od -An -tx1 -N4 "$out/$name.wasm" | tr -d ' \n')
    [ "$magic" = "0061736d" ] || fail "$rel did not produce a WebAssembly module (magic $magic)"
    note "  PASS compiler/flowc_wasm.flow -> $rel ($(bytes "$out/$name.wasm") byte .wasm module)"
    wasm_passed=$((wasm_passed + 1))
done

web_note="web runtime check skipped (node not found)"
if command -v node >/dev/null 2>&1; then
    cat > "$out/run_wasm.mjs" <<'EOF'
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const [runtimePath, wasmPath] = process.argv.slice(2);
const { FlowWebRuntime } = await import(pathToFileURL(runtimePath).href);
const byId = new Map();
function makeEl(tag) {
  return {
    tagName: tag.toUpperCase(), id: "", textContent: "", style: {}, attrs: {}, children: [],
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(c) { this.children.push(c); if (c.id) byId.set(c.id, c); },
    addEventListener() {},
    getContext(kind) {
      if (kind !== "2d") return null;
      return { fillStyle: "", strokeStyle: "", lineWidth: 1, font: "",
        clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, arc() {},
        fill() {}, stroke() {}, moveTo() {}, lineTo() {}, fillText() {} };
    },
  };
}
const root = makeEl("div");
root.id = "app";
byId.set("app", root);
const doc = { body: root, getElementById(id) { return byId.get(id) ?? null; }, createElement(tag) { return makeEl(tag); } };
const rt = new FlowWebRuntime({ document: doc, root });
const res = await rt.runWasmBytes(fs.readFileSync(wasmPath));
rt.stopLoop();
if (res.status !== 0) process.exit(2);
process.stdout.write(JSON.stringify({ commands: res.commands.length, stdout: res.stdout }));
EOF
    for name in web_counter web_pong ch08_canvas_bars web_functions_text_lists; do
        node "$out/run_wasm.mjs" "$root/web/flow-web-runtime.js" "$out/$name.wasm" > "$out/$name.web.json" \
            || fail "web runtime failed to execute $name.wasm"
        note "  PASS web/flow-web-runtime.js executed $name.wasm: $(cat "$out/$name.web.json")"
    done
    grep -q 'joined=alpha, beta, gamma, Hello, Flow!' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists joined output mismatch"
    grep -q 'built=v-1, v-2, v-3' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists list-return output mismatch"
    grep -q 'fact6=720' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists factorial output mismatch"
    grep -q 'fib8=21' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists fib output mismatch"
    grep -q 'tlen=12' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists text length output mismatch"
    grep -q '"commands":1' "$out/web_functions_text_lists.web.json" || fail "web_functions_text_lists DOM command count mismatch"
    web_note="web runtime executed $wasm_total/$wasm_total Wasm modules"
fi
note "PASS step 5: $wasm_passed/$wasm_total WebAssembly modules emitted by pure-Flow compiler; $web_note"

# ---------------------------------------- Step 6: Freestanding bare-metal & UEFI x86-64
note "Step 6: freestanding bare-metal ELF64 & UEFI PE32+ compiler (flowc_bare, zero Rust / zero C)"
compile_native "$out/flowc_native_s2" native-x64 "$root/compiler/flowc_bare.flow" "$out/bin/flowc_bare" FLOW_ELF_HEX
chmod +x "$out/bin/flowc_bare"
note "  built build/bin/flowc_bare ($(bytes "$out/bin/flowc_bare") bytes)"

compile_native "$out/bin/flowc_bare" uefi-pe64 "$root/examples/uefi_hello_bare.flow" "$out/BOOTX64.EFI" FLOW_UEFI_HEX
compile_native "$out/bin/flowc_bare" bare-elf64 "$root/examples/kernel_bare_demo.flow" "$out/KERNEL.ELF" FLOW_BARE_ELF_HEX
note "  emitted build/BOOTX64.EFI ($(bytes "$out/BOOTX64.EFI") B) and build/KERNEL.ELF ($(bytes "$out/KERNEL.ELF") B)"

# Validate PE32+ UEFI header (MZ, Subsystem=10 EFI_APPLICATION, zero DLL imports, .reloc)
mz=$(od -An -tx1 -N2 "$out/BOOTX64.EFI" | tr -d ' \n')
[ "$mz" = "4d5a" ] || fail "BOOTX64.EFI missing MZ magic ($mz)"
if command -v objdump >/dev/null 2>&1; then
    objdump -p "$out/BOOTX64.EFI" > "$out/uefi.pe.txt" || fail "objdump -p failed on BOOTX64.EFI"
    grep -q 'Subsystem.*0000000a' "$out/uefi.pe.txt" || fail "BOOTX64.EFI is not Subsystem 10 (EFI application)"
    grep -q 'Entry 1 0000000000000000 00000000 Import Directory' "$out/uefi.pe.txt" || fail "BOOTX64.EFI has unexpected DLL imports"
    grep -q 'Base Relocation Directory' "$out/uefi.pe.txt" || fail "BOOTX64.EFI missing .reloc directory"
    uefi_sc=$(objdump -d "$out/BOOTX64.EFI" | grep -cw syscall || true)
    [ "$uefi_sc" = "0" ] || fail "BOOTX64.EFI contains $uefi_sc OS syscall instructions"
    kern_sc=$(objdump -D -b binary -m i386:x86-64 --start-address=0x1000 --stop-address=0x2000 "$out/KERNEL.ELF" | grep -cw syscall || true)
    [ "$kern_sc" = "0" ] || fail "KERNEL.ELF contains $kern_sc OS syscall instructions"
fi
if command -v readelf >/dev/null 2>&1; then
    readelf -hl "$out/KERNEL.ELF" > "$out/kern.elf.txt" || fail "readelf failed on KERNEL.ELF"
    grep -q 'Class:.*ELF64' "$out/kern.elf.txt" || fail "KERNEL.ELF is not ELF64"
    grep -q 'Type:.*EXEC' "$out/kern.elf.txt" || fail "KERNEL.ELF is not ET_EXEC"
    grep -q 'Entry point address:.*0x201000' "$out/kern.elf.txt" || fail "KERNEL.ELF entry is not 0x201000"
    ! grep -q 'INTERP\|DYNAMIC' "$out/kern.elf.txt" || fail "KERNEL.ELF must be static freestanding (no INTERP/DYNAMIC)"
fi

qemu_note="QEMU/OVMF boot check skipped (qemu/OVMF not installed)"
if command -v qemu-system-x86_64 >/dev/null 2>&1 && [ -f /usr/share/OVMF/OVMF_CODE_4M.fd ] && [ -f /usr/share/OVMF/OVMF_VARS_4M.fd ]; then
    mkdir -p "$out/esp/EFI/BOOT"
    cp "$out/BOOTX64.EFI" "$out/esp/EFI/BOOT/BOOTX64.EFI"
    cp /usr/share/OVMF/OVMF_VARS_4M.fd "$out/OVMF_VARS.fd"
    timeout 12 qemu-system-x86_64 \
        -machine q35 -cpu max -m 256M -display none -no-reboot \
        -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
        -drive if=pflash,format=raw,file="$out/OVMF_VARS.fd" \
        -drive format=raw,file="fat:rw:$out/esp" \
        -serial "file:$out/uefi_serial.log" >/dev/null 2>&1 || true
    grep -q 'SYST_SIG_OK' "$out/uefi_serial.log" || fail "QEMU/OVMF boot missing SYST_SIG_OK"
    grep -q 'BSS_RW_OK' "$out/uefi_serial.log" || fail "QEMU/OVMF boot missing BSS_RW_OK"
    grep -q 'UEFI_CONOUT_CALL_OK' "$out/uefi_serial.log" || fail "QEMU/OVMF boot missing UEFI_CONOUT_CALL_OK"
    grep -q 'RDRAND64=0x' "$out/uefi_serial.log" || fail "QEMU/OVMF boot missing RDRAND64 entropy output"
    grep -q 'PURE_FLOW_EFI_BOOT_OK' "$out/uefi_serial.log" || fail "QEMU/OVMF boot missing PURE_FLOW_EFI_BOOT_OK"
    qemu_note="QEMU/OVMF live-booted pure-Flow BOOTX64.EFI (SYST_SIG + BSS + ConOut + RDRAND64 OK)"
fi
note "PASS step 6: freestanding flowc_bare verified (UEFI PE32+ subsys=10, 0 imports, ELF64 @ 0x201000, 0 syscalls); $qemu_note"

rm -f "$out/.in" "$out/.hex" "$out/.err"
echo "build-and-test.sh: OK: all 6 steps passed with zero Rust and zero Cargo"

