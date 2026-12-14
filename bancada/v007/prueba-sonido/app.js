// Página de prueba: crea el AudioContext, carga el worklet y el .wasm,
// y conecta los controles con el motor.

const $ = (id) => document.getElementById(id);
const fmt = (n, d = 1) => n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });

let ctx = null;
let nodo = null;
let encendido = false;
let aceleradorTecla = 0;
let aceleradorFijo = 0;

function enviar(tipo, valor) {
  if (nodo) nodo.port.postMessage({ tipo, valor });
}

function piezas() {
  return {
    cilindrada: 125,
    compresion: 9.5,
    rpmPico: Number($('leva').value),
    largoColector: Number($('colector').value) / 100,
    silenciador: Number($('silenciador').value),
    volante: Number($('volante').value) / 10,
  };
}

function actualizarAcelerador() {
  enviar('acelerar', Math.max(aceleradorTecla, aceleradorFijo));
}

async function activar() {
  $('activar').disabled = true;
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const [bytes] = await Promise.all([
      fetch('motor.wasm').then((r) => r.arrayBuffer()),
      ctx.audioWorklet.addModule('procesador.js'),
    ]);
    nodo = new AudioWorkletNode(ctx, 'procesador-motor', {
      numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm: bytes },
    });
    nodo.connect(ctx.destination);
    nodo.port.onmessage = (e) => mostrar(e.data);
    enviar('piezas', piezas());
    await ctx.resume();
    $('encender').disabled = false;
    $('acelerador').disabled = false;
    const latencia = ((ctx.baseLatency || 0) + (ctx.outputLatency || 0)) * 1000;
    $('infoAudio').textContent = `Audio activo · ${ctx.sampleRate} Hz · latencia ≈ ${fmt(latencia, 0)} ms`;
    $('activar').textContent = 'Audio activo';
  } catch (err) {
    $('infoAudio').textContent = `No se pudo iniciar el audio: ${err.message}`;
    $('activar').disabled = false;
  }
}

function mostrar(t) {
  $('rpm').textContent = Math.round(t.rpm).toLocaleString('es-AR');
  $('barraRpm').style.width = `${Math.min(100, (t.rpm / 11000) * 100)}%`;
  $('hp').textContent = `${fmt(Math.max(0, t.hp))} HP`;
  $('par').textContent = `${fmt(Math.max(0, t.par))} N·m`;
  $('temp').textContent = `${Math.round(t.temperatura)} °C`;
  $('carga').textContent = `${fmt(t.carga)} %`;
  $('carga').style.color = t.carga > 60 ? 'var(--rojo)' : t.carga > 30 ? 'var(--ambar)' : 'var(--verde)';
  $('corte').style.visibility = t.corte ? 'visible' : 'hidden';
  $('compresion').textContent = `${Math.round(t.compresion)} psi`;
}

$('activar').addEventListener('click', activar);

$('encender').addEventListener('click', () => {
  encendido = !encendido;
  enviar('encender', encendido);
  $('encender').textContent = encendido ? 'Apagar motor' : 'Encender motor';
});

const boton = $('acelerador');
const apretar = (v) => { aceleradorTecla = v; boton.classList.toggle('activo', v > 0); actualizarAcelerador(); };
boton.addEventListener('pointerdown', (e) => { boton.setPointerCapture(e.pointerId); apretar(1); });
boton.addEventListener('pointerup', () => apretar(0));
boton.addEventListener('pointercancel', () => apretar(0));
window.addEventListener('keydown', (e) => {
  if ((e.code === 'KeyW' || e.code === 'Space') && !e.repeat && nodo) { e.preventDefault(); apretar(1); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'KeyW' || e.code === 'Space') apretar(0);
});

$('fijo').addEventListener('input', (e) => {
  aceleradorFijo = Number(e.target.value) / 100;
  $('valorFijo').textContent = `${e.target.value} %`;
  actualizarAcelerador();
});

for (const id of ['silenciador', 'colector', 'leva', 'volante']) {
  $(id).addEventListener('input', () => {
    const p = piezas();
    $('vColector').textContent = `${fmt(p.largoColector, 2)} m`;
    $('vLeva').textContent = `${p.rpmPico.toLocaleString('es-AR')} rpm`;
    $('vVolante').textContent = `${fmt(p.volante)} kg`;
    enviar('piezas', p);
  });
}

$('freno').addEventListener('input', (e) => {
  $('valorFreno').textContent = `${e.target.value} %`;
  enviar('freno', Number(e.target.value) / 100);
});

const DEFECTOS = ['Fuga de compresión', 'Fuga en el escape', 'Juego de válvulas grande', 'Golpe de biela',
  'Mezcla pobre', 'Encendido atrasado', 'Detonación', 'Cadena floja'];
$('defectos').innerHTML = DEFECTOS.map((n, i) =>
  `<label><input type="checkbox" data-defecto="${i}"> ${n}</label>`).join('');
$('defectos').addEventListener('change', (e) => {
  const id = Number(e.target.dataset.defecto);
  enviar('defecto', { id, severidad: e.target.checked ? 1 : 0 });
});

$('calidad').addEventListener('change', (e) => enviar('calidad', Number(e.target.value)));
