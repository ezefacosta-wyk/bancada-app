// Monocilíndrico de 125 cc construido con geometría procedural.
// Cada pieza es un grupo con su posición armada y la dirección desde la que llega.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface Pieza3D {
  id: string;
  grupo: THREE.Group;
  armada: THREE.Vector3;
  desde: THREE.Vector3; // desplazamiento cuando todavía no está colocada
}

function texturaCalor(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 4;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#5b3f7a');
  grad.addColorStop(0.12, '#8a5a3c');
  grad.addColorStop(0.3, '#b98a4e');
  grad.addColorStop(0.55, '#cfc6b6');
  grad.addColorStop(1, '#a8a196');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function materiales() {
  return {
    aluminio: new THREE.MeshStandardMaterial({ color: 0xa9a297, metalness: 0.85, roughness: 0.5 }),
    aluminioPulido: new THREE.MeshStandardMaterial({ color: 0xcdc7bd, metalness: 0.95, roughness: 0.25 }),
    acero: new THREE.MeshStandardMaterial({ color: 0xd6d2ca, metalness: 1, roughness: 0.28 }),
    fundicion: new THREE.MeshStandardMaterial({ color: 0x45403a, metalness: 0.55, roughness: 0.72 }),
    negro: new THREE.MeshStandardMaterial({ color: 0x1c1a17, metalness: 0.2, roughness: 0.65 }),
    goma: new THREE.MeshStandardMaterial({ color: 0x141210, metalness: 0, roughness: 0.9 }),
    ceramica: new THREE.MeshStandardMaterial({ color: 0xf1ece2, metalness: 0, roughness: 0.35 }),
    calor: new THREE.MeshStandardMaterial({ map: texturaCalor(), metalness: 0.9, roughness: 0.32 }),
    cromado: new THREE.MeshStandardMaterial({ color: 0xeeeae2, metalness: 1, roughness: 0.12 }),
  };
}

type Mat = ReturnType<typeof materiales>;

function malla(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function bancada(m: Mat): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-1.35, 0);
  s.lineTo(0.55, 0);
  s.quadraticCurveTo(0.95, 0, 1.25, -0.3);
  s.lineTo(1.85, -0.45);
  s.quadraticCurveTo(2.15, -0.55, 2.1, -0.95);
  s.lineTo(2.0, -1.35);
  s.quadraticCurveTo(1.9, -1.7, 1.45, -1.7);
  s.lineTo(-1.0, -1.7);
  s.quadraticCurveTo(-1.6, -1.7, -1.65, -1.1);
  s.lineTo(-1.62, -0.35);
  s.quadraticCurveTo(-1.6, 0, -1.35, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.0, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3, curveSegments: 16 });
  geo.translate(0, 0, -0.5);
  g.add(malla(geo, m.aluminio));
  // Tornillos del perímetro
  const geoTornillo = new THREE.CylinderGeometry(0.045, 0.045, 0.06, 6);
  geoTornillo.rotateX(Math.PI / 2);
  for (const [x, y] of [[-1.4, -0.3], [-1.45, -1.3], [-0.2, -1.6], [1.0, -1.6], [1.9, -1.1], [1.6, -0.55], [0.6, -0.12]]) {
    g.add(malla(geoTornillo, m.acero, x, y, 0.58));
  }
  // Tapón de aceite
  g.add(malla(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16).rotateX(Math.PI / 2), m.negro, -1.1, -1.35, 0.6));
  return g;
}

function ciguenal(m: Mat): THREE.Group {
  const g = new THREE.Group();
  const eje = new THREE.CylinderGeometry(0.09, 0.09, 1.7, 20).rotateX(Math.PI / 2);
  g.add(malla(eje, m.acero, 0, -0.75, 0));
  const disco = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 40).rotateX(Math.PI / 2);
  g.add(malla(disco, m.fundicion, 0, -0.75, 0.16));
  g.add(malla(disco, m.fundicion, 0, -0.75, -0.16));
  g.add(malla(new THREE.CylinderGeometry(0.08, 0.08, 0.32, 16).rotateX(Math.PI / 2), m.acero, 0, -0.5, 0));
  // Biela
  g.add(malla(new THREE.BoxGeometry(0.12, 0.9, 0.08), m.acero, 0, -0.02, 0));
  g.add(malla(new THREE.TorusGeometry(0.13, 0.05, 10, 24), m.acero, 0, -0.5, 0));
  return g;
}

function piston(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.34, 0.34, 0.42, 40), m.aluminioPulido, 0, 0.55, 0));
  for (const y of [0.7, 0.64, 0.58]) g.add(malla(new THREE.TorusGeometry(0.343, 0.012, 6, 40).rotateX(Math.PI / 2), m.fundicion, 0, y, 0));
  g.add(malla(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 16).rotateX(Math.PI / 2), m.acero, 0, 0.45, 0));
  return g;
}

