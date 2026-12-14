// Bancada: taller, armado, banco de pruebas, dinamómetro y entrega.
import './estilos.css';
import { PASOS, evaluar, valorInicial, D, type Paso, type MotorArmado } from './game/armado';
import { PEDIDOS, type Pedido } from './game/pedidos';
import { cargar, guardar, nivel, estadoInicial, type Estado } from './game/estado';
import { MotorAudio, medirCurva, type ResultadoDino, type Telemetria } from './audio/motor-audio';
import { Escena, type EstadoPerno, type Calidad } from './scene/escena';

type Modo = 'taller' | 'armado' | 'banco' | 'dino';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, raiz: ParentNode = document): T => raiz.querySelector<T>(sel)!;
const fmt = (n: number, d = 1) => n.toLocaleString('es-AR', { minimumFractionDigits: d, maximumFractionDigits: d });
const plata = (n: number) => Math.round(n).toLocaleString('es-AR');

let estado: Estado = cargar();
const audio = new MotorAudio();
let escena: Escena | null = null;
let nodoTrabajo: HTMLElement | null = null;
let modo: Modo = 'taller';
let salirDelModo: (() => void) | null = null;
let rehacerPropuesto: number | null = null;
let ultimoResultado: { texto: string; reclamos: string[] } | null = null;

const vista = $('#vista');

function pedidoActual(): Pedido | null {
  return PEDIDOS.find((p) => p.id === estado.pedidoActual) ?? null;
}

function motorActual(): MotorArmado {
  return evaluar(estado.decisiones, estado.torque);
}

function actualizarBarra(): void {
  $('#nivel').textContent = String(nivel(estado.experiencia));
  $('#dinero').textContent = plata(estado.dinero);
  const p = pedidoActual();
  $('#contexto').innerHTML = p
    ? `<span class="etiqueta">Pedido</span>${p.titulo} · ${fmt(p.hpMin)} HP o más · hasta ${p.dbMax} dB`
    : '<span class="etiqueta">Taller</span>Elegí un trabajo';
}

function guardarYBarra(): void {
  guardar(estado);
  actualizarBarra();
}

function irA(nuevo: Modo): void {
  salirDelModo?.();
  salirDelModo = null;
  modo = nuevo;
  if (modo === 'taller') {
    escena?.activa(false);
    void audio.silenciar();
    pintarTaller();
  } else {
    montarTrabajo();
    escena?.activa(true);
    sincronizarPiezas();
    if (modo === 'armado') pintarArmado();
    if (modo === 'banco') pintarBanco();
    if (modo === 'dino') pintarDino();
  }
  actualizarBarra();
}

/* ---------- Taller ---------- */

function pintarTaller(): void {
  const enCurso = pedidoActual();
  const resultado = ultimoResultado;
  ultimoResultado = null;
  vista.innerHTML = `
    <section class="taller">
      <div>
        <h1>Taller</h1>
        <p class="intro">Armá un monocilíndrico de 125 cc pieza por pieza, probalo en el banco y entregalo cuando cumpla el pedido. Si dejás un error escondido, el cliente vuelve.</p>
      </div>
      ${resultado ? `<div class="historial"><h2>${resultado.texto}</h2>${resultado.reclamos.length ? `<p>A la semana volvió el cliente:</p><ul>${resultado.reclamos.map((r) => `<li>${r}</li>`).join('')}</ul>` : '<p class="ok">El cliente quedó conforme.</p>'}</div>` : ''}
      ${enCurso ? `<div class="pedido"><span class="etiqueta">Trabajo en curso</span><h2>${enCurso.titulo}</h2><button class="principal" id="continuar">Continuar</button></div>` : ''}
      <div class="pedidos">
        ${PEDIDOS.map((p) => `
          <article class="pedido">
            <span class="etiqueta">${p.cliente}</span>
            <h2>${p.titulo}</h2>
            <p>${p.descripcion}</p>
            <div class="req"><span>${fmt(p.hpMin)} HP o más</span><span>Hasta ${p.dbMax} dB</span></div>
            <div class="pago">$ ${plata(p.pago)}</div>
            ${estado.completados.includes(p.id) ? '<span class="hecho">✓ Entregado antes</span>' : ''}
            <button data-pedido="${p.id}" ${enCurso ? 'disabled' : ''}>Aceptar trabajo</button>
          </article>`).join('')}
      </div>
      ${estado.historial.length ? `<div class="historial"><h2>Entregas</h2><ul>${estado.historial.slice(-6).reverse().map((h) => `<li>${h.pedido}: $ ${plata(h.pago)} · ${h.nota}</li>`).join('')}</ul></div>` : ''}
      <div><button id="reiniciar">Empezar una partida nueva</button></div>
    </section>`;
  $('#continuar', vista)?.addEventListener('click', () => irA(estado.paso >= PASOS.length ? 'banco' : 'armado'));
  vista.querySelectorAll<HTMLButtonElement>('[data-pedido]').forEach((b) => b.addEventListener('click', () => {
    estado.pedidoActual = b.dataset.pedido!;
    estado.paso = 0;
    estado.decisiones = {};
    estado.torque = null;
    estado.piezasColocadas = [];
    guardarYBarra();
    irA('armado');
  }));
  const reiniciar = $<HTMLButtonElement>('#reiniciar', vista);
  reiniciar.addEventListener('click', () => {
    if (reiniciar.dataset.confirmar) {
      estado = estadoInicial();
      guardarYBarra();
      pintarTaller();
    } else {
      reiniciar.dataset.confirmar = '1';
      reiniciar.textContent = 'Tocá de nuevo para borrar el progreso';
    }
  });
}

