#!/bin/bash
# ============================================================
# Deploy ALL Edge Functions to Supabase
# ============================================================
# Prerequisites:
#   1. Install Supabase CLI:  npm install -g supabase
#   2. Login:                  supabase login
#   3. Link project:            supabase link --project-ref <YOUR_PROJECT_REF>
#
# Then run this script:
#   chmod +x supabase/deploy_all.sh
#   ./supabase/deploy_all.sh
# ============================================================

set -e

# Every function folder in supabase/functions (skips _shared and files), so a new function is never left out.
cd "$(dirname "$0")/.."
FUNCTIONS=()
for dir in supabase/functions/*/; do
  name="$(basename "$dir")"
  [[ "$name" == _* ]] && continue
  FUNCTIONS+=("$name")
done

echo "=========================================="
echo "  Deploying ${#FUNCTIONS[@]} Edge Functions to Supabase"
echo "=========================================="

SUCCESS=0
FAILED=0

for func in "${FUNCTIONS[@]}"; do
  echo -n "  Deploying $func... "
  if supabase functions deploy "$func" --no-verify-jwt 2>&1 | grep -q "Deployed Function"; then
    echo "✅"
    SUCCESS=$((SUCCESS + 1))
  else
    echo "❌ (check output above)"
    FAILED=$((FAILED + 1))
  fi
done

echo ""
echo "=========================================="
echo "  Done: $SUCCESS succeeded, $FAILED failed"
echo "=========================================="