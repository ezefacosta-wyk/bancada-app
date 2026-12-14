import motoresJson from '../../datos/motores.json';
import piezasJson from '../../datos/piezas.json';
import fallasJson from '../../datos/fallas.json';
import type { Exigencia, Falla, Motor, Pieza, Ranura } from './tipos';

export const motores = motoresJson.motores as Motor[];
export const ranuras = piezasJson.ranuras as Ranura[];
export const piezas = piezasJson.piezas as Pieza[];
export const fallas = fallasJson.fallas as Falla[];
export const exigencias = fallasJson.exigencias as Exigencia[];

export function fallasDe(sistema: string): Falla[] {
  return fallas.filter((f) => f.sistema === sistema);
}
