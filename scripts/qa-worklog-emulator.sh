#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  Timely Mobile - Complete Worklog QA (Static + Unit + E2E) "
echo "============================================================"

echo ""
echo ">>> Stage 1: Static analysis & automated unit/integration tests"
./scripts/test-worklog.sh

echo ""
echo ">>> Stage 2: Live Android Emulator E2E QA"
python3 ./scripts/qa-worklog-emulator.py