function cilindro(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.44, 0.44, 1.1, 40), m.fundicion, 0, 0.55, 0));
  const aleta = new RoundedBoxGeometry(1.4, 0.055, 1.05, 2, 0.025);
  for (let i = 0; i < 9; i++) g.add(malla(aleta, m.aluminio, 0, 0.1 + i * 0.11, 0));
  // Túnel de la cadena
  g.add(malla(new RoundedBoxGeometry(0.32, 1.1, 0.3, 2, 0.06), m.aluminio, -0.62, 0.55, -0.32));
  return g;
}

function tapa(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new RoundedBoxGeometry(1.3, 0.44, 1.1, 3, 0.07), m.aluminio, 0, 1.32, 0));
  const aleta = new RoundedBoxGeometry(0.04, 0.38, 1.12, 1, 0.015);
  for (const x of [-0.5, -0.38, 0.38, 0.5]) g.add(malla(aleta, m.aluminio, x, 1.33, 0));
  // Toma de la bujía y puertos
  g.add(malla(new THREE.CylinderGeometry(0.16, 0.18, 0.2, 20).rotateZ(Math.PI / 2), m.aluminio, 0.7, 1.3, 0));
  g.add(malla(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 20).rotateZ(Math.PI / 2), m.aluminio, -0.72, 1.28, 0));
  // Tornillos de la tapa (para el apriete en cruz)
  const geoPerno = new THREE.CylinderGeometry(0.07, 0.07, 0.1, 6);
  const posiciones = [[-0.5, 0.4], [0.5, 0.4], [-0.5, -0.4], [0.5, -0.4]];
  posiciones.forEach(([x, z], i) => {
    const p = malla(geoPerno, m.acero.clone(), x, 1.59, z);
    p.name = `perno${i}`;
    g.add(p);
  });
  return g;
}

function leva(m: Mat): THREE.Group {
  const g = new THREE.Group();
  const corona = new THREE.CylinderGeometry(0.3, 0.3, 0.05, 32).rotateX(Math.PI / 2);
  g.add(malla(corona, m.acero, -0.62, 1.32, -0.5));
  const diente = new THREE.BoxGeometry(0.05, 0.06, 0.05);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const d = malla(diente, m.acero, -0.62 + Math.cos(a) * 0.32, 1.32 + Math.sin(a) * 0.32, -0.5);
    d.rotation.z = a;
    g.add(d);
  }
  g.add(malla(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8).rotateX(Math.PI / 2), m.negro, -0.62, 1.58, -0.47));
  // Cadena: lazo hasta el cigüeñal
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.92, 1.32, -0.5), new THREE.Vector3(-0.62, 1.64, -0.5), new THREE.Vector3(-0.32, 1.32, -0.5),
    new THREE.Vector3(-0.42, 0.2, -0.5), new THREE.Vector3(-0.62, -0.62, -0.5), new THREE.Vector3(-0.82, 0.2, -0.5),
  ], true);
  g.add(malla(new THREE.TubeGeometry(curva, 80, 0.03, 6, true), m.negro));
  return g;
}

function tapaValvulas(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new RoundedBoxGeometry(1.0, 0.24, 0.8, 3, 0.09), m.fundicion, 0, 1.66, 0));
  const geoT = new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6);
  g.add(malla(geoT, m.acero, -0.38, 1.8, 0));
  g.add(malla(geoT, m.acero, 0.38, 1.8, 0));
  return g;
}

function carburador(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 20).rotateZ(Math.PI / 2), m.goma, -0.92, 1.28, 0));
  g.add(malla(new RoundedBoxGeometry(0.42, 0.36, 0.34, 2, 0.05), m.aluminio, -1.25, 1.28, 0));
  g.add(malla(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 20), m.aluminio, -1.25, 1.55, 0));
  g.add(malla(new THREE.CylinderGeometry(0.16, 0.14, 0.2, 20), m.aluminio, -1.25, 1.0, 0));
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(-1.25, 1.66, 0), new THREE.Vector3(-1.2, 2.1, 0.1), new THREE.Vector3(-0.8, 2.4, 0.3)]);
  g.add(malla(new THREE.TubeGeometry(cable, 20, 0.022, 6), m.negro));
  return g;
}

function filtro(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.15, 0.17, 0.3, 20).rotateZ(Math.PI / 2), m.goma, -1.6, 1.28, 0));
  g.add(malla(new RoundedBoxGeometry(0.62, 0.7, 0.62, 3, 0.12), m.fundicion, -2.05, 1.28, 0));
  const reja = new THREE.BoxGeometry(0.4, 0.03, 0.02);
  for (let i = 0; i < 6; i++) g.add(malla(reja, m.negro, -2.05, 1.05 + i * 0.09, 0.32));
  return g;
}

