#!/usr/bin/env node
// Equipo 3D — render e inspección.
//   node render.js PROYECTO --fotos 1,4.5      PNG sueltos en PROYECTO/revision/
//   node render.js PROYECTO --inspeccion       hoja de 36 fotogramas + medidas → revision/hoja.jpg y medidas.json
//   node render.js PROYECTO --borrador         MP4 640x360 sin desenfoque
//   node render.js PROYECTO                    MP4 final 1920x1080 con audio.wav
// Opciones: --ancho 1080 --alto 1920 (vertical) · --fps 30 · --muestras 3 (desenfoque) · --procesos 2 · --salida archivo.mp4
// Requisitos: Node 18+, Playwright con Chromium, ffmpeg.
const fs = require('fs'), path = require('path'), http = require('http');
const { spawn, execFileSync } = require('child_process');
let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('Falta Playwright: npm i playwright && npx playwright install chromium'); process.exit(1); }
const args = process.argv.slice(2), motor = path.join(__dirname, '..', 'assets');
const op = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const dir = path.resolve(args[0] || '.');
for (const f of ['personaje', 'escena', 'movimiento', 'camara']) if (!fs.existsSync(path.join(dir, f + '.js'))) { console.error(`Falta ${f}.js en ${dir}`); process.exit(1); }
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary' };

function servidor() {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]), [, zona, ...resto] = u.split('/');
      const base = zona === 'motor' ? motor : zona === 'proyecto' ? dir : null, f = base && path.resolve(base, resto.join('/'));
      if (!f || !f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
    }).listen(0, '127.0.0.1', () => ok(s));
  });
}
async function abrir(puerto, conf) {
  const b = await chromium.launch({ args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'swiftshader'), '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: conf.ancho, height: conf.alto } }), errores = [];
  p.on('pageerror', e => errores.push(e.stack || e.message));
  p.on('console', m => m.type() === 'error' && !/favicon/.test(m.location().url) && errores.push(m.text()));
  await p.goto(`http://127.0.0.1:${puerto}/motor/motor.html`); await p.waitForFunction(() => window.__listo);
  const info = await p.evaluate(c => window.__iniciar(c), conf).catch(e => { throw new Error([e.message, ...errores].join('\n')); });
  if (errores.length) throw new Error(errores.join('\n'));
  return { b, p, info, errores };
}
const foto = (p, tipo = 'image/jpeg', q = .95) => p.evaluate(([t, q]) => document.getElementById('out').toDataURL(t, q), [tipo, q]).then(u => Buffer.from(u.split(',')[1], 'base64'));

(async () => {
  const s = await servidor(), puerto = s.address().port, borrador = !!op('borrador', false), insp = !!op('inspeccion', false), fotos = op('fotos', null);
  const conf = { ancho: +op('ancho', 1920), alto: +op('alto', 1080), fps: +op('fps', 30), muestras: +op('muestras', borrador || insp || fotos ? 1 : 3) };
  if (borrador || insp) { const k = 640 / Math.max(conf.ancho, conf.alto); conf.ancho = 2 * Math.round(conf.ancho * k / 2); conf.alto = 2 * Math.round(conf.alto * k / 2); }
  const rev = path.join(dir, 'revision'); fs.mkdirSync(rev, { recursive: true });
  if (fotos || insp) {
    const { b, p, info } = await abrir(puerto, conf), N = Math.round(info.duracion * conf.fps);
    if (fotos) for (const t of String(fotos).split(',')) {
      await p.evaluate(i => window.__cuadro(i), Math.round(t * conf.fps));
      const f = path.join(rev, `foto_${t}s.png`); fs.writeFileSync(f, await foto(p, 'image/png')); console.log('✓', f);
    }
    if (insp) {
      const medidas = await p.evaluate(n => Array.from({ length: n }, (_, i) => window.__medir(i)), N);
      fs.writeFileSync(path.join(rev, 'medidas.json'), JSON.stringify({ fps: conf.fps, ...info, medidas }));
      const tmp = fs.mkdtempSync(path.join(rev, 'tmp-')), n = 36, tiempos = [];
      for (let k = 0; k < n; k++) {
        const i = Math.round(k * (N - 1) / (n - 1)); tiempos.push(+(i / conf.fps).toFixed(3));
        await p.evaluate(i => window.__cuadro(i), i); fs.writeFileSync(path.join(tmp, String(k).padStart(2, '0') + '.jpg'), await foto(p));
      }
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(tmp, '%02d.jpg'), '-vf', 'scale=400:-2,tile=6x6:padding=6:color=white', '-frames:v', '1', '-q:v', '3', path.join(rev, 'hoja.jpg')]);
      fs.rmSync(tmp, { recursive: true }); fs.writeFileSync(path.join(rev, 'hoja-tiempos.json'), JSON.stringify(tiempos));
      console.log('✓', path.join(rev, 'hoja.jpg'), `(6x6, de izquierda a derecha)`);
    }
    await b.close(); s.close(); return;
  }
  // Vídeo: se reparte en trozos entre varios navegadores y se une sin recomprimir.
  const nproc = Math.max(1, +op('procesos', 2)), t0 = Date.now(), primero = await abrir(puerto, conf), N = Math.round(primero.info.duracion * conf.fps);
  const tmp = fs.mkdtempSync(path.join(rev, 'tmp-')); let hechos = 0;
  const trozo = async (k) => {
    const v = k ? await abrir(puerto, conf) : primero, a = Math.floor(N * k / nproc), z = Math.floor(N * (k + 1) / nproc), f = path.join(tmp, k + '.mp4');
    const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(conf.fps), '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709', '-c:v', 'libx264', '-preset', 'medium', '-crf', borrador ? '23' : '15', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', f], { stdio: ['pipe', 'inherit', 'inherit'] });
    const fin = new Promise((ok, no) => ff.on('close', c => c ? no(new Error('ffmpeg ' + c)) : ok()));
    for (let i = a; i < z; i++) {
      await v.p.evaluate(i => window.__cuadro(i), i); const jpg = await foto(v.p, 'image/jpeg', .97);
      if (!ff.stdin.write(jpg)) await new Promise(r => ff.stdin.once('drain', r));
      if (++hechos % 30 === 0) console.log(`  ${hechos}/${N}  ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    }
    ff.stdin.end(); await fin; await v.b.close(); return f;
  };
  const partes = await Promise.all(Array.from({ length: nproc }, (_, k) => trozo(k)));
  fs.writeFileSync(path.join(tmp, 'lista.txt'), partes.map(f => `file '${path.basename(f)}'`).join('\n'));
  const wav = path.join(dir, 'audio.wav'), salida = path.resolve(op('salida', path.join(dir, borrador ? 'borrador.mp4' : 'final.mp4')));
  if (!fs.existsSync(wav)) console.warn('⚠ No hay audio.wav: el vídeo sale MUDO. Ejecuta antes sonido.py.');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', path.join(tmp, 'lista.txt'), ...(fs.existsSync(wav) ? ['-i', wav, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k'] : []), '-c:v', 'copy', '-t', String(N / conf.fps), '-movflags', '+faststart', salida], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true }); s.close(); console.log(`✓ ${salida} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
})().catch(e => { console.error('✗', e.message); process.exit(1); });
