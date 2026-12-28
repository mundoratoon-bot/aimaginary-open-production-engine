# Vuelo extremo por tu cara: guía paso a paso

Un solo plano de 28 segundos: tu retrato, la barbilla, los labios, la nariz, el ojo, la frente, el pelo, el otro ojo y el interior de la pupila.

Método original: guía "Extreme Camera Control with AI", de **@sferro21**. Esta es una versión en español con archivos listos para usar.

## Qué necesitas

- Una cuenta de Higgsfield con el modelo **HappyWan**.
- Una foto tuya.
- El vídeo de cámara ya hecho: [descargar previz](https://github.com/mundoratoon-bot/aimaginary-open-production-engine/raw/claude/laughing-hamilton-6nukho/examples/extreme-face-flight/AIMAGINARY_face_flight_previz_v2.mp4). No hace falta Blender.
- Una foto macro de un iris real. Sirve [esta, de dominio público](https://commons.wikimedia.org/wiki/File:Lightbrowneye.JPG).

Precio de referencia (28 de diciembre de 2026): 28 créditos por 28 s a 480p. Mira siempre el precio en pantalla antes de generar.

## Paso 1. Haz la foto

- De frente, mirando a la cámara, cara relajada y boca cerrada.
- Todo el pelo dentro de la foto, con aire por arriba y por los lados.
- Pared lisa y luz suave de ventana.
- Sin gafas, sin filtros y bien enfocada.

Usa solo tu cara o la de alguien que te haya dado permiso.

## Paso 2. Crea tu prompt

Abre Claude, adjunta tu foto y pega esto junto con el texto de [render_prompt.md](render_prompt.md):

```text
Te adjunto mi foto y una plantilla de prompt para un vídeo.
Rellena cada [corchete] en inglés con lo que se ve en mi foto: color de ojos,
barba o piel lisa, color y corte de pelo, ropa, fondo, lunares o pecas.
Si no tengo barba, cambia todo lo que hable de barba por piel lisa con vello fino,
también en la parte de sonido.
No cambies los tiempos, el orden ni el recorrido de la cámara.
El resultado debe tener menos de 4.000 caracteres.
Devuélveme solo el prompt final, desde SCENE hasta SOUND, listo para copiar.
```

## Paso 3. Genera el vídeo

En Higgsfield elige HappyWan y sube las referencias en este orden:

1. **Vídeo 1:** la previz.
2. **Imagen 1:** tu foto.
3. **Imagen 2:** el iris.

Ajustes: 16:9, 28 segundos, 480p, audio activado, 1 vídeo. Pega tu prompt y genera. Puede tardar más de 10 minutos.

## Paso 4. Revisa antes de gastar más

- ¿Te reconoces en el primer segundo?
- ¿El plano va seguido, sin cortes?
- ¿El ojo se cierra del todo y se abre bien?
- ¿El interior del ojo parece tejido real?
- ¿Termina en negro?

Si algo falla, cambia solo esa frase del prompt y repite a 480p.

## Paso 5. Súbelo a 1080p

Cuando el borrador te guste, usa el upscale de vídeo de Higgsfield (Topaz, 1080p).

## Problemas frecuentes

| Problema | Qué hacer |
|---|---|
| No se parece a ti | Usa una foto más nítida y frontal. Describe mejor tus rasgos en `Image 1 is...` |
| Sale con aspecto de muñeco 3D | Comprueba que el prompt diga que el vídeo 1 es solo una maqueta |
| Barba que no tienes | Quita `stubble` de REFERENCES, TIMELINE y SOUND |
| Pelos raros en la barbilla | Añade: `short beard hairs only, no long stray strands` |
| Hay sonido en el negro final | Baja el audio a cero desde el segundo 27 en tu editor |

## Nivel avanzado: tu propia previz

La previz de esta guía es una cabeza genérica con pelo corto y barba de pocos días. Si tu pelo es muy distinto, descarga esta carpeta, ábrela con Claude Code, adjunta tu foto y pide:

```text
Adapta previz.py a mi foto: color de piel, ojos y pelo, largo del pelo y barba.
No cambies el recorrido de la cámara ni los tiempos.
Enséñame una hoja de contactos antes de renderizar los 672 fotogramas.
```

Los comandos están en [README.md](README.md).
