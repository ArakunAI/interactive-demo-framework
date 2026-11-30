#!/usr/bin/env bash
# What CI runs: reads demo.config.json and every config in examples/ the way the Worker
# does, then runs the tests. Nothing to install. Needs Node 22 or newer.
set -euo pipefail
cd "$(dirname "$0")/.."

node scripts/check.mjs demo.config.json examples/*.config.json
node --test "tests/*.test.js"