/* ---------- Estructura de trabajo (3D + paneles) ---------- */

function montarTrabajo(): void {
  if (!nodoTrabajo) {
    nodoTrabajo = document.createElement('div');
    nodoTrabajo.style.cssText = 'display:flex;flex-direction:column;flex:1;min-height:0';
    nodoTrabajo.innerHTML = `
      <div class="trabajo">
        <aside class="panel" id="izq"></aside>
        <section class="centro"><div id="lienzo"></div><div class="aviso3d" id="aviso3d"></div>
          <div class="rendimiento"><span id="fps" aria-live="off"></span><button id="calidad" type="button"></button></div></section>
        <aside class="panel" id="der"></aside>
      </div>
      <footer class="pie" id="pie"></footer>`;
    vista.replaceChildren(nodoTrabajo);
    escena = new Escena($('#lienzo', nodoTrabajo));
    escena.onClickPieza = (id) => {
      const paso = PASOS[estado.paso];
      if (modo === 'armado' && paso?.piezas.includes(id) && !estado.piezasColocadas.includes(id)) void colocarPieza(id);
    };
    escena.onClickPerno = (i) => { if (modo === 'armado') elegirPerno(i); };
    configurarRendimiento(escena);
  } else {
    vista.replaceChildren(nodoTrabajo);
  }
}

const CLAVE_CALIDAD = 'bancada.calidad';
const NIVELES: Calidad[] = ['alta', 'media', 'baja'];

function configurarRendimiento(e: Escena): void {
  const boton = $<HTMLButtonElement>('#calidad', nodoTrabajo!);
  const fps = $('#fps', nodoTrabajo!);
  if (!e.disponible) {
    boton.hidden = true;
    return;
  }
  let guardada: string | null = null;
  try { guardada = localStorage.getItem(CLAVE_CALIDAD); } catch { /* sin guardado */ }
  const inicial: Calidad = NIVELES.includes(guardada as Calidad) ? (guardada as Calidad) : e.porSoftware ? 'baja' : 'alta';
  const aplicar = (c: Calidad) => {
    e.calidad(c);
    boton.textContent = `Calidad: ${c}`;
    try { localStorage.setItem(CLAVE_CALIDAD, c); } catch { /* sin guardado */ }
  };
  aplicar(inicial);
  boton.addEventListener('click', () => aplicar(NIVELES[(NIVELES.indexOf(e.nivelCalidad) + 1) % NIVELES.length]));
  const placa = e.placa.replace(/^ANGLE \((.*)\)$/, '$1').replace(/, or similar$/, '');
  window.setInterval(() => {
    if (modo === 'taller') return;
    const r = e.rendimiento();
    fps.textContent = r.porSoftware ? `${r.fps} FPS · sin placa de video (dibujo por software)` : `${r.fps} FPS · ${placa}`;
    fps.title = e.placa;
    fps.classList.toggle('lento', r.porSoftware || r.fps < 30);
  }, 1000);
}

function sincronizarPiezas(): void {
  if (!escena) return;
  PASOS.forEach((p, i) => {
    for (const id of p.piezas) {
      const todo = modo !== 'armado' || i < estado.paso || estado.piezasColocadas.includes(id);
      escena!.estadoPieza(id, todo ? 'colocada' : i === estado.paso ? 'pendiente' : 'oculta');
    }
  });
  escena.encuadre(modo === 'armado' ? 'armado' : 'banco');
  escena.vibracion(0);
  actualizarPernos();
}

