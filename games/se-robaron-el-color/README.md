# Se robaron el color

Juego de mundo abierto en el navegador. La Ciudad de Panamá amaneció gris: hay
que seguir seis pistas por lugares reales, a pie o en el carro que consigas,
y devolverle el color. El final es una fuga en un Diablo Rojo.

## Jugar

```
cd games/se-robaron-el-color
python3 -m http.server 8000
```

Abre `http://localhost:8000`. No hay que compilar nada.

| tecla | acción |
|---|---|
| WASD o flechas | caminar y manejar |
| E | robar un carro o bajar |
| Mayús | correr, turbo |
| Espacio | derrape |
| H | pito |
| C | modo cine: repite los últimos 20 segundos con cámaras de película |
| P o Esc | pausa |

En el celular salen una palanca y botones. La partida se guarda en el navegador.

## Qué es real y qué no

- Calles, costa, parques y huellas de edificios: OpenStreetMap y Overture Maps.
- Alturas: 82 edificios tienen altura medida, 4.178 se calculan por número de
  pisos y 4.888 son estimadas.
- El terreno es plano. Fachadas, árboles, carros y personas son inventados.
- La glorieta de la Plaza de la Independencia se quitó para dejar ver la catedral.

## Archivos

- `js/game.js`: reglas, manejo, policía, pistas, cámaras y modo cine.
- `js/city.js`: construye la ciudad, el mapa de choques y las rutas.
- `js/actors.js`, `js/landmarks.js`: carros, personas y edificios especiales.
- `data/city.json`: el mapa ya preparado.

Para rehacer el mapa hace falta `dl.py` (descarga de Overture) y luego
`python3 prep.py osm`.

## Créditos

Datos del mapa © OpenStreetMap contributors, licencia ODbL. Overture Maps
Foundation. Motor: three.js, licencia MIT (`vendor/three-LICENSE.txt`).
