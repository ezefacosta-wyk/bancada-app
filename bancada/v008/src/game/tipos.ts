// Tipos del modelo de juego. Los datos viven en /datos y se cargan como JSON.

export type Rareza = 'comun' | 'reforzada' | 'competicion' | 'prototipo';
export type Gravedad = 'leve' | 'media' | 'grave' | 'rotura';

export interface Motor {
  id: string;
  nombre: string;
  cilindrada_cc: number;
  cilindros: number;
  tiempos: 2 | 4;
  disposicion: string;
  caracter: string;
  desbloqueo_nivel: number;
}

export interface Ranura {
  id: string;
  nombre: string;
  parametros: string[];
}

export interface Pieza {
  id: string;
  nombre: string;
  ranura: string;
  marca: string;
  rareza: Rareza;
  efecto: string;
}

/** Una falla posible por un error de armado o de calibración. */
export interface Falla {
  id: string;
  sistema: string;
  pieza: string;
  armado: string;
  falla: string;
  sintoma: string;
  gravedad: Gravedad;
}

/** Falla causada por exigir el motor de más, aunque esté bien armado. */
export interface Exigencia {
  id: string;
  exigencia: string;
  falla: string;
  sintoma: string;
  gravedad: Gravedad;
}

/** Momento en que un defecto oculto se manifiesta. */
export type Momento = 'arranque' | 'banco-prolongado' | 'plena-carga' | 'cuarto-de-milla';

/** Defecto que el jugador dejó al armar; se revela según su momento. */
export interface DefectoOculto {
  fallaId: string;
  momento: Momento;
  revelado: boolean;
}
