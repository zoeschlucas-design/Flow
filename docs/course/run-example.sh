#!/bin/sh
# run-example.sh FILE.flow [INPUT_FILE]
#
# Compiles and runs one Flow program with the native, zero-Rust toolchain
# (build/bin/flowc + build/bin/flowvm). Build the toolchain first:
#   sh scripts/build-and-test.sh
#
# The native tools talk over stdin/stdout, so this script prepares their
# input for you and prints only your program's output.
# The collections profile is enabled (line 2 = 1), which also allows lists
# and "length of" / "byte N of" on text.

set -eu

if [ $# -lt 1 ]; then
    echo "usage: sh docs/course/run-example.sh FILE.flow [INPUT_FILE]" >&2
    exit 64
fi

root=$(CDPATH='' cd "$(dirname "$0")/../.." && pwd)
src=$1
input=${2:-/dev/null}
coll=${FLOW_COLLECTIONS:-1}

if [ ! -x "$root/build/bin/flowc" ] || [ ! -x "$root/build/bin/flowvm" ] || [ ! -x "$root/build/hex2bin" ]; then
    echo "run-example.sh: the native toolchain is not built yet." >&2
    echo "Build it first: sh scripts/build-and-test.sh" >&2
    exit 69
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/flow-course.XXXXXX")
trap 'rm -rf "$work"' EXIT

# flowc protocol: auto-link Use "<pkg>" modules via compile-modules, else compile.
pkgs=$(awk '/^[[:space:]]*Use[[:space:]]+"[^"]+"[[:space:]]+as[[:space:]]+/ { sub(/^[^"]*"/, ""); sub(/".*/, ""); print }' "$src" | sort -u)
if [ -n "$pkgs" ]; then
    pcnt=$(printf '%s\n' "$pkgs" | wc -l | tr -d ' ')
    {
        printf 'compile-modules\n%s\n' "$coll"
        wc -l < "$src" | tr -d ' '
        cat "$src"
        printf '%s\n' "$pcnt"
        for pkg in $pkgs; do
            msrc=""
            if [ -f "$root/stdlib/$pkg/src/lib.flow" ]; then
                msrc="$root/stdlib/$pkg/src/lib.flow"
            elif [ -f "$root/flow-vendor/$pkg/main.flow" ]; then
                msrc="$root/flow-vendor/$pkg/main.flow"
            else
                echo "run-example.sh: module package '$pkg' not found for $src" >&2
                exit 1
            fi
            printf '%s\n' "$pkg"
            wc -l < "$msrc" | tr -d ' '
            cat "$msrc"
        done
    } > "$work/compile.in"
else
    {
        printf 'compile\n%s\n' "$coll"
        wc -l < "$src" | tr -d ' '
        cat "$src"
    } > "$work/compile.in"
fi
"$root/build/bin/flowc" < "$work/compile.in" > "$work/compile.out" 2> "$work/compile.err" || true
if ! grep -q '^FLOWB_HEX_BEGIN$' "$work/compile.out"; then
    echo "Compile failed for $src:" >&2
    grep -v '^$' "$work/compile.out" >&2 || true
    cat "$work/compile.err" >&2
    exit 1
fi
"$root/build/hex2bin" FLOWB_HEX_BEGIN FLOWB_HEX_END < "$work/compile.out" > "$work/program.flowb"

# flowvm protocol: "run", byte count, one hex byte per line, input line count, input lines.
{
    echo run
    wc -c < "$work/program.flowb" | tr -d ' '
    od -An -v -tx1 "$work/program.flowb" | awk '{ for (i = 1; i <= NF; i++) print $i }'
    wc -l < "$input"
    cat "$input"
} > "$work/vm.in"
"$root/build/bin/flowvm" < "$work/vm.in" > "$work/vm.out" 2> "$work/vm.err" || true
if ! grep -q '^FLOWVM_OUT_BEGIN$' "$work/vm.out"; then
    echo "Run failed for $src:" >&2
    grep -v '^$' "$work/vm.out" >&2 || true
    cat "$work/vm.err" >&2
    exit 2
fi
awk '$0 == "FLOWVM_OUT_BEGIN" { on = 1; next } $0 == "FLOWVM_OUT_END" { on = 0; next } on { print }' "$work/vm.out"
if grep -q 'FLOWVM_ERR' "$work/vm.out" "$work/vm.err"; then
    grep -h 'FLOWVM_ERR' "$work/vm.out" "$work/vm.err" | head -1 >&2
    exit 3
fi
