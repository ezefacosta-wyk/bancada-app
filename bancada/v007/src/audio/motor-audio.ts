// Sonido del motor en vivo (AudioWorklet + WebAssembly) y cálculo de la
// curva del dinamómetro con una segunda instancia del mismo motor.

export interface ConfigMotor {
  cilindrada: number;
  compresion: number;
  rpmPico: number;
  largoColector: number;
  silenciador: number; // 0 original, 1 deportivo, 2 directo
  volante: number;     // kg
}

export interface Telemetria {
  rpm: number;
  par: number;
  hp: number;
  temperatura: number;
  corte: boolean;
  carga: number;
  compresion: number;
}

/** Severidad 0..1 de cada defecto, por índice (ver sim/README.md). */
export type Defectos = number[];

export const CANTIDAD_DEFECTOS = 8;

const base = import.meta.env.BASE_URL;
let bytesWasm: Promise<ArrayBuffer> | null = null;
function cargarWasm(): Promise<ArrayBuffer> {
  bytesWasm ??= fetch(`${base}audio/motor.wasm`).then((r) => {
    if (!r.ok) throw new Error(`No se pudo cargar motor.wasm (${r.status})`);
    return r.arrayBuffer();
  });
  return bytesWasm;
}

type Exportes = {
  memory: WebAssembly.Memory;
  _initialize(): void;
  motor_iniciar(fs: number): void;
  motor_configurar(cc: number, cr: number, pico: number, colector: number, sil: number, volante: number): void;
  motor_encender(si: number): void;
  motor_acelerar(v: number): void;
  motor_generar(n: number): number;
  motor_fijar_rpm(rpm: number): void;
  motor_defecto(tipo: number, sev: number): void;
  motor_par(): number;
  motor_potencia_hp(): number;
  motor_temperatura(): number;
  motor_compresion_psi(): number;
};

export class MotorAudio {
  private ctx: AudioContext | null = null;
  private nodo: AudioWorkletNode | null = null;
  private oyentes = new Set<(t: Telemetria) => void>();
  ultima: Telemetria = { rpm: 0, par: 0, hp: 0, temperatura: 25, corte: false, carga: 0, compresion: 0 };

  get activo(): boolean {
    return this.nodo !== null;
  }

  /** Debe llamarse desde un clic o una tecla (los navegadores lo exigen). */
  async activar(): Promise<void> {
    if (this.nodo) {
      await this.ctx?.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const [bytes] = await Promise.all([cargarWasm(), ctx.audioWorklet.addModule(`${base}audio/procesador-motor.js`)]);
    const nodo = new AudioWorkletNode(ctx, 'procesador-motor', {
      numberOfInputs: 0,
      outputChannelCount: [2],
      processorOptions: { wasm: bytes.slice(0) },
    });
    const volumen = ctx.createGain();
    volumen.gain.value = 0.8;
    nodo.connect(volumen).connect(ctx.destination);
    nodo.port.onmessage = (e: MessageEvent<Telemetria>) => {
      this.ultima = e.data;
      for (const f of this.oyentes) f(e.data);
    };
    this.ctx = ctx;
    this.nodo = nodo;
    await ctx.resume();
  }

  escuchar(f: (t: Telemetria) => void): () => void {
    this.oyentes.add(f);
    return () => this.oyentes.delete(f);
  }

  private enviar(tipo: string, valor?: unknown): void {
    this.nodo?.port.postMessage({ tipo, valor });
  }

  configurar(c: ConfigMotor, defectos: Defectos): void {
    this.enviar('piezas', c);
    this.enviar('limpiarDefectos');
    defectos.forEach((sev, id) => sev > 0 && this.enviar('defecto', { id, severidad: sev }));
  }

  encender(si: boolean): void { this.enviar('encender', si); }
  acelerar(v: number): void { this.enviar('acelerar', v); }
  freno(v: number): void { this.enviar('freno', v); }
  fijarRpm(rpm: number): void { this.enviar('fijarRpm', rpm); }

  async silenciar(): Promise<void> {
    this.encender(false);
    this.acelerar(0);
    this.freno(0);
    this.fijarRpm(0);
  }
}

export interface PuntoCurva {
  rpm: number;
  hp: number;
  par: number;
}

export interface ResultadoDino {
  curva: PuntoCurva[];
  hpMax: number;
  rpmHpMax: number;
  parMax: number;
  rpmParMax: number;
  temperatura: number;
  compresion: number;
}

/** Barrido a fondo con las rpm sostenidas, como un dinamómetro de freno. */
export async function medirCurva(c: ConfigMotor, defectos: Defectos): Promise<ResultadoDino> {
  const bytes = await cargarWasm();
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const m = instance.exports as unknown as Exportes;
  m._initialize();
  const fs = 48000;
  const curva: PuntoCurva[] = [];
  let temperatura = 25;
  for (let rpm = 3000; rpm <= 10500; rpm += 250) {
    m.motor_iniciar(fs);
    m.motor_configurar(c.cilindrada, c.compresion, c.rpmPico, c.largoColector, c.silenciador, c.volante);
    defectos.forEach((sev, id) => sev > 0 && m.motor_defecto(id, sev));
    m.motor_encender(1);
    m.motor_acelerar(1);
    m.motor_fijar_rpm(rpm);
    for (let b = 0; b < (fs * 0.12) / 128; b++) m.motor_generar(128);
    curva.push({ rpm, hp: Math.max(0, m.motor_potencia_hp()), par: Math.max(0, m.motor_par()) });
  }
  // Temperatura al final de una corrida larga a 9.000 rpm.
  m.motor_iniciar(fs);
  m.motor_configurar(c.cilindrada, c.compresion, c.rpmPico, c.largoColector, c.silenciador, c.volante);
  defectos.forEach((sev, id) => sev > 0 && m.motor_defecto(id, sev));
  m.motor_encender(1);
  m.motor_acelerar(1);
  m.motor_fijar_rpm(9000);
  for (let b = 0; b < (fs * 4) / 128; b++) m.motor_generar(128);
  temperatura = m.motor_temperatura();
  const compresion = m.motor_compresion_psi();

  const mejorHp = curva.reduce((a, p) => (p.hp > a.hp ? p : a), curva[0]);
  const mejorPar = curva.reduce((a, p) => (p.par > a.par ? p : a), curva[0]);
  return {
    curva,
    hpMax: mejorHp.hp,
    rpmHpMax: mejorHp.rpm,
    parMax: mejorPar.par,
    rpmParMax: mejorPar.rpm,
    temperatura,
    compresion,
  };
}
