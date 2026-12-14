// Estado del juego: dinero, nivel, pedido en curso y armado actual.
// Se guarda en el navegador; si el guardado no está disponible, se juega igual.

import type { Decisiones, ResultadoTorque } from './armado';

export interface Estado {
  dinero: number;
  experiencia: number;
  completados: string[];
  pedidoActual: string | null;
  paso: number;
  decisiones: Decisiones;
  torque: ResultadoTorque | null;
  piezasColocadas: string[];
  historial: { pedido: string; pago: number; nota: string }[];
}

const CLAVE = 'bancada.partida.v1';

export function estadoInicial(): Estado {
  return {
    dinero: 6000,
    experiencia: 0,
    completados: [],
    pedidoActual: null,
    paso: 0,
    decisiones: {},
    torque: null,
    piezasColocadas: [],
    historial: [],
  };
}

export function cargar(): Estado {
  try {
    const texto = localStorage.getItem(CLAVE);
    if (texto) return { ...estadoInicial(), ...JSON.parse(texto) };
  } catch {
    /* sin guardado disponible */
  }
  return estadoInicial();
}

export function guardar(e: Estado): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(e));
  } catch {
    /* sin guardado disponible */
  }
}

export function nivel(experiencia: number): number {
  return 1 + Math.floor(experiencia / 250);
}