function alerta(texto: string | null): void {
  const centro = $('.centro', nodoTrabajo!);
  centro.querySelector('.alerta')?.remove();
  if (texto) centro.insertAdjacentHTML('beforeend', `<div class="alerta" role="alert">${texto}</div>`);
}

/* ---------- Armado ---------- */

let pernoSeleccionado: number | null = null;
let torqueActual = 0;

function presupuestoLibre(): number {
  return estado.dinero - motorActual().costo;
}

function actualizarPernos(): void {
  const t = estado.torque;
  const estados: EstadoPerno[] = [0, 1, 2, 3].map((i) =>
    modo !== 'armado' ? 'normal' : t?.orden.includes(i) ? 'hecho' : i === pernoSeleccionado ? 'actual' : 'normal');
  escena?.pernosEstado(estados);
}

function pasoListo(p: Paso): boolean {
  const piezas = p.piezas.every((id) => estado.piezasColocadas.includes(id));
  const torque = !p.torque || (estado.torque?.orden.length ?? 0) === p.torque.tornillos;
  return piezas && torque;
}

async function colocarPieza(id: string): Promise<void> {
  if (estado.piezasColocadas.includes(id)) return;
  estado.piezasColocadas.push(id);
  guardar(estado);
  await escena?.colocar(id);
  if (PASOS[estado.paso].torque && id === 'tapa' && !estado.torque) estado.torque = { orden: [], valores: [] };
  guardar(estado);
  pintarArmado();
}

function elegirPerno(i: number): void {
  if (!estado.torque || estado.torque.orden.includes(i)) return;
  pernoSeleccionado = i;
  torqueActual = 0;
  actualizarPernos();
  pintarArmado();
}

function rehacerDesde(i: number): void {
  for (let k = i; k < PASOS.length; k++) {
    estado.piezasColocadas = estado.piezasColocadas.filter((id) => !PASOS[k].piezas.includes(id));
    if (PASOS[k].torque) estado.torque = null;
  }
  estado.paso = i;
  rehacerPropuesto = null;
  guardar(estado);
  irA('armado');
}

