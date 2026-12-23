# Flow: rebuild and verify the whole toolchain with zero Rust and zero Cargo.
# Requires: POSIX sh, awk, core utilities, a C99 compiler (cc); Node.js optional.

.PHONY: all test build clean

all: test

test:
	sh scripts/build-and-test.sh

build: test

clean:
	rm -rf build