function tapaLateral(m: Mat): THREE.Group {
  const g = new THREE.Group();
  const domo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const tapa = malla(domo, m.aluminioPulido, 0.1, -0.85, 0.57);
  tapa.scale.set(0.95, 0.68, 0.16);
  g.add(tapa);
  const geoT = new THREE.CylinderGeometry(0.04, 0.04, 0.05, 6).rotateX(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.add(malla(geoT, m.acero, 0.1 + Math.cos(a) * 0.85, -0.85 + Math.sin(a) * 0.6, 0.62));
  }
  return g;
}

function bujia(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6).rotateZ(Math.PI / 2), m.acero, 0.86, 1.3, 0));
  g.add(malla(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 16).rotateZ(Math.PI / 2), m.ceramica, 0.99, 1.3, 0));
  g.add(malla(new THREE.CylinderGeometry(0.08, 0.07, 0.22, 16).rotateZ(Math.PI / 2), m.goma, 1.14, 1.3, 0));
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(1.25, 1.3, 0), new THREE.Vector3(1.45, 1.5, 0.1), new THREE.Vector3(1.4, 2.2, 0.3)]);
  g.add(malla(new THREE.TubeGeometry(cable, 20, 0.035, 8), m.goma));
  return g;
}

function escape(m: Mat): THREE.Group {
  const g = new THREE.Group();
  const curva = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.78, 1.12, 0), new THREE.Vector3(1.25, 1.05, 0.08), new THREE.Vector3(1.55, 0.4, 0.2),
    new THREE.Vector3(1.62, -0.6, 0.38), new THREE.Vector3(1.25, -1.82, 0.5), new THREE.Vector3(0.2, -2.0, 0.62),
    new THREE.Vector3(-0.85, -1.78, 0.7),
  ]);
  g.add(malla(new THREE.TubeGeometry(curva, 120, 0.1, 16), m.calor));
  g.add(malla(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 6).rotateZ(Math.PI / 2), m.acero, 0.8, 1.12, 0));
  const silenciador = malla(new THREE.CylinderGeometry(0.3, 0.3, 1.7, 32).rotateZ(Math.PI / 2), m.cromado, -1.7, -1.62, 0.72);
  silenciador.rotation.y = 0.05;
  g.add(silenciador);
  g.add(malla(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 32).rotateZ(Math.PI / 2), m.fundicion, -2.55, -1.62, 0.72));
  g.add(malla(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16).rotateZ(Math.PI / 2), m.negro, -2.6, -1.62, 0.72));
  return g;
}

function transmision(m: Mat): THREE.Group {
  const g = new THREE.Group();
  g.add(malla(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 24).rotateX(Math.PI / 2), m.negro, -0.9, -1.15, -0.6));
  const diente = new THREE.BoxGeometry(0.05, 0.05, 0.08);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const d = malla(diente, m.negro, -0.9 + Math.cos(a) * 0.24, -1.15 + Math.sin(a) * 0.24, -0.6);
    d.rotation.z = a;
    g.add(d);
  }
  const tramo = new THREE.BoxGeometry(2.4, 0.05, 0.06);
  g.add(malla(tramo, m.fundicion, -2.1, -0.92, -0.6));
  g.add(malla(tramo, m.fundicion, -2.1, -1.38, -0.6));
  // Varilla de aceite
  g.add(malla(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), m.negro, 1.2, -0.25, 0.3));
  return g;
}

const CONSTRUCTORES: Record<string, (m: Mat) => THREE.Group> = {
  bancada, ciguenal, piston, cilindro, tapa, leva, tapaValvulas, carburador, filtro, tapaLateral, bujia, escape, transmision,
};

const DESDE: Record<string, [number, number, number]> = {
  bancada: [0, 2.5, 0], ciguenal: [0, 3, 0], piston: [0, 3, 0], cilindro: [0, 3.2, 0], tapa: [0, 2.6, 0],
  leva: [0, 0, -2.4], tapaValvulas: [0, 2.2, 0], carburador: [-2.2, 0.6, 0], filtro: [-2.4, 0.6, 0],
  tapaLateral: [0, 0, 2.8], bujia: [2.2, 0.4, 0], escape: [2.5, -0.4, 1.2], transmision: [0, -0.6, -2.4],
};

export function construirMotor(): { raiz: THREE.Group; piezas: Map<string, Pieza3D> } {
  const m = materiales();
  const raiz = new THREE.Group();
  const piezas = new Map<string, Pieza3D>();
  for (const [id, crear] of Object.entries(CONSTRUCTORES)) {
    const grupo = crear(m);
    grupo.name = id;
    // Materiales propios por pieza para poder resaltarla sin afectar al resto.
    grupo.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.name.startsWith('perno')) o.material = (o.material as THREE.Material).clone();
      o.userData.pieza = id;
    });
    const armada = new THREE.Vector3();
    const desde = new THREE.Vector3(...DESDE[id]);
    grupo.position.copy(armada).add(desde);
    grupo.visible = false;
    raiz.add(grupo);
    piezas.set(id, { id, grupo, armada, desde });
  }
  return { raiz, piezas };
}
