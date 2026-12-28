import importlib.util
import json
import unittest
from pathlib import Path

SKILL = Path(__file__).resolve().parents[1] / 'plugins/equipo-3d/skills/equipo-3d'
spec = importlib.util.spec_from_file_location('inspeccionar', SKILL / 'scripts/inspeccionar.py')
insp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(insp)


def datos(n=10, **cambios):
    m = [{'t': i / 30, 'suelo': 0, 'pantalla': [-.5, .5, -.5, .5], 'cam': [0, 1, 5], 'mira': [0, 1, 0], 'corte': False,
          'fuera': False, 'pies': [[-.3, 0, 0], [.3, 0, 0]]} for i in range(n)]
    for clave, (i, valor) in cambios.items():
        m[i][clave] = valor
    return {'fps': 30, 'medidas': m, 'eventos': [{'t': .1, 'tipo': 'pisada'}]}


BIEN = {'golpes': [{'t': .1, 'tipo': 'paso'}]}


class InspectorTests(unittest.TestCase):
    def agentes(self, d, beats=BIEN):
        return {f['agente'] for f in insp.revisar(d, beats)}

    def test_clean_project_passes(self):
        self.assertEqual(insp.revisar(datos(), BIEN), [])

    def test_sinking_and_sliding_feet_go_to_animator(self):
        self.assertEqual(self.agentes(datos(suelo=(4, -.05))), {'animador'})
        self.assertEqual(self.agentes(datos(pies=(4, [[-.3, 0, .05], [.3, 0, 0]]))), {'animador'})

    def test_camera_jerk_and_framing(self):
        self.assertEqual(self.agentes(datos(cam=(4, [3, 1, 5]))), set())  # ida y vuelta: dos saltos iguales
        d = datos()
        for x in d['medidas'][5:]:
            x['cam'] = [3, 1, 5]
        self.assertEqual(self.agentes(d), {'camara'})
        d['medidas'][5]['corte'] = True
        self.assertEqual(self.agentes(d), set())
        self.assertEqual(self.agentes(datos(pantalla=(4, [1.2, 1.9, 0, 1]))), {'camara'})

    def test_missing_or_late_sound(self):
        self.assertEqual(self.agentes(datos(), None), {'sonido'})
        self.assertEqual(self.agentes(datos(), {'golpes': [{'t': .13, 'tipo': 'paso'}]}), {'sonido'})

    def test_example_beats_are_valid_json(self):
        b = json.loads((SKILL / 'examples/claqueta/beats.json').read_text())
        self.assertTrue(all(0 <= g['t'] <= b['duracion'] for g in b['golpes']))


if __name__ == '__main__':
    unittest.main()
