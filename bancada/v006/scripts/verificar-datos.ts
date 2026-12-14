// Verifica que los datos sean coherentes: ids únicos y referencias válidas.
import { motores, piezas, ranuras, fallas, exigencias } from '../src/game/datos';
import piezasJson from '../datos/piezas.json';

const errores: string[] = [];
const unicos = (nombre: string, ids: string[]) => {
  const vistos = new Set<string>();
  for (const id of ids) {
    if (vistos.has(id)) errores.push(`${nombre}: id repetido ${id}`);
    vistos.add(id);
  }
};
unicos('motores', motores.map((m) => m.id));
unicos('piezas', piezas.map((p) => p.id));
unicos('fallas', fallas.map((f) => f.id));
unicos('exigencias', exigencias.map((e) => e.id));

const ranurasValidas = new Set([...ranuras.map((r) => r.id), 'base']);
const marcas = new Set(piezasJson.marcas.map((m) => m.id));
for (const p of piezas) {
  if (!ranurasValidas.has(p.ranura)) errores.push(`pieza ${p.id}: ranura desconocida ${p.ranura}`);
  if (!marcas.has(p.marca)) errores.push(`pieza ${p.id}: marca desconocida ${p.marca}`);
}

if (errores.length) {
  console.error(errores.join('\n'));
  process.exit(1);
}
console.log(`OK: ${motores.length} motores, ${piezas.length} piezas, ${fallas.length} fallas, ${exigencias.length} exigencias.`);
