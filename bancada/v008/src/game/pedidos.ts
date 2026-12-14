// Pedidos de clientes para el monocilíndrico de 125 cc. Los mínimos se
// calibraron con el dinamómetro del juego: cada uno pide otra combinación.

export interface Pedido {
  id: string;
  cliente: string;
  titulo: string;
  descripcion: string;
  hpMin: number;
  dbMax: number;
  pago: number;
  experiencia: number;
}

export const PEDIDOS: Pedido[] = [
  {
    id: 'ciclomotor', cliente: 'Rosa, verdulería', titulo: 'Ciclomotor de reparto',
    descripcion: 'Que arranque siempre y no moleste a los vecinos a la mañana.',
    hpMin: 10, dbMax: 88, pago: 3000, experiencia: 100,
  },
  {
    id: 'reparto', cliente: 'Cadetería Rayo', titulo: 'Moto de reparto',
    descripcion: 'Un poco más de empuje para las subidas, sin pasarse de ruido.',
    hpMin: 11, dbMax: 95, pago: 4500, experiencia: 150,
  },
  {
    id: 'silenciosa', cliente: 'Martín, enfermero', titulo: 'Calle silenciosa',
    descripcion: 'Vuelve de guardia de madrugada: quiere andar bien y que no se escuche.',
    hpMin: 11.5, dbMax: 88, pago: 5500, experiencia: 200,
  },
  {
    id: 'cross', cliente: 'Lucía, enduro', titulo: 'Cross de fin de semana',
    descripcion: 'Para el circuito del domingo. Potencia arriba, el ruido no importa tanto.',
    hpMin: 12.8, dbMax: 100, pago: 7000, experiencia: 300,
  },
  {
    id: 'picada', cliente: 'El Tano', titulo: 'Picada de barrio',
    descripcion: 'Quiere el 125 más rápido de la zona. Paga bien si llega.',
    hpMin: 14, dbMax: 105, pago: 9500, experiencia: 450,
  },
];
