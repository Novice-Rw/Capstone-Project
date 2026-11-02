import numpy as np, collections, re
from pathlib import Path
# --- minimal stand-ins for names defined in earlier notebook cells ---
FPS, SEQ_LEN, STRIDE, N_JOINTS, MIN_SHOULDER_PX = 25, 60, 30, 17, 5.0
src = open(Path(__file__).resolve().parent.parent/'build'/'cells'/'05_stage4.py').read()
src = src.split("\nprint('Extracting")[0]   # cut before the extraction loop
exec(compile(src, 'stage4', 'exec'), globals())

def synth(cpm, seconds=12, amp=0.25, sw=300.0, h=1080, w=1920, noise=0.0):
    """Synthesise a CPR skeleton compressing at `cpm` compressions per minute."""
    T = int(seconds*FPS); t = np.arange(T)/FPS
    kp = np.zeros((T, 68, 2), np.float32)
    sy, cx = 400.0, w/2
    kp[:,5]=[cx-sw/2, sy]; kp[:,6]=[cx+sw/2, sy]          # shoulders
    kp[:,11]=[cx-sw/2, sy+400]; kp[:,12]=[cx+sw/2, sy+400] # hips
    d = (0.9 + amp*np.sin(2*np.pi*(cpm/60.0)*t)) * sw      # wrist depth below shoulders
    if noise: d = d + np.random.default_rng(0).normal(0, noise*sw, T)
    kp[:,9,0]=cx-sw/30; kp[:,10,0]=cx+sw/30
    kp[:,9,1]=sy+d;  kp[:,10,1]=sy+d
    kp[:,7,0]=cx-sw/5; kp[:,8,0]=cx+sw/5                       # elbows midway
    kp[:,7,1]=sy+d/2; kp[:,8,1]=sy+d/2
    return kp[None,...], np.ones((1,T,68),np.float32), (h,w)

print("="*74)
print("UNIT TEST — does compr_rate_hz recover a KNOWN compression rate?")
print("="*74)
print(f"{'true cpm':>9} {'true Hz':>9} {'measured Hz':>12} {'measured cpm':>13} {'err':>7}")
ok=True
for cpm in [60, 80, 100, 110, 120, 140]:
    kp, sc, sh = synth(cpm)
    f,_ = extract_features_full(kp, sc, sh)
    tail = f[SEQ_LEN:, 9]                 # after the trailing window fills
    meas = float(np.median(tail)); meas_cpm = meas*60
    err = abs(meas_cpm-cpm)/cpm*100
    if err > 3: ok=False
    print(f"{cpm:>9} {cpm/60:>9.3f} {meas:>12.3f} {meas_cpm:>13.1f} {err:>6.1f}%")
print("\nPASS" if ok else "\nFAIL", "— rate feature tracks ground truth within 3%")

print("\n"+"="*74)
print("Guideline band check (AHA: 100-120 cpm)")
print("="*74)
for cpm,label in [(70,'too slow'),(110,'correct'),(150,'too fast')]:
    kp,sc,sh = synth(cpm); f,_ = extract_features_full(kp,sc,sh)
    m = float(np.median(f[SEQ_LEN:,9]))*60
    verdict = 'Too_Slow' if m<100 else ('Too_Fast' if m>120 else 'Correct')
    print(f"  {cpm:>3} cpm ({label:9s}) -> measured {m:6.1f} cpm -> {verdict}")

print("\n"+"="*74)
print("Scale / framing invariance (v2's wrist ratio FAILED both)")
print("="*74)
base,_ = extract_features_full(*synth(110, sw=300)[:2], synth(110, sw=300)[2])
for name, kw in [("2x closer camera (sw 300->600)", dict(sw=600)),
                 ("subject 200px lower in frame", dict())]:
    kp, sc, sh = synth(110, **kw)
    if 'lower' in name: kp[...,1] += 200
    f,_ = extract_features_full(kp, sc, sh)
    for idx in [4, 9, 11]:
        b = float(np.median(base[SEQ_LEN:,idx])); m = float(np.median(f[SEQ_LEN:,idx]))
        drift = abs(m-b)/(abs(b)+1e-9)*100
        flag = "OK" if drift < 2 else "DRIFT"
        print(f"  {name:34s} {FEATURE_NAMES[idx]:16s} {b:8.3f} -> {m:8.3f}  {drift:6.2f}%  {flag}")

print("\n"+"="*74)
print("Causality — does feature[t] depend on any frame > t?")
print("="*74)
kp,sc,sh = synth(110, seconds=20)
full,_ = extract_features_full(kp,sc,sh)
cut = 200
trunc,_ = extract_features_full(kp[:,:cut], sc[:,:cut], sh)
same = np.allclose(full[:cut], trunc, atol=1e-5)
print(f"  features over frames 0..{cut} identical when later frames are removed: {same}")
print("  " + ("PASS — strictly causal" if same else "FAIL — leaks future frames"))
