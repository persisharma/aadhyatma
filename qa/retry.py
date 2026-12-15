# QA-only reroute of the tests to verified current UI. Keep original assertions on the target.
from pathlib import Path
from textwrap import dedent
p=Path('.maestro')
def get(name):return (p/(name+'.yaml')).read_text()
def save(name,s):(p/(name+'.yaml')).write_text(s)
save('_open-reading-library',"""appId: com.prashantsharma.vedansh
---
- extendedWaitUntil:
    visible: { id: home-today-all }
    timeout: 30000
- tapOn: { id: home-today-all, retryTapIfNoChange: true }
- extendedWaitUntil:
    visible: { id: reading-library-search }
    timeout: 30000
- assertVisible: { id: library-granth-bhagavad-gita }
- takeScreenshot: library-current
""")
# Always wait for an actual control after the system permission sheets.
helper=get('_finish-first-run-setup')
helper=helper.replace('      - tapOn: { text: "Setup language continue", retryTapIfNoChange: true }','''      - waitForAnimationToEnd
      - tapOn: { text: "Setup language continue", retryTapIfNoChange: true }
      - waitForAnimationToEnd
      - runFlow:
          when: { visible: "Setup language continue" }
          commands:
            - tapOn: "Setup language continue"''')
save('_finish-first-run-setup',helper)
prefix="""appId: com.prashantsharma.vedansh
---
- runFlow: _launch.yaml
- takeScreenshot: native-home
"""
gita=prefix+"""- runFlow: _open-reading-library.yaml
- tapOn: { id: library-granth-bhagavad-gita }
- extendedWaitUntil:
    visible: { id: gita-chapter-1 }
    timeout: 30000
- takeScreenshot: chapters-hindi
- tapOn: { id: lang-toggle-en }
- assertVisible: { id: gita-chapter-2 }
- tapOn: { id: gita-chapter-1 }
- extendedWaitUntil:
    visible: { id: gita-jump-trigger }
    timeout: 30000
- takeScreenshot: verse-one
"""
jump=get('gita-verse-jump')
save('current-jump',gita+jump[jump.index('# Same-chapter'):])
resume=get('resume-reading-smoke')
resume=resume[resume.index('- swipe:'):]
resume='\n'.join('    visible: { id: library-granth-bhagavad-gita }' if 'visible: "Bhagavad' in s else '- tapOn: { id: library-granth-bhagavad-gita }' if 'tapOn: "Bhagavad' in s else s for s in resume.splitlines())+'\n'
save('current-resume',gita+resume)
val=get('granth-smoke')
save('current-valmiki',prefix+'''- tapOn: { id: home-featured-valmiki-ramayan, retryTapIfNoChange: true }
- waitForAnimationToEnd
'''+val[val.index('# Dismiss Resume sheet'):].replace('# Reader language toggle test','- takeScreenshot: valmiki-uttara-reader\n# Reader language toggle test'))
save('current-granth',get('granth-smoke'))
save('current-manas',get('ramcharitmanas-smoke').replace('- tapOn: "Back to chapters"','- takeScreenshot: manas-verse\n- tapOn: "Back to chapters"',1))

for name in ['current-valmiki', 'current-granth']:
    save(name, get(name).replace('# Reader language toggle test', '- takeScreenshot: verified-uttara-english\n# Reader language toggle test').replace('# Clean up for the next flow.', '- takeScreenshot: verified-uttara-hindi\n# Clean up for the next flow.'))

jump=get('current-jump')
save('current-jump',jump[:jump.rindex('- assertVisible: "Chapter 1')]+'''- extendedWaitUntil:
    visible: { id: gita-chapter-1 }
    timeout: 15000
- takeScreenshot: returned-chapters
''')
