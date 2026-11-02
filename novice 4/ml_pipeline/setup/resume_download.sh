#!/usr/bin/env bash
# Resume the CPR-Coach Keypoints download.
#
# Safe to run repeatedly: hf keeps a .incomplete file and continues from
# wherever it stopped, so nothing already fetched is re-downloaded.
#
#   ./resume_download.sh          # run in foreground, shows progress
#   ./resume_download.sh &        # background
set -euo pipefail

DATA_ROOT="${CPR_DATA_ROOT:-/Users/kigali/Desktop/Capstone-Project/cpr_coach_data}"

# The Xet transfer path stalled at ~0 B/s on this network; the classic HTTP
# range path works. Remove this if Xet starts behaving.
export HF_HUB_DISABLE_XET=1

echo "target : $DATA_ROOT"
echo "already: $(find "$DATA_ROOT/.cache/huggingface/download" -name '*.incomplete' \
             -exec stat -f%z {} \; 2>/dev/null | sort -rn | head -1 |
             awk '{printf "%.0f MB", $1/1048576}') of ~2662 MB"
echo

hf download ShunliWang/CPR-Coach Keypoints.tar.gz \
    --type dataset --local-dir "$DATA_ROOT"

echo
echo "extracting..."
tar -xzf "$DATA_ROOT/Keypoints.tar.gz" -C "$DATA_ROOT"

echo
echo "Keypoints/:"
ls -lh "$DATA_ROOT/Keypoints"

echo
echo "Expected: train_keypoints.pkl, test_keypoints.pkl,"
echo "          all_errors_keypoints.pkl, double_errors_keypoints.pkl"
echo
echo "Next: run stages 2-6 against the real data to confirm the match rate:"
echo "  see ml_pipeline/README.md"