function pintarArmado(): void {
  const paso = PASOS[estado.paso];
  if (!paso) { irA('banco'); return; }
  const dec = estado.decisiones;
  for (const [k, v] of Object.entries(valorInicial(paso))) if (dec[k] === undefined) dec[k] = v;

  $('#izq').innerHTML = `
    <h2>Pasos</h2>
    <ol class="pasos">
      ${PASOS.map((p, i) => `
        <li class="${i < estado.paso ? 'hecho' : i === estado.paso ? 'actual' : ''}">
          <button data-paso="${i}" ${i >= estado.paso ? 'disabled' : ''} aria-label="${p.titulo}${i < estado.paso ? ', hecho: rehacer' : ''}">
            <span><span class="sis">${p.sistema}</span>${p.titulo}</span>
            <span class="estado">${i < estado.paso ? '✓' : i === estado.paso ? 'Ahora' : ''}</span>
          </button>
        </li>`).join('')}
    </ol>`;
  $('#izq').querySelectorAll<HTMLButtonElement>('[data-paso]').forEach((b) => b.addEventListener('click', () => {
    rehacerPropuesto = Number(b.dataset.paso);
    pintarArmado();
  }));

  const libre = presupuestoLibre();
  const pendientes = paso.piezas.filter((id) => !estado.piezasColocadas.includes(id));
  const t = estado.torque;
  let html = '';
  if (rehacerPropuesto !== null) {
    html += `<div class="lectura"><strong>¿Rehacer desde «${PASOS[rehacerPropuesto].titulo}»?</strong><span>Se desarman ese paso y los siguientes. Tus elecciones quedan marcadas.</span>
      <div class="pie" style="border:0;padding:0;background:none"><button id="siRehacer" class="principal">Rehacer</button><button id="noRehacer">Cancelar</button></div></div>`;
  }
  html += `<h3>${paso.titulo}</h3><p class="instruccion">${paso.instruccion}</p>`;
  for (const e of paso.elecciones ?? []) {
    const elegido = e.opciones.find((o) => o.id === dec[e.id]);
    html += `<fieldset class="opciones" style="border:0;padding:0;margin:0"><legend class="etiqueta">${e.titulo}</legend>
      ${e.opciones.map((o) => {
        const extra = o.costo - (elegido?.costo ?? 0);
        const sinPlata = extra > libre;
        return `<label class="opcion"><input type="radio" name="${e.id}" value="${o.id}" ${dec[e.id] === o.id ? 'checked' : ''} ${sinPlata ? 'disabled' : ''}>
          <span><span class="nombre">${o.nombre}</span>${o.detalle ? `<br><span class="detalle">${o.detalle}</span>` : ''}</span>
          <span class="costo">${o.costo ? `$ ${plata(o.costo)}` : ''}</span></label>`;
      }).join('')}</fieldset>`;
  }
  for (const s of paso.deslizadores ?? []) {
    const v = Number(dec[s.id]);
    html += `<label><span class="etiqueta">${s.titulo}</span>
      <span class="valor" id="v-${s.id}">${s.paso < 1 ? fmt(v, 2) : v} ${s.unidad}</span>
      <input type="range" data-deslizador="${s.id}" min="${s.min}" max="${s.max}" step="${s.paso}" value="${v}"></label>
      <span class="ayuda-dato">${s.ayuda}</span>`;
  }
  if (pendientes.length) {
    html += `<button id="colocar" class="principal">Colocar ${pendientes.length > 1 ? 'piezas' : 'pieza'}</button>
      <span class="ayuda-dato">o hacé clic en la pieza resaltada en el banco.</span>`;
  }
  if (paso.torque && t) {
    const etiquetas = ['Atrás izquierda', 'Atrás derecha', 'Adelante izquierda', 'Adelante derecha'];
    const ubicacion = [2, 3, 0, 1]; // grilla vista desde arriba: fila de atrás arriba
    html += `<div><span class="etiqueta">Llave dinamométrica · objetivo ${paso.torque.objetivo} N·m</span></div>
      <div class="cruz">${ubicacion.map((i) => {
        const hecho = t.orden.indexOf(i);
        return `<button data-perno="${i}" class="${hecho >= 0 ? 'hecho' : i === pernoSeleccionado ? 'actual' : ''}" ${hecho >= 0 ? 'disabled' : ''}>
          ${hecho >= 0 ? `${fmt(t.valores[hecho], 1)} N·m` : etiquetas[i]}</button>`;
      }).join('')}</div>
      <div class="medidor" aria-hidden="true"><div class="zona" style="left:${(16 / 30) * 100}%;width:${(4 / 30) * 100}%"></div><div class="relleno" id="relleno"></div></div>
      <div class="valor" id="torque">${pernoSeleccionado === null ? 'Elegí un tornillo' : `${fmt(torqueActual)} N·m`}</div>
      <button id="apretar" ${pernoSeleccionado === null ? 'disabled' : ''}>Mantené para apretar (o barra espaciadora)</button>`;
  }
  $('#der').innerHTML = html;

  $('#siRehacer')?.addEventListener('click', () => rehacerDesde(rehacerPropuesto!));
  $('#noRehacer')?.addEventListener('click', () => { rehacerPropuesto = null; pintarArmado(); });
  $('#der').querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((r) => r.addEventListener('change', () => {
    dec[r.name] = r.value;
    guardar(estado);
    pintarArmado();
  }));
  $('#der').querySelectorAll<HTMLInputElement>('[data-deslizador]').forEach((r) => r.addEventListener('input', () => {
    const s = paso.deslizadores!.find((x) => x.id === r.dataset.deslizador)!;
    dec[s.id] = Number(r.value);
    $(`#v-${s.id}`).textContent = `${s.paso < 1 ? fmt(Number(r.value), 2) : r.value} ${s.unidad}`;
    guardar(estado);
  }));
  $('#colocar')?.addEventListener('click', async () => { for (const id of pendientes) await colocarPieza(id); });
  $('#der').querySelectorAll<HTMLButtonElement>('[data-perno]').forEach((b) => b.addEventListener('click', () => elegirPerno(Number(b.dataset.perno))));
  const apretar = $('#apretar');
  if (apretar) {
    apretar.addEventListener('pointerdown', (e) => { apretar.setPointerCapture(e.pointerId); empezarApriete(); });
    apretar.addEventListener('pointerup', terminarApriete);
    apretar.addEventListener('pointercancel', terminarApriete);
  }

  const ultimo = estado.paso === PASOS.length - 1;
  $('#pie').innerHTML = `
    <div class="grupo"><button id="aTaller">Volver al taller</button></div>
    <span class="ayuda">Presupuesto libre: $ ${plata(libre)} · arrastrá para girar el motor</span>
    <button class="principal" id="siguiente" ${pasoListo(paso) ? '' : 'disabled'}>${ultimo ? 'Llevar al banco de pruebas' : 'Siguiente paso'}</button>`;
  $('#aTaller').addEventListener('click', () => irA('taller'));
  $('#siguiente').addEventListener('click', () => {
    pernoSeleccionado = null;
    estado.paso++;
    guardar(estado);
    if (estado.paso >= PASOS.length) irA('banco');
    else { sincronizarPiezas(); pintarArmado(); }
  });
  $('#aviso3d').textContent = pendientes.length ? 'La pieza resaltada en ámbar espera su lugar.' : '';

  const teclas = (e: KeyboardEvent) => {
    if (e.code !== 'Space' || pernoSeleccionado === null) return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) empezarApriete();
    if (e.type === 'keyup') terminarApriete();
  };
  salirDelModo?.();
  window.addEventListener('keydown', teclas);
  window.addEventListener('keyup', teclas);
  salirDelModo = () => {
    window.removeEventListener('keydown', teclas);
    window.removeEventListener('keyup', teclas);
    detenerApriete();
  };
}

