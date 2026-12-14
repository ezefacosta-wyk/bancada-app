// Secuencia de armado del monocilíndrico 4T de 125 cc y evaluación de las
// decisiones del jugador: qué motor sale (configuración) y qué defectos
// ocultos quedan por errores de armado o de calibración.

import type { ConfigMotor, Defectos } from '../audio/motor-audio';
import { CANTIDAD_DEFECTOS } from '../audio/motor-audio';

export const D = {
  FUGA_COMPRESION: 0,
  FUGA_ESCAPE: 1,
  JUEGO_VALVULAS: 2,
  GOLPE_BIELA: 3,
  MEZCLA_POBRE: 4,
  ENCENDIDO_ATRASADO: 5,
  DETONACION: 6,
  CADENA_FLOJA: 7,
} as const;

export const NOMBRE_DEFECTO = [
  'Fuga de compresión', 'Fuga en el escape', 'Juego de válvulas grande', 'Golpe de biela',
  'Mezcla pobre', 'Encendido atrasado', 'Detonación', 'Cadena de distribución floja',
];

export interface Opcion {
  id: string;
  nombre: string;
  detalle: string;
  costo: number;
}

export interface Eleccion {
  id: string;
  titulo: string;
  opciones: Opcion[];
}

export interface Deslizador {
  id: string;
  titulo: string;
  min: number;
  max: number;
  paso: number;
  unidad: string;
  inicial: number;
  ayuda: string;
}

export interface Paso {
  id: string;
  sistema: string;
  titulo: string;
  instruccion: string;
  piezas: string[];          // piezas 3D que se colocan en este paso
  elecciones?: Eleccion[];
  deslizadores?: Deslizador[];
  torque?: { tornillos: number; objetivo: number; tolerancia: number; orden: number[] };
}

