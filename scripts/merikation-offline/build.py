"""Bundle the same local-only answer functions as Studio, without its UI or gateway."""

from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[1] / 'web'


def section(source, start, end):
    if source.count(start) != 1 or source.count(end) != 1:
        raise ValueError(f'Expected unique offline module boundaries: {start!r}, {end!r}')
    first = source.index(start)
    return source[first:source.index(end, first)]


def build():
    core = (WEB / 'studio-core.js').read_text(encoding='utf-8')
    composer = (WEB / 'studio-composer-ui.js').read_text(encoding='utf-8')
    blocks = [
        section(core, 'function normalized(', 'function foldDigits('),
        section(core, 'const CONTINUATION_COMMANDS', 'function earlierUserIntent('),
        'window.NexusStudio={normalized,explicitContinuation};',
        (WEB / 'studio-support.js').read_text(encoding='utf-8'),
        'window.NexusStudioUI={isSafetyPrompt:q=>!!NexusSupport.plan(q)?.safety};',
        section(composer, 'function localHighlights(', 'const highlights=document'),
        section(composer, 'function exactCalc(', 'function documentAnswer('),
        section(composer, 'function rewriteLocalProse(', 'function exactOffer('),
        section(composer, 'function naturalMath(', 'function dispatchExact('),
    ]
    script = '\n'.join(blocks)
    # Detect missing dependencies at build time instead of swallowing a
    # ReferenceError behind the generic help response on every message.
    for name in ('grammarLocalProse', 'englishDesk', 'noteAnswer', 'solveLocal',
                 'statQuestion', 'rateQuestion', 'listStats', 'ratePair', 'exactFollow'):
        if script.count(f'function {name}(') != 1:
            raise ValueError(f'Missing or duplicated offline function: {name}')
    template = (HERE / 'desk.html').read_text(encoding='utf-8')
    if template.count('/*CORE*/') != 1:
        raise ValueError('Expected one offline script slot')
    return template.replace('/*CORE*/', script)


if __name__ == '__main__':
    Path('MERIKATION_English_Offline_v16.html').write_text(build(), encoding='utf-8')