let marcoApriete = 0;
function empezarApriete(): void {
  if (pernoSeleccionado === null || marcoApriete) return;
  let antes = performance.now();
  const paso = () => {
    const ahora = performance.now();
    torqueActual = Math.min(30, torqueActual + ((ahora - antes) / 1000) * 7);
    antes = ahora;
    const relleno = document.getElementById('relleno');
    const texto = document.getElementById('torque');
    if (relleno) relleno.style.width = `${(torqueActual / 30) * 100}%`;
    if (texto) texto.textContent = `${fmt(torqueActual)} N·m`;
    marcoApriete = requestAnimationFrame(paso);
  };
  marcoApriete = requestAnimationFrame(paso);
}
function detenerApriete(): void {
  cancelAnimationFrame(marcoApriete);
  marcoApriete = 0;
}
function terminarApriete(): void {
  if (!marcoApriete) return;
  detenerApriete();
  if (pernoSeleccionado === null || !estado.torque || torqueActual < 1) return;
  estado.torque.orden.push(pernoSeleccionado);
  estado.torque.valores.push(Math.round(torqueActual * 10) / 10);
  pernoSeleccionado = null;
  torqueActual = 0;
  guardar(estado);
  actualizarPernos();
  pintarArmado();
}

/* ---------- Banco de pruebas ---------- */

