# ─────────────────────────────────────────────────────────────────────────────
# STAGE 0 — Data acquisition  (run this BEFORE Stage 1)
#
# The notebook currently assumes /content/drive/MyDrive/cpr_coach_data already
# exists, with no documented step that puts it there. This cell is that step.
#
# Pulls ONLY Keypoints.tar.gz (2.6 GB) + ann.tar.gz (36 KB) from the 484 GB
# repo -- the raw video tarballs are never needed, since the pipeline trains
# on AlphaPose skeletons, not pixels.
# ─────────────────────────────────────────────────────────────────────────────
!pip -q install "huggingface_hub>=0.34"

from pathlib import Path
from huggingface_hub import snapshot_download
import tarfile, os

DATA_ROOT = Path('/content/drive/MyDrive/cpr_coach_data')
DATA_ROOT.mkdir(parents=True, exist_ok=True)

# Stage to local disk first. Untarring 2.6 GB directly onto a mounted Drive is
# slow and prone to timeouts; extract locally, then copy the .pkl files over.
STAGE = Path('/content/cpr_stage'); STAGE.mkdir(exist_ok=True)

snapshot_download(
    repo_id='ShunliWang/CPR-Coach',
    repo_type='dataset',
    allow_patterns=['Keypoints.tar.gz', 'ann.tar.gz'],
    local_dir=str(STAGE),
    max_workers=8,
)

for name in ['ann.tar.gz', 'Keypoints.tar.gz']:
    print(f'extracting {name} ...')
    with tarfile.open(STAGE / name) as t:
        t.extractall(STAGE)

!cp -r {STAGE}/ann {DATA_ROOT}/
!cp -r {STAGE}/Keypoints {DATA_ROOT}/

# ── Verify before Stage 1 trusts any of it ──────────────────────────────────
expected_ann = {'ActionList.txt', 'trainlist.txt', 'testlist.txt',
                'all_errors_testlist.txt', 'double_errors_testlist.txt',
                'triquad_errors_testlist.txt'}
expected_kps = {'train_keypoints.pkl', 'test_keypoints.pkl',
                'all_errors_keypoints.pkl', 'double_errors_keypoints.pkl'}

got_ann = {p.name for p in (DATA_ROOT / 'ann').iterdir()}
got_kps = {p.name for p in (DATA_ROOT / 'Keypoints').iterdir()}

missing = (expected_ann - got_ann) | (expected_kps - got_kps)
assert not missing, f'MISSING after extraction: {missing}'

print('\nann/')
for p in sorted((DATA_ROOT / 'ann').iterdir()):
    print(f'  {p.name:32s} {p.stat().st_size:>10,} B')
print('Keypoints/')
for p in sorted((DATA_ROOT / 'Keypoints').iterdir()):
    print(f'  {p.name:32s} {p.stat().st_size:>10,} B')

# NOTE: all_errors_keypoints.pkl and double_errors_keypoints.pkl are the two
# files Stage 3 currently never opens -- that is where the 3,312 dropped
# composite-error annotations find their skeletons.
print('\n✓ Stage 0 complete — Stage 1 can now mount and proceed')
