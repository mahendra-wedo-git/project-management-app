#!/usr/bin/env bash
set -euo pipefail

echo "========================================"
echo "  Timely Mobile - Worklog QA Test Suite "
echo "========================================"

echo ""
echo "[1/4] TypeScript type check..."
npx tsc --noEmit
echo "PASS: TypeScript check"

echo ""
echo "[2/4] ESLint check on Worklog module..."
npx eslint \
  src/utils/worklogHelper.ts \
  src/store/slices/worklogSlice.ts \
  src/components/worklog/ \
  src/screens/worklog/ \
  __tests__/worklogHelper.test.ts \
  __tests__/worklogSlice.test.ts \
  __tests__/worklogQA.test.tsx
echo "PASS: ESLint check"

echo ""
echo "[3/4] Running Worklog unit & integration QA tests..."
npx jest --watchAll=false --no-watchman --verbose \
  __tests__/worklogHelper.test.ts \
  __tests__/worklogSlice.test.ts \
  __tests__/worklogQA.test.tsx
echo "PASS: Worklog QA tests"

echo ""
echo "[4/4] Running full regression test suite..."
npx jest --watchAll=false --no-watchman
echo "PASS: Full regression suite"

echo ""
echo "========================================"
echo "  ALL WORKLOG QA CHECKS PASSED!         "
echo "========================================"