function pintarBanco(): void {
  const motor = motorActual();
  let encendido = false;
  let roturaPendiente: number | undefined;
  $('#izq').innerHTML = `
    <h2>Banco de pruebas</h2>
    <div class="tacometro"><span class="rpm" id="rpm">0</span><span class="etiqueta">rpm</span><span class="corte" id="corte">CORTE</span></div>
    <div class="barra-rpm"><div id="barraRpm"></div></div>
    <div class="datos">
      <div><span class="etiqueta">Potencia</span><strong id="hp">0,0 HP</strong></div>
      <div><span class="etiqueta">Par</span><strong id="par">0,0 N·m</strong></div>
      <div><span class="etiqueta">Temperatura</span><strong id="temp">25 °C</strong></div>
      <div><span class="etiqueta">Ruido estimado</span><strong>${motor.ruidoDb} dB</strong></div>
    </div>
    <h2>Herramientas</h2>
    <button id="compresimetro">Medir compresión</button>
    <span class="ayuda-dato" id="compresion">Un motor sano marca unos ${Math.round(14.7 * Math.pow(motor.config.compresion, 1.1))} psi.</span>
    <span class="ayuda-dato">Escuchá en ralentí y bajo carga: tictac, golpes, chistidos o matraca delatan errores de armado.</span>`;
  $('#der').innerHTML = `
    <h2>Controles</h2>
    <button id="encender" class="principal">Encender motor</button>
    <button id="acelerador" disabled>Mantené para acelerar<br><span class="etiqueta">o tecla W / barra espaciadora</span></button>
    <label><span class="etiqueta">Carga del freno: <span id="vFreno">0 %</span></span><input id="freno" type="range" min="0" max="100" value="0"></label>
    <span class="ayuda-dato">Con carga, el motor trabaja como en marcha en vez de golpear el corte.</span>`;
  $('#pie').innerHTML = `
    <div class="grupo"><button id="aArmado">Volver al armado</button></div>
    <span class="ayuda">Arrastrá para girar · el motor vibra con las rpm</span>
    <button class="principal" id="aDino">Ir al dinamómetro</button>`;
  $('#aviso3d').textContent = '';

  const desuscribir = audio.escuchar((t: Telemetria) => {
    $('#rpm').textContent = Math.round(t.rpm).toLocaleString('es-AR');
    $('#barraRpm').style.width = `${Math.min(100, (t.rpm / 11000) * 100)}%`;
    $('#hp').textContent = `${fmt(Math.max(0, t.hp))} HP`;
    $('#par').textContent = `${fmt(Math.max(0, t.par))} N·m`;
    $('#temp').textContent = `${Math.round(t.temperatura)} °C`;
    $('#corte').style.visibility = t.corte ? 'visible' : 'hidden';
    escena?.vibracion(encendido ? t.rpm : 0);
  });

  const boton = $('#acelerador');
  const acelerar = (v: number) => { audio.acelerar(v); boton.classList.toggle('activo', v > 0); };
  boton.addEventListener('pointerdown', (e) => { boton.setPointerCapture(e.pointerId); acelerar(1); });
  boton.addEventListener('pointerup', () => acelerar(0));
  boton.addEventListener('pointercancel', () => acelerar(0));
  const teclas = (e: KeyboardEvent) => {
    if ((e.code !== 'KeyW' && e.code !== 'Space') || !encendido) return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) acelerar(1);
    if (e.type === 'keyup') acelerar(0);
  };
  window.addEventListener('keydown', teclas);
  window.addEventListener('keyup', teclas);

  $('#encender').addEventListener('click', async () => {
    try {
      await audio.activar();
    } catch (err) {
      alerta(`No se pudo iniciar el audio: ${(err as Error).message}`);
      return;
    }
    encendido = !encendido;
    if (encendido) {
      audio.configurar(motor.config, motor.defectos);
      audio.encender(true);
      if (motor.rotura) {
        roturaPendiente = window.setTimeout(() => {
          audio.encender(false);
          encendido = false;
          alerta(`¡Se rompió el motor! ${motor.rotura} Hay que rehacer la culata.`);
          $('#encender').textContent = 'Rehacer la culata';
          $('#encender').onclick = () => rehacerDesde(PASOS.findIndex((p) => p.id === 'leva'));
        }, 1600);
      }
    } else {
      audio.encender(false);
      escena?.vibracion(0);
    }
    $('#encender').textContent = encendido ? 'Apagar motor' : 'Encender motor';
    ($('#acelerador') as HTMLButtonElement).disabled = !encendido;
  });
  $('#freno').addEventListener('input', (e) => {
    const v = Number((e.target as HTMLInputElement).value);
    $('#vFreno').textContent = `${v} %`;
    audio.freno(v / 100);
  });
  $('#compresimetro').addEventListener('click', () => {
    const psi = 14.7 * Math.pow(motor.config.compresion, 1.1) * (1 - 0.45 * motor.defectos[D.FUGA_COMPRESION]);
    $('#compresion').textContent = `Compresímetro: ${Math.round(psi)} psi.`;
  });
  $('#aArmado').addEventListener('click', () => { estado.paso = PASOS.length - 1; guardar(estado); irA('armado'); });
  $('#aDino').addEventListener('click', async () => {
    try { await audio.activar(); } catch { /* el dinamómetro calcula igual sin sonido */ }
    if (motor.rotura) {
      alerta(`El motor no arranca bien: ${motor.rotura}`);
      return;
    }
    irA('dino');
  });

  salirDelModo = () => {
    desuscribir();
    window.removeEventListener('keydown', teclas);
    window.removeEventListener('keyup', teclas);
    window.clearTimeout(roturaPendiente);
    void audio.silenciar();
    escena?.vibracion(0);
    alerta(null);
  };
}

/* ---------- Dinamómetro ---------- */

