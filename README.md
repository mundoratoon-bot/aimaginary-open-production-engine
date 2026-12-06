# AIMAGINARY Open Production Engine (AOPE)

**v0.1.0 — early prototype.** A local-first Python toolkit for independent audiovisual creators who need reproducible shot planning, continuity instructions and basic deliverable checks. No API keys or paid AI services required.

## Quick start

Python 3.10+; FFmpeg/ffprobe is optional, needed only for media QC. From the repository root:

```sh
python3 -m aope validate examples/demo.json
python3 -m aope prompts examples/demo.json
python3 -m aope timeline examples/demo.json --csv shots.csv
python3 -m aope handoff examples/demo.json
python3 -m aope qc path/to/video.mp4 --width 1920 --height 1080
python3 -m unittest discover -s tests -v
```

Optional installation: `python3 -m pip install .`, then use `aope` instead of `python3 -m aope`.

## Current capabilities

- JSON production manifest validation: unique shot IDs, integer frame durations, defined continuity references.
- Shot prompt export with reusable identity, prop, wardrobe or location instructions. Text locks are instructions, not guarantees of generative consistency.
- Frame-accurate shot list export (JSON/CSV; exclusive end frame, zero-based). CSV is a generic planning interchange, not a native Premiere import format.
- Manual role-based agent handoff suggestions for Claude Code, Codex and OpenCode. No agent is launched or authenticated.
- Local media metadata QC for expected dimensions and audio stream presence; does not inspect audio synchronization, creative quality or actual video detail. Rotation metadata is not applied.

### Example

`examples/demo.json` is a fictional, non-client production. Replace its action, camera, duration and continuity fields with your own non-sensitive information. For portrait QC, use `--width 1080 --height 1920`. To allow silent footage, use `--no-audio`. QC exits nonzero when checks fail. CSV export refuses to overwrite an existing file.

## Roadmap (not implemented)

- Native editor adapters for Premiere Pro and After Effects, Blender scene exchange.
- Opt-in, authenticated multi-agent execution with review gates.
- Media frame sampling, loudness and audio synchronization checks.
- Community example manifests and bilingual tutorials.

## Project status and contribution

This is an early project; no adoption, download or external contribution metrics are claimed. See CONTRIBUTING.md. Do not commit customer media, confidential project data, personal information or secrets. MIT license applies to the code and documentation in this repository, not to unrelated studio productions or third-party products. The project is not affiliated with Adobe, Anthropic, OpenAI or OpenCode.

---

## Español

AOPE es un prototipo abierto para planificar rodajes y producciones audiovisuales con instrucciones de continuidad reutilizables, listas de planos por fotogramas, entregas manuales entre agentes y control básico de metadatos. Funciona localmente con Python 3.10+; solo el control de archivos multimedia requiere ffprobe.

Ejecuta los comandos de inicio rápido desde la raíz. `validate` revisa el manifiesto, `prompts` genera instrucciones por plano, `timeline` exporta una lista genérica de planos, `handoff` genera tareas manuales y `qc` verifica resolución y presencia de pista de audio. No automatiza aún Premiere, After Effects, Blender ni agentes externos. No garantiza continuidad visual ni sincronización de sonido. La integración nativa es un objetivo futuro.

Aceptamos contribuciones verificables y ejemplos sin datos privados. La licencia MIT cubre únicamente los archivos publicados en este repositorio.
