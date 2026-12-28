# From hodgemann/mondo-music-video (Apache-2.0, see ../licenses). Modified: only the self-contained SRT/ASS helpers are kept.
"""Lyric captions: the timed lyric lines as a subtitle file, optionally burned into the finished video.

Burned variants are assembled directly from original clips in the final FFmpeg pass.
Sidecars re-encode nothing; a separately assembled uncaptioned video is kept.
"""
from __future__ import annotations

import functools
import re
import subprocess

MODES = ('off', 'sidecar', 'burned')
MIN_SECONDS = 0.4               # shorter cues are unreadable
SRT_NAME, UNCAPTIONED_NAME = 'lyrics.srt', 'music-video-uncaptioned.mp4'
NO_LINES = 'Lyric captions are on, but there are no timed lyric lines yet, so this video would have none. Detect or paste the lyrics in the score editor and re-plan.'
SKIPPED_TIMINGS = ('interpolated', 'uncertain')   # guessed or unconfirmed windows would caption the wrong moment


def clean(settings):
    """Validated settings (or None when off)."""
    if not settings or settings.get('mode', 'off') == 'off':
        return None
    mode = settings.get('mode')
    if mode not in MODES:
        raise ValueError('Lyric captions are off, sidecar or burned')
    return {'mode': mode, **look(settings)}


def cues(lines, offset_s, song_s, total_s):
    """[(start, end, text)] on the video clock: lines shifted by the opening length, clamped to the song's own stretch of the video
    (so none lands on an ident) and to the video itself, never overlapping.

    Lines whose timing was only guessed are left out. A line shorter than MIN_SECONDS is held up to the next line or the video end."""
    ordered = sorted((l for l in lines if l.get('timing') not in SKIPPED_TIMINGS), key=lambda l: (l['start'], l['end']))
    shifted = [(l['start'] + offset_s, l['end'] + offset_s, l['text']) for l in ordered]
    song_end = min(offset_s + song_s, total_s)
    result = []
    for i, (start, end, text) in enumerate(shifted):
        limit = min(shifted[i + 1][0] if i + 1 < len(shifted) else song_end, song_end)
        end = min(max(end, start + MIN_SECONDS), limit)
        if start < song_end and end - start > 0.05:
            result.append((round(start, 3), round(end, 3), text))
    return result


