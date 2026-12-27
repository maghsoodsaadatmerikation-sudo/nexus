from pathlib import Path as P
root=P(__file__).resolve().parents[2]
s=(root/'web/studio-composer-ui.js').read_text()
def section(a,b):return s[s.index(a):s.index(b,s.index(a))]
core=(root/'web/studio-core.js').read_text()
parts=[core.split('function normalized(')[1].split('\n')[0],core[core.index('const CONTINUATION_COMMANDS'):core.index('function earlierUserIntent')]]
js='function normalized('+parts[0]+'\n'+parts[1]+'\nwindow.NexusStudio={normalized,explicitContinuation};\n'+(root/'web/studio-support.js').read_text()+"""
window.NexusStudioUI={isSafetyPrompt:q=>!!NexusSupport.plan(q)?.safety};
"""+section('function localHighlights(','const highlights=document')+section('function exactCalc(','function documentAnswer(')+section('function englishDesk(','function exactOffer(')+section('function solveLocal(','function dispatchExact(')
P('MERIKATION_English_Offline_v12.html').write_text(P(__file__).with_name('desk.html').read_text().replace('/*CORE*/',js))
