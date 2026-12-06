import copy
import unittest
from unittest.mock import patch
from types import SimpleNamespace
import json
from pathlib import Path
from aope.__main__ import validate, timeline, prompts, handoff, media_qc

class EngineTests(unittest.TestCase):
    def setUp(self):
        self.d=json.loads((Path(__file__).parents[1]/'examples/demo.json').read_text())
    def test_valid(self): self.assertEqual(validate(self.d),[])
    def test_duplicate(self):
        self.d['shots'][1]['id']='S01'; self.assertTrue(validate(self.d))
    def test_unknown_lock(self):
        self.d['shots'][0]['locks']=['missing']; self.assertTrue(validate(self.d))
    def test_invalid_frames(self):
        self.d['shots'][0]['frames']=True; self.assertTrue(validate(self.d))
    def test_timeline(self):
        t=list(timeline(self.d)); self.assertEqual(t[1]['start_frame'],72); self.assertEqual(t[1]['end_frame_exclusive'],168)
    def test_prompt(self): self.assertIn('amber paper lantern',prompts(self.d)[0]['prompt'])
    def test_handoff(self): self.assertIn('no agents executed',handoff(self.d)['mode'])
    @patch('aope.__main__.shutil.which',return_value='/usr/bin/ffprobe')
    @patch('aope.__main__.subprocess.run')
    def test_qc(self, run, which):
        run.return_value=SimpleNamespace(stdout=json.dumps({'streams':[{'codec_type':'video','width':1920,'height':1080}]}))
        self.assertFalse(media_qc('demo.mp4',1920,1080)['passed'])
        self.assertTrue(media_qc('demo.mp4',1920,1080,False)['passed'])

if __name__=='__main__': unittest.main()