export const PASOS: Paso[] = [
  {
    id: 'bancada', sistema: 'Bloque', titulo: 'Bancada',
    instruccion: 'Colocá el cárter en el soporte del banco. Es la base de todo el motor.',
    piezas: ['bancada'],
  },
  {
    id: 'ciguenal', sistema: 'Bloque', titulo: 'Cigüeñal y biela',
    instruccion: 'Elegí el cigüeñal y montalo con la biela. Lubricá el cojinete antes de cerrar.',
    piezas: ['ciguenal'],
    elecciones: [
      { id: 'ciguenal', titulo: 'Cigüeñal', opciones: [
        { id: 'c49', nombre: 'Carrera 49 mm', detalle: 'Original. Equilibrado entre par y vueltas.', costo: 0 },
        { id: 'c52', nombre: 'Carrera 52 mm', detalle: '+8 cc y más par abajo; sube menos de vueltas.', costo: 900 },
      ] },
      { id: 'lubricar', titulo: 'Cojinete de biela', opciones: [
        { id: 'si', nombre: 'Lubricar con aceite', detalle: 'Paso del manual.', costo: 0 },
        { id: 'no', nombre: 'Montar en seco', detalle: 'Ahorra un minuto.', costo: 0 },
      ] },
    ],
  },
  {
    id: 'piston', sistema: 'Bloque', titulo: 'Pistón y aros',
    instruccion: 'Elegí el pistón, orientá la flecha y colocá los aros con las aberturas desfasadas.',
    piezas: ['piston'],
    elecciones: [
      { id: 'piston', titulo: 'Pistón', opciones: [
        { id: 'p95', nombre: 'Compresión 9,5:1', detalle: 'Original. Tolera nafta común.', costo: 0 },
        { id: 'p11', nombre: 'Compresión 11:1', detalle: '+6 % de potencia. Riesgo de detonación.', costo: 1200 },
      ] },
      { id: 'flecha', titulo: 'Flecha de la cabeza del pistón', opciones: [
        { id: 'escape', nombre: 'Hacia el escape', detalle: '', costo: 0 },
        { id: 'admision', nombre: 'Hacia la admisión', detalle: '', costo: 0 },
      ] },
      { id: 'aros', titulo: 'Aberturas de los aros', opciones: [
        { id: 'desfasadas', nombre: 'Desfasadas 120°', detalle: '', costo: 0 },
        { id: 'alineadas', nombre: 'Alineadas', detalle: '', costo: 0 },
      ] },
    ],
  },
  {
    id: 'cilindro', sistema: 'Bloque', titulo: 'Cilindro',
    instruccion: 'Bajá el cilindro sobre el pistón, cerrando los aros con los dedos.',
    piezas: ['cilindro'],
  },
  {
    id: 'tapa', sistema: 'Culata', titulo: 'Tapa de cilindro',
    instruccion: 'Poné la junta y la tapa. Apretá los 4 tornillos en cruz (1 → 2 → 3 → 4) a 18 N·m.',
    piezas: ['tapa'],
    elecciones: [
      { id: 'junta', titulo: 'Junta de tapa', opciones: [
        { id: 'nueva', nombre: 'Junta nueva', detalle: '', costo: 150 },
        { id: 'usada', nombre: 'Reutilizar la vieja', detalle: 'Gratis.', costo: 0 },
      ] },
    ],
    torque: { tornillos: 4, objetivo: 18, tolerancia: 2, orden: [0, 3, 1, 2] },
  },
  {
    id: 'leva', sistema: 'Culata', titulo: 'Árbol de levas y cadena',
    instruccion: 'Elegí la leva, alineá las marcas con el cigüeñal y tensá la cadena.',
    piezas: ['leva'],
    elecciones: [
      { id: 'leva', titulo: 'Árbol de levas', opciones: [
        { id: 'calle', nombre: 'Calle', detalle: 'Par abajo, ralentí parejo. Pico a 7.500 rpm.', costo: 0 },
        { id: 's2', nombre: 'Deportivo S2', detalle: 'Pico a 8.700 rpm.', costo: 1100 },
        { id: 'comp', nombre: 'Competición', detalle: 'Pico a 9.800 rpm; ralentí áspero.', costo: 2400 },
      ] },
      { id: 'tensor', titulo: 'Tensor de cadena', opciones: [
        { id: 'tensado', nombre: 'Tensar y trabar', detalle: '', costo: 0 },
        { id: 'flojo', nombre: 'Dejar como vino', detalle: '', costo: 0 },
      ] },
    ],
    deslizadores: [
      { id: 'puesta', titulo: 'Puesta a punto (dientes respecto de la marca)', min: -2, max: 2, paso: 1, unidad: 'dientes', inicial: 1,
        ayuda: 'Girá hasta que la marca de la corona coincida con la de la tapa: 0 dientes.' },
    ],
  },
  {
    id: 'valvulas', sistema: 'Culata', titulo: 'Juego de válvulas',
    instruccion: 'Con el pistón arriba en compresión, medí con la galga y ajustá el juego.',
    piezas: [],
    deslizadores: [
      { id: 'juego', titulo: 'Juego medido con la galga', min: 0.02, max: 0.2, paso: 0.01, unidad: 'mm', inicial: 0.14,
        ayuda: 'Ficha técnica: 0,05 a 0,10 mm en frío.' },
    ],
  },
  {
    id: 'tapaValvulas', sistema: 'Culata', titulo: 'Tapa de válvulas',
    instruccion: 'Cerrá la culata con su junta.',
    piezas: ['tapaValvulas'],
  },
  {
    id: 'carburador', sistema: 'Admisión', titulo: 'Carburador y filtro',
    instruccion: 'Elegí el surtidor de alta según el escape que vas a usar y ajustá las abrazaderas.',
    piezas: ['carburador', 'filtro'],
    elecciones: [
      { id: 'surtidor', titulo: 'Surtidor de alta', opciones: [
        { id: 's95', nombre: 'N.º 95', detalle: 'Para escape original.', costo: 0 },
        { id: 's105', nombre: 'N.º 105', detalle: 'Para escape deportivo.', costo: 120 },
        { id: 's115', nombre: 'N.º 115', detalle: 'Para escape directo.', costo: 120 },
      ] },
      { id: 'abrazadera', titulo: 'Abrazaderas del fuelle', opciones: [
        { id: 'apretadas', nombre: 'Apretar', detalle: '', costo: 0 },
        { id: 'flojas', nombre: 'Dejar a mano', detalle: '', costo: 0 },
      ] },
    ],
  },
  {
    id: 'encendido', sistema: 'Encendido', titulo: 'Volante, encendido y bujía',
    instruccion: 'Montá el volante con la chaveta en su ranura, elegí la bujía y ponela al torque.',
    piezas: ['tapaLateral', 'bujia'],
    elecciones: [
      { id: 'volante', titulo: 'Volante de inercia', opciones: [
        { id: 'estandar', nombre: 'Estándar 0,9 kg', detalle: '', costo: 0 },
        { id: 'liviano', nombre: 'Liviano 0,6 kg', detalle: 'Sube rápido de vueltas; ralentí inestable.', costo: 700 },
        { id: 'pesado', nombre: 'Pesado 1,3 kg', detalle: 'Ralentí redondo; responde lento.', costo: 300 },
      ] },
      { id: 'chaveta', titulo: 'Chaveta del volante', opciones: [
        { id: 'ranura', nombre: 'En su ranura', detalle: '', costo: 0 },
        { id: 'corrida', nombre: 'Apretar sin revisar', detalle: '', costo: 0 },
      ] },
      { id: 'bujia', titulo: 'Bujía (grado térmico)', opciones: [
        { id: 'caliente', nombre: 'Caliente', detalle: 'Para uso tranquilo.', costo: 0 },
        { id: 'media', nombre: 'Media', detalle: 'Uso general.', costo: 0 },
        { id: 'fria', nombre: 'Fría (iridio)', detalle: 'Para alta compresión y altas rpm.', costo: 350 },
      ] },
    ],
  },
  {
    id: 'escape', sistema: 'Escape', titulo: 'Escape',
    instruccion: 'Elegí colector y silenciador. La junta del escape va nueva.',
    piezas: ['escape'],
    elecciones: [
      { id: 'colector', titulo: 'Colector', opciones: [
        { id: 'largo', nombre: 'Largo, 55 cm', detalle: 'Par en medio régimen.', costo: 0 },
        { id: 'corto', nombre: 'Corto, 40 cm', detalle: 'Corre el pico hacia arriba.', costo: 600 },
      ] },
      { id: 'silenciador', titulo: 'Silenciador', opciones: [
        { id: 'original', nombre: 'Original', detalle: 'Unos 86 dB.', costo: 0 },
        { id: 'deportivo', nombre: 'Deportivo', detalle: 'Unos 91 dB; +4 % de potencia.', costo: 800 },
        { id: 'directo', nombre: 'Directo', detalle: 'Unos 99 dB; +7 % de potencia.', costo: 1100 },
      ] },
      { id: 'juntaEscape', titulo: 'Junta del escape', opciones: [
        { id: 'nueva', nombre: 'Nueva', detalle: '', costo: 60 },
        { id: 'sin', nombre: 'Sin junta', detalle: '', costo: 0 },
      ] },
    ],
  },
  {
    id: 'aceite', sistema: 'Lubricación', titulo: 'Aceite',
    instruccion: 'Cargá aceite hasta la marca de la varilla.',
    piezas: ['transmision'],
    deslizadores: [
      { id: 'aceite', titulo: 'Aceite cargado', min: 0.6, max: 1.4, paso: 0.05, unidad: 'L', inicial: 0.7,
        ayuda: 'Capacidad: 1,0 L. La marca de la varilla va entre 0,95 y 1,05 L.' },
    ],
  },
];