function grafico(r: ResultadoDino | null, hasta: number, meta: number): string {
  const W = 300, H = 190, x0 = 30, x1 = 290, y0 = 170, y1 = 12;
  const X = (rpm: number) => x0 + ((rpm - 3000) / 7500) * (x1 - x0);
  const Yhp = (hp: number) => y0 - (hp / 16) * (y0 - y1);
  const Ypar = (par: number) => y0 - (par / 12) * (y0 - y1);
  const puntos = r ? r.curva.filter((p) => p.rpm <= hasta) : [];
  const linea = (f: (p: { hp: number; par: number }) => number) => puntos.map((p) => `${X(p.rpm).toFixed(1)},${f(p).toFixed(1)}`).join(' ');
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Curvas de potencia y par contra rpm">
    ${[0, 4, 8, 12, 16].map((v) => `<line x1="${x0}" x2="${x1}" y1="${Yhp(v)}" y2="${Yhp(v)}" stroke="#2E2924"/><text x="${x0 - 4}" y="${Yhp(v) + 4}" fill="#A89C8A" font-size="10" text-anchor="end">${v}</text>`).join('')}
    ${[4, 6, 8, 10].map((v) => `<text x="${X(v * 1000)}" y="${H - 4}" fill="#A89C8A" font-size="10" text-anchor="middle">${v} mil</text>`).join('')}
    <line x1="${x0}" x2="${x1}" y1="${Yhp(meta)}" y2="${Yhp(meta)}" stroke="#E5533D" stroke-dasharray="5 4"/>
    <text x="${x0 + 4}" y="${Yhp(meta) - 4}" fill="#E5533D" font-size="11">Meta ${fmt(meta)} HP</text>
    <polyline points="${linea((p) => Ypar(p.par))}" fill="none" stroke="#7FB3D1" stroke-width="2.5"/>
    <polyline points="${linea((p) => Yhp(p.hp))}" fill="none" stroke="#F0A030" stroke-width="3"/>
  </svg>`;
}

function pintarDino(): void {
  const motor = motorActual();
  const pedido = pedidoActual()!;
  let cancelado = false;
  let marco = 0;
  $('#izq').innerHTML = `
    <h2>Dinamómetro</h2>
    <p class="instruccion">Corrida a fondo de 3.000 rpm al corte, con el freno sosteniendo cada régimen.</p>
    <div class="lectura" id="lectura"><strong>Midiendo…</strong></div>`;
  $('#der').innerHTML = `
    <h2>Curvas</h2>
    <div id="grafico">${grafico(null, 0, pedido.hpMin)}</div>
    <div class="ayuda-dato"><span style="color:#F0A030">━</span> Potencia (HP) · <span style="color:#7FB3D1">━</span> Par (N·m, escala 0 a 12)</div>
    <div id="resultados"></div>`;
  $('#pie').innerHTML = `
    <div class="grupo"><button id="aBanco">Volver al banco</button><button id="repetir" disabled>Repetir corrida</button></div>
    <span class="ayuda" id="estadoDino">Corrida en curso…</span>
    <button class="principal" id="entregar" disabled>Entregar al cliente</button>`;
  $('#aviso3d').textContent = '';
  $('#aBanco').addEventListener('click', () => irA('banco'));
  $('#repetir').addEventListener('click', () => irA('dino'));

  if (audio.activo) {
    audio.configurar(motor.config, motor.defectos);
    audio.encender(true);
    audio.acelerar(1);
  }
  const rompeBiela = motor.defectos[D.GOLPE_BIELA] >= 0.7;
  void medirCurva(motor.config, motor.defectos).then((r) => {
    if (cancelado) return;
    const inicio = performance.now();
    const duracion = 4500;
    const avanzar = () => {
      const k = Math.min(1, (performance.now() - inicio) / duracion);
      const rpm = 3000 + k * 7500;
      audio.fijarRpm(rpm);
      escena?.vibracion(rpm);
      $('#grafico').innerHTML = grafico(r, rpm, pedido.hpMin);
      if (rompeBiela && rpm > 9300) {
        audio.encender(false);
        audio.fijarRpm(0);
        escena?.vibracion(0);
        alerta('¡Se rompió la biela a 9.300 rpm! El cojinete no aguantó. Hay que rehacer desde el cigüeñal.');
        $('#lectura').innerHTML = '<strong>Motor roto</strong><span>Un golpe que crece con las rpm termina así. Revisá la lubricación del cojinete y el nivel de aceite.</span>';
        $('#estadoDino').textContent = 'Corrida interrumpida';
        const b = $<HTMLButtonElement>('#entregar');
        b.disabled = false;
        b.textContent = 'Rehacer desde el cigüeñal';
        b.onclick = () => rehacerDesde(PASOS.findIndex((p) => p.id === 'ciguenal'));
        return;
      }
      if (k < 1) { marco = requestAnimationFrame(avanzar); return; }
      audio.fijarRpm(0);
      audio.acelerar(0);
      escena?.vibracion(0);
      mostrarResultados(r, motor, pedido);
    };
    marco = requestAnimationFrame(avanzar);
  });

  salirDelModo = () => {
    cancelado = true;
    cancelAnimationFrame(marco);
    void audio.silenciar();
    escena?.vibracion(0);
    alerta(null);
  };
}

function mostrarResultados(r: ResultadoDino, motor: MotorArmado, pedido: Pedido): void {
  const okHp = r.hpMax >= pedido.hpMin;
  const okDb = motor.ruidoDb <= pedido.dbMax;
  const okTemp = r.temperatura < 125;
  $('#resultados').innerHTML = `
    <div class="resultado"><span><span class="etiqueta">Potencia máxima</span><br><strong>${fmt(r.hpMax)} HP</strong> <span class="ayuda-dato">a ${plata(r.rpmHpMax)} rpm</span></span><span class="${okHp ? 'ok' : 'mal'}">${okHp ? '✓' : '✗'} ${fmt(pedido.hpMin)}</span></div>
    <div class="resultado"><span><span class="etiqueta">Par máximo</span><br><strong>${fmt(r.parMax)} N·m</strong> <span class="ayuda-dato">a ${plata(r.rpmParMax)} rpm</span></span></div>
    <div class="resultado"><span><span class="etiqueta">Ruido</span><br><strong>${motor.ruidoDb} dB</strong></span><span class="${okDb ? 'ok' : 'mal'}">${okDb ? '✓' : '✗'} hasta ${pedido.dbMax}</span></div>
    <div class="resultado"><span><span class="etiqueta">Temperatura en corrida larga</span><br><strong>${Math.round(r.temperatura)} °C</strong></span><span class="${okTemp ? 'ok' : 'mal'}">${okTemp ? 'Normal' : 'Alta'}</span></div>`;
  const pistas: string[] = [];
  const sano = 14.7 * Math.pow(motor.config.compresion, 1.1);
  if (r.compresion < sano * 0.9) pistas.push(`Compresión baja (${Math.round(r.compresion)} psi): revisá junta, tapa, aros y juego de válvulas.`);
  if (motor.defectos[D.MEZCLA_POBRE] > 0) pistas.push('La potencia se cae arriba de 7.000 rpm y el motor tironea: la mezcla está pobre.');
  if (motor.defectos[D.ENCENDIDO_ATRASADO] > 0) pistas.push('El escape sale muy caliente y la potencia no llega: encendido o distribución corridos.');
  if (!okTemp) pistas.push('La temperatura sube demasiado en la corrida larga.');
  if (!okHp && !pistas.length) pistas.push('El motor está sano, pero las piezas no dan la potencia que pide el cliente. Probá otra leva, otro escape o más compresión.');
  if (!okDb) pistas.push('El escape hace más ruido del que acepta el cliente.');
  $('#lectura').innerHTML = `<strong>Lectura del banco</strong>${pistas.length ? `<ul>${pistas.map((p) => `<li>${p}</li>`).join('')}</ul>` : '<span>Números en orden. Antes de entregar, escuchalo en el banco: hay fallas que solo se oyen.</span>'}`;
  $('#estadoDino').textContent = okHp && okDb ? 'Cumple el pedido' : 'Todavía no cumple el pedido';
  const entregar = $<HTMLButtonElement>('#entregar');
  entregar.disabled = !(okHp && okDb);
  entregar.onclick = () => entregarPedido(motor, pedido);
  $<HTMLButtonElement>('#repetir').disabled = false;
}

function entregarPedido(motor: MotorArmado, pedido: Pedido): void {
  const graves = new Map<number, string>();
  for (const c of motor.causas) if (motor.defectos[c.defecto] >= 0.3 && !graves.has(c.defecto)) graves.set(c.defecto, c.causa);
  const reclamos = [...graves.values()];
  const multa = Math.min(0.75, 0.25 * reclamos.length) * pedido.pago;
  const neto = pedido.pago - multa - motor.costo;
  estado.dinero += neto;
  estado.experiencia += Math.round(pedido.experiencia * (reclamos.length ? 0.5 : 1));
  if (!estado.completados.includes(pedido.id)) estado.completados.push(pedido.id);
  estado.historial.push({ pedido: pedido.titulo, pago: neto, nota: reclamos.length ? `${reclamos.length} reclamo(s)` : 'sin reclamos' });
  estado.pedidoActual = null;
  estado.paso = 0;
  estado.decisiones = {};
  estado.torque = null;
  estado.piezasColocadas = [];
  guardar(estado);
  ultimoResultado = {
    texto: `Cobraste $ ${plata(pedido.pago - multa)}${motor.costo ? ` y gastaste $ ${plata(motor.costo)} en piezas` : ''}`,
    reclamos: reclamos.map((r) => `${r}${multa ? ' (se descontó del pago)' : ''}`),
  };
  irA('taller');
}

actualizarBarra();
irA('taller');
