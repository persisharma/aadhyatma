from pathlib import Path
import sys
plat=sys.argv[1]
paths={p.stem:p for p in Path('.maestro').glob('[a-z]*.yaml') if p.stem!='config'}
assert len(paths)==159
# Each of these two flows needs a separate development runtime (live Metro or injected preview clock).
skip={'darshan-story-error','panchang-night-horizon-capture'}
if plat=='android': skip|={'native-ios-input-check','brand-driver-check','home-widgets-visual-capture'}
groups=[
['brand-launch','ramcharitmanas-smoke','search-smoke'],
['granth-smoke','gita-verse-jump','resume-reading-smoke'],
['kundali-smoke','kundali-report-smoke','language-smoke'],
['gita-smoke','gita-saar-visual-smoke','reading-visuals-smoke'],
['home-widgets-smoke','home-widgets-visual-capture','brand-driver-check','native-ios-input-check'],
['kids-stories-durga-full-sequence'],
]+[[] for _ in range(14)]
used=set(sum(groups,[]))
assert used<=paths.keys(), used-paths.keys()
for n in sorted(paths.keys()-skip-used, key=lambda n:(-paths[n].stat().st_size,n)):
    dest=min(groups[6:],key=lambda g:sum(8000+paths[k].stat().st_size for k in g))
    dest.append(n)
groups=[[n for n in g if n not in skip] for g in groups]
assert set(sum(groups,[]))==paths.keys()-skip and len(sum(groups,[]))==len(paths)-len(skip)
if len(sys.argv)>2:print(*groups[int(sys.argv[2])],sep='\n')
else:
    for i,g in enumerate(groups): print(i,len(g),g[:3])
