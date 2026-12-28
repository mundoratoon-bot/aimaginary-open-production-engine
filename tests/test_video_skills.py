import importlib.util
import unittest
from pathlib import Path
from unittest.mock import patch

SKILLS = Path(__file__).parents[1] / '.claude/skills'

def load(skill, name):
    spec = importlib.util.spec_from_file_location(name, SKILLS / skill / 'scripts' / f'{name}.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

shot_qc = load('shot-qc', 'shot_qc')
make_srt = load('subtitles-captions', 'make_srt')
captions = load('subtitles-captions', 'captions')

INFO = {'video_duration': 4.0, 'width': 1280, 'height': 720, 'has_audio': True}
CLEAN = {'freezes': [], 'black': [], 'cuts': 0, 'flicker_p95': 0, 'blur_median': 4, 'clip_frac': 0}

class ShotQcTests(unittest.TestCase):
    def freezes(self, log):
        with patch.object(shot_qc, 'ff', side_effect=lambda v, vf: (0, log if 'freezedetect' in vf else '')), \
             patch.object(shot_qc, 'has_filter', return_value=False):
            return shot_qc.measure('x.mp4', 4.0)['freezes']
    def test_freeze_running_to_the_end(self): self.assertEqual(self.freezes('freeze_start: 1.0'), [3.0])
    def test_finished_freeze_counted_once(self):
        self.assertEqual(self.freezes('freeze_start: 1.0\nfreeze_duration: 0.8\nfreeze_end: 1.8'), [0.8])
    def test_clean_clip_passes(self):
        self.assertTrue(shot_qc.evaluate(INFO, CLEAN, 4, '16:9', True)['pass'])
    def test_missing_audio_fails_only_when_required(self):
        silent = {**INFO, 'has_audio': False}
        self.assertFalse(shot_qc.evaluate(silent, CLEAN, audio=True)['pass'])
        self.assertTrue(shot_qc.evaluate(silent, CLEAN)['pass'])
    def test_multi_shot_allows_cuts(self):
        cut = {**CLEAN, 'cuts': 2}
        self.assertIn('cuts', shot_qc.evaluate(INFO, cut)['flags'])
        self.assertEqual(shot_qc.evaluate(INFO, cut, multi_shot=True)['flags'], [])

class CaptionTests(unittest.TestCase):
    def test_lines_fit_every_shape(self):
        text = 'Primera línea de prueba con acentos: ¿funciona bien, señor? ' * 4
        for size in ((1920, 1080), (1080, 1080), (1080, 1350), (1080, 1920)):
            chars = make_srt.LOOKS[make_srt.shape(*size)][0]
            for _, _, block in make_srt.split_line(text, 0, 8, chars):
                self.assertLessEqual(len(block.split('\n')), 2)
                self.assertLessEqual(max(map(len, block.split('\n'))), chars)
    def test_crossfade_pulls_later_lines_forward(self):
        shots = [{'duration_s': 4, 'narration': 'Uno'}, {'duration_s': 4, 'narration': 'Dos'}]
        cues = make_srt.from_manifest({'shots': shots, 'assembly': {'xfade': 0.5}})
        self.assertAlmostEqual(cues[1][0], 3.6)
    def test_styled_captions_keep_accents(self):
        self.assertIn('¡HOLA, SEÑOR!', captions.to_ass([(0, 2, '¡Hola, señor!')], 1920, 1080, {'style': 'bold'}))

if __name__ == '__main__':
    unittest.main()
