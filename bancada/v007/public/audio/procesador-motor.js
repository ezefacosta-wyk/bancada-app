// AudioWorklet del juego: ejecuta el motor compilado a WebAssembly.
// Recibe los bytes del .wasm en processorOptions y controla el motor por mensajes.

class ProcesadorMotor extends AudioWorkletProcessor {
  constructor(opciones) {
    super();
    const modulo = new WebAssembly.Module(opciones.processorOptions.wasm);
    this.m = new WebAssembly.Instance(modulo, {}).exports;
    this.m._initialize();
    this.m.motor_iniciar(sampleRate);
    this.m.motor_configurar(125, 9.5, 8500, 0.55, 1, 0.9);
    this.bloques = 0;
    this.msAcumulados = 0;
    this.bloquesMedidos = 0;
    this.carga = 0;
    this.port.onmessage = (e) => this.mensaje(e.data);
  }

  mensaje(d) {
    const m = this.m;
    if (d.tipo === 'encender') m.motor_encender(d.valor ? 1 : 0);
    else if (d.tipo === 'acelerar') m.motor_acelerar(d.valor);
    else if (d.tipo === 'calidad') m.motor_calidad(d.valor);
    else if (d.tipo === 'freno') m.motor_freno(d.valor);
    else if (d.tipo === 'defecto') m.motor_defecto(d.valor.id, d.valor.severidad);
    else if (d.tipo === 'limpiarDefectos') m.motor_limpiar_defectos();
    else if (d.tipo === 'fijarRpm') m.motor_fijar_rpm(d.valor);
    else if (d.tipo === 'piezas') {
      const p = d.valor;
      m.motor_configurar(p.cilindrada, p.compresion, p.rpmPico, p.largoColector, p.silenciador, p.volante);
    }
  }

  process(_entradas, salidas) {
    const t0 = Date.now();
    const canales = salidas[0];
    const n = canales[0].length;
    const ptr = this.m.motor_generar(n);
    const muestras = new Float32Array(this.m.memory.buffer, ptr, n);
    for (const canal of canales) canal.set(muestras);

    // Carga de CPU: tiempo usado contra el tiempo disponible, cada ~0,5 s.
    this.msAcumulados += Date.now() - t0;
    this.bloquesMedidos++;
    if (this.bloquesMedidos * n >= sampleRate / 2) {
      const presupuestoMs = (this.bloquesMedidos * n / sampleRate) * 1000;
      this.carga = (this.msAcumulados / presupuestoMs) * 100;
      this.msAcumulados = 0;
      this.bloquesMedidos = 0;
    }

    if (++this.bloques % 16 === 0) {
      const m = this.m;
      this.port.postMessage({
        rpm: m.motor_rpm(), par: m.motor_par(), hp: m.motor_potencia_hp(),
        temperatura: m.motor_temperatura(), corte: m.motor_en_corte() === 1, carga: this.carga,
        compresion: m.motor_compresion_psi(),
      });
    }
    return true;
  }
}

registerProcessor('procesador-motor', ProcesadorMotor);