export type Decisiones = Record<string, string | number>;

export interface ResultadoTorque {
  orden: number[];   // índices de tornillo en el orden apretado
  valores: number[]; // N·m de cada tornillo
}

export interface MotorArmado {
  config: ConfigMotor;
  defectos: Defectos;
  /** Explicación de cada defecto, para revelarla al diagnosticar o cuando vuelve el cliente. */
  causas: { defecto: number; causa: string }[];
  /** Error que rompe el motor al arrancar (válvulas contra el pistón). */
  rotura: string | null;
  costo: number;
  ruidoDb: number;
}

export function valorInicial(p: Paso): Decisiones {
  const d: Decisiones = {};
  p.elecciones?.forEach((e) => { d[e.id] = e.opciones[0].id; });
  p.deslizadores?.forEach((s) => { d[s.id] = s.inicial; });
  return d;
}

export function evaluar(dec: Decisiones, torque: ResultadoTorque | null): MotorArmado {
  const defectos: number[] = new Array(CANTIDAD_DEFECTOS).fill(0);
  const causas: { defecto: number; causa: string }[] = [];
  const sumar = (d: number, sev: number, causa: string) => {
    defectos[d] = Math.min(1, defectos[d] + sev);
    causas.push({ defecto: d, causa });
  };
  let costo = 0;
  for (const p of PASOS) for (const e of p.elecciones ?? []) {
    costo += e.opciones.find((o) => o.id === dec[e.id])?.costo ?? 0;
  }

  const carrera = dec.ciguenal === 'c52' ? 52 : 49;
  const cilindrada = Math.round((Math.PI / 4) * 5.7 * 5.7 * (carrera / 10));
  const compresion = dec.piston === 'p11' ? 11 : 9.5;
  let rpmPico = dec.leva === 'comp' ? 9800 : dec.leva === 's2' ? 8700 : 7500;
  if (dec.colector === 'corto') rpmPico += 400;
  if (carrera === 52) rpmPico -= 300;
  const silenciador = dec.silenciador === 'directo' ? 2 : dec.silenciador === 'deportivo' ? 1 : 0;
  const volante = dec.volante === 'liviano' ? 0.6 : dec.volante === 'pesado' ? 1.3 : 0.9;

  if (dec.lubricar === 'no') sumar(D.GOLPE_BIELA, 0.7, 'Cojinete de biela montado en seco');
  if (dec.flecha === 'admision') sumar(D.GOLPE_BIELA, 0.3, 'Pistón invertido: golpetea en frío');
  if (dec.aros === 'alineadas') sumar(D.FUGA_COMPRESION, 0.5, 'Aberturas de los aros alineadas');
  if (dec.junta === 'usada') sumar(D.FUGA_COMPRESION, 0.45, 'Junta de tapa reutilizada');

  if (torque) {
    // En cruz: los dos primeros forman una diagonal (0-3 o 1-2) y los dos últimos, la otra.
    const diagonal = (a: number, b: number) => a + b === 3;
    const o = torque.orden;
    const enCruz = o.length === 4 && diagonal(o[0], o[1]) && diagonal(o[2], o[3]);
    if (!enCruz) sumar(D.FUGA_COMPRESION, 0.25, 'Tapa apretada fuera del orden en cruz');
    const bajos = torque.valores.filter((v) => v < 16).length;
    const altos = torque.valores.filter((v) => v > 20).length;
    if (bajos) sumar(D.FUGA_COMPRESION, 0.15 * bajos, `${bajos} tornillo(s) de tapa por debajo de 16 N·m`);
    if (altos) sumar(D.FUGA_COMPRESION, 0.2 * altos, `${altos} tornillo(s) de tapa pasados de torque: rosca dañada`);
  } else {
    sumar(D.FUGA_COMPRESION, 0.8, 'Tapa sin apretar');
  }

  const puesta = Number(dec.puesta ?? 0);
  let rotura: string | null = null;
  if (Math.abs(puesta) >= 2) rotura = 'Árbol de levas corrido dos dientes: las válvulas chocaron contra el pistón.';
  else if (Math.abs(puesta) === 1) {
    rpmPico += puesta * 600;
    sumar(D.ENCENDIDO_ATRASADO, 0.35, `Árbol de levas corrido un diente ${puesta > 0 ? 'adelantado' : 'atrasado'}`);
  }
  if (dec.tensor === 'flojo') sumar(D.CADENA_FLOJA, 0.8, 'Tensor de cadena sin trabar');

  const juego = Number(dec.juego ?? 0.1);
  if (juego < 0.045) sumar(D.FUGA_COMPRESION, 0.3, `Juego de válvulas de ${juego.toFixed(2).replace(".", ",")} mm: la válvula no cierra del todo`);
  if (juego > 0.105) sumar(D.JUEGO_VALVULAS, Math.min(1, (juego - 0.1) * 12), `Juego de válvulas de ${juego.toFixed(2).replace(".", ",")} mm: tictac`);

  const surtidorIdeal = ['s95', 's105', 's115'][silenciador];
  const orden = ['s95', 's105', 's115'];
  const dif = orden.indexOf(String(dec.surtidor)) - orden.indexOf(surtidorIdeal);
  if (dif < 0) sumar(D.MEZCLA_POBRE, 0.5 * -dif, 'Surtidor de alta chico para el escape elegido');
  if (dec.abrazadera === 'flojas') sumar(D.MEZCLA_POBRE, 0.4, 'Toma falsa de aire en el fuelle');

  if (dec.chaveta === 'corrida') sumar(D.ENCENDIDO_ATRASADO, 0.9, 'Chaveta del volante corrida');
  if (compresion >= 11 && dec.bujia === 'caliente') sumar(D.DETONACION, 0.7, 'Bujía caliente con alta compresión');
  if (compresion >= 11 && dec.bujia === 'media') sumar(D.DETONACION, 0.35, 'Bujía media con alta compresión');
  if (compresion < 11 && dec.bujia === 'fria') sumar(D.ENCENDIDO_ATRASADO, 0.15, 'Bujía fría en motor de calle: se ensucia');

  if (dec.juntaEscape === 'sin') sumar(D.FUGA_ESCAPE, 0.9, 'Escape sin junta');

  const aceite = Number(dec.aceite ?? 1);
  if (aceite < 0.85) sumar(D.GOLPE_BIELA, 0.5, `Aceite bajo (${aceite.toFixed(2).replace(".", ",")} L)`);
  if (aceite > 1.15) sumar(D.FUGA_COMPRESION, 0.1, `Aceite de más (${aceite.toFixed(2).replace(".", ",")} L): hace espuma`);

  const ruidoDb = [86, 91, 99][silenciador] + (defectos[D.FUGA_ESCAPE] > 0 ? 3 : 0) + (cilindrada > 128 ? 1 : 0);

  return {
    config: { cilindrada, compresion, rpmPico, largoColector: dec.colector === 'corto' ? 0.4 : 0.55, silenciador, volante },
    defectos,
    causas,
    rotura,
    costo,
    ruidoDb,
  };
}
