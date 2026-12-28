# EL ÚLTIMO REY — Ciudad de Panamá reconstruida en código

Corto 3D de 62 s, 16:9, de día. Un dron, "Tucán", busca por radio el último Diablo Rojo.
Estado: v1, muestra de seis planos. Falta aprobar el guion; vídeo y voces sin generar.

## Guion (voz: ElevenLabs, español de Panamá)

| Tiempo | Lugar | Radio |
|---|---|---|
| 0–10 | Bahía, Punta Pacífica | TUCÁN: Base, aquí Tucán. Entro por la bahía. / BASE: Copiado. Busca el último Diablo Rojo. |
| 10–20 | El Tornillo (F&F Tower) | TUCÁN: Le doy la vuelta al Tornillo. Aquí no está. |
| 20–31 | Cinta Costera, a ras de calle | TUCÁN: Puro taxi y puro tranque. / BASE: Sigue pa' Casco. |
| 31–42 | Casco Antiguo, Catedral | TUCÁN: Casco despejado. Ni una pista. / BASE: ¿Y entonces? |
| 42–48 | Subida hacia el canal | TUCÁN: Hay mucho color. Base, quítele el color a la ciudad. / BASE: ¿A toda? / TUCÁN: A toda. |
| 48–62 | Puente de las Américas, en gris | (silencio, bocina a lo lejos) TUCÁN: ¡Ahí va! ¡El último Diablo Rojo! / Buenos días, mi rey. |

## Reproducir

    pip install duckdb overturemaps shapely pillow numpy scipy mapbox_earcut
    npm i three @fontsource/ibm-plex-mono @fontsource/bangers @fontsource/lobster
    mkdir -p osm out
    for t in building building_part segment water land_use infrastructure land; do python3 dl.py x $t; done
    python3 prep.py
    # copiar three.module.js, three.core.js y los .woff2 de las fuentes a film/
    node srv.js & node shot.js 1920 shots.js

## Datos

Mapa: © OpenStreetMap contributors, Overture Maps Foundation (edificios también de Google Open
Buildings y Microsoft ML Buildings). Relieve: Terrain Tiles (AWS Open Data).

De los 62.028 edificios, 323 tienen altura medida, 25.502 se calculan por número de pisos y
36.203 son alturas estimadas (sobre todo casas bajas). Las fachadas son procedurales. Tornillo,
JW Marriott, Catedral, puente y bus están modelados a mano y son aproximados.
