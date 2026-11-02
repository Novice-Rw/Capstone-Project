import re, collections, pandas as pd
from pathlib import Path
ANN_DIR = Path('/Users/kigali/Desktop/Capstone-Project/cpr_coach_data/ann')
src = open('/Users/kigali/Desktop/Capstone-Project/novice 4/ml_pipeline/build/cells/03_stage2.py').read()
exec(compile(src, 'stage2', 'exec'), globals())