def _stamp(seconds, comma=True):
    ms = round(seconds * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f'{h:02d}:{m:02d}:{s:02d},{ms:03d}' if comma else f'{h}:{m:02d}:{s:02d}.{ms // 10:02d}'      # SRT, or ASS centiseconds


def to_srt(items):
    return ''.join(f'{i}\n{_stamp(a)} --> {_stamp(b)}\n{t}\n\n' for i, (a, b, t) in enumerate(items, 1))


def _ass_text(text):
    """Plain text for an ASS event: braces would start override tags and a backslash would escape, so neither is passed through."""
    return text.replace('\\', '/').replace('{', '(').replace('}', ')')


# Colours are ASS &HAABBGGRR (AA 00 = opaque). `tag` is an override block put in front of every line.
STYLES = {
    'classic': {'colour': '&H00FFFFFF', 'outline': '&H00000000', 'back': '&H80000000', 'bold': 1, 'box': 0, 'weight': 1.0, 'tag': ''},
    'bold': {'colour': '&H0000F0FF', 'outline': '&H00000000', 'back': '&H00000000', 'bold': 1, 'box': 0, 'weight': 1.8, 'upper': True,
             'tag': '\\fscx105'},
    'neon': {'colour': '&H00FFFFFF', 'outline': '&H00FF40FF', 'back': '&H00FF40FF', 'bold': 1, 'box': 0, 'weight': 1.4,
             'tag': '\\blur3\\shad0'},
    'box': {'colour': '&H00FFFFFF', 'outline': '&H99000000', 'back': '&H99000000', 'bold': 0, 'box': 3, 'weight': 0.6, 'tag': ''},
}
POSITIONS = {'bottom': 2, 'middle': 5, 'top': 8}            # ASS numpad alignment: centred, low / middle / high
SIZES = {'small': 0.04, 'medium': 0.055, 'large': 0.075}    # of the frame height
FADE_MS = 180


HEX_COLOUR = re.compile(r'#[0-9a-fA-F]{6}')
FONT_NAME = re.compile(r'[A-Za-z0-9][A-Za-z0-9 ._+-]{0,39}')       # no commas or tags: the name goes into an ASS style line
DEFAULT_FONT = 'Sans'


@functools.lru_cache(maxsize=1)
def installed_fonts():
    """Sorted font families FFmpeg's text renderer can use (empty when fontconfig is not available)."""
    try:
        done = subprocess.run(['fc-list', ':', 'family'], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.SubprocessError):
        return ()
    names = {name.strip() for line in done.stdout.splitlines() for name in line.split(',') if name.strip()}
    return tuple(sorted(names, key=str.lower))


def look(settings):
    """Validated style, position, size and optional colours and font from the settings, with defaults.

    The result carries `color`, `outline_color` (#rrggbb) and `font` only when they were set, so a plain look stays small."""
    given = settings or {}
    chosen = {'style': given.get('style') or 'classic', 'position': given.get('position') or 'bottom', 'size': given.get('size') or 'medium'}
    for key, table in (('style', STYLES), ('position', POSITIONS), ('size', SIZES)):
        if chosen[key] not in table:
            raise ValueError(f'Caption {key} must be one of ' + ', '.join(table))
    for key in ('color', 'outline_color'):
        if given.get(key):
            if not (isinstance(given[key], str) and HEX_COLOUR.fullmatch(given[key])):
                raise ValueError(f'Caption {key.replace("_", " ")} must look like #ff8800')
            chosen[key] = given[key].lower()
    if given.get('font'):
        font = ' '.join(str(given['font']).split())
        if not FONT_NAME.fullmatch(font):
            raise ValueError('Caption font must be a font family name: letters, numbers, spaces and . _ + -')
        families = {name.lower(): name for name in installed_fonts()}
        if families and font.lower() not in families:
            raise ValueError(f'The font "{font}" is not installed here, so FFmpeg would silently use another one; see the list of installed fonts')
        chosen['font'] = families.get(font.lower(), font)
    return chosen


def _ass_colour(hex_colour, alpha='00'):
    """#rrggbb as the ASS colour &HAABBGGRR."""
    return f'&H{alpha}{hex_colour[5:7]}{hex_colour[3:5]}{hex_colour[1:3]}'.upper()


def _coloured(style, chosen):
    """The style with the user's text and outline colours applied (a box keeps its own opacity)."""
    custom = {}
    if 'color' in chosen:
        custom['colour'] = _ass_colour(chosen['color'])
    if 'outline_color' in chosen:
        custom['outline'] = _ass_colour(chosen['outline_color'], style['outline'][2:4])
        if style['back'][2:4] != '80':                  # the box and the glow follow the outline colour; the classic soft shadow stays
            custom['back'] = _ass_colour(chosen['outline_color'], style['back'][2:4])
    return {**style, **custom}


def to_ass(items, width, height, chosen=None):
    """An ASS script sized to the video: the chosen style, centred at the chosen height, fading in and out softly."""
    chosen = look(chosen)
    style = _coloured(STYLES[chosen['style']], chosen)
    size, margin = max(round(height * SIZES[chosen['size']]), 14), max(round(height * 0.07), 10)
    outline = max(round(size / 14 * style['weight']), 2)
    header = ('[Script Info]\nScriptType: v4.00+\nWrapStyle: 0\nScaledBorderAndShadow: yes\n'
              f'PlayResX: {width}\nPlayResY: {height}\n\n[V4+ Styles]\n'
              'Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV\n'
              f"Style: Lyric,{chosen.get('font', DEFAULT_FONT)},{size},{style['colour']},{style['outline']},{style['back']},{style['bold']},{style['box'] or 1},"
              f"{outline if not style['box'] else max(size // 5, 4)},0,{POSITIONS[chosen['position']]},{margin},{margin},{margin}\n\n"
              '[Events]\nFormat: Layer,Start,End,Style,Text\n')
    fade = f"{{\\fad({FADE_MS},{FADE_MS}){style['tag']}}}"
    shape = (lambda t: t.upper()) if style.get('upper') else (lambda t: t)
    return header + ''.join(f'Dialogue: 0,{_stamp(a, False)},{_stamp(b, False)},Lyric,{fade}{_ass_text(shape(t))}\n' for a, b, t in items)
