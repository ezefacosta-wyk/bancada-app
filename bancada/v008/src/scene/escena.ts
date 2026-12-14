// Escena 3D del banco: luz de taller, reflejos metálicos, cámara orbital,
// colocación animada de piezas, selección con el puntero y vibración del motor.

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { construirMotor, type Pieza3D } from './modelo-motor';

export type EstadoPieza = 'oculta' | 'pendiente' | 'colocada';
export type EstadoPerno = 'normal' | 'actual' | 'hecho';
export type Calidad = 'alta' | 'media' | 'baja';

export interface Rendimiento {
  fps: number;
  placa: string;
  porSoftware: boolean;
}

const AMBAR = new THREE.Color(0xf0a030);
const VERDE = new THREE.Color(0x7fd18b);

export class Escena {
  private renderer: THREE.WebGLRenderer;
  private escena = new THREE.Scene();
  private camara: THREE.PerspectiveCamera;
  private controles: OrbitControls;
  private motor: THREE.Group;
  private piezas: Map<string, Pieza3D>;
  private estados = new Map<string, EstadoPieza>();
  private animaciones: { pieza: Pieza3D; t: number; resolver: () => void }[] = [];
  private raycaster = new THREE.Raycaster();
  private puntero = new THREE.Vector2();
  private inicioToque = { x: 0, y: 0 };
  private rpm = 0;
  private reloj = new THREE.Clock();
  private observador: ResizeObserver;
  private pernos: THREE.Mesh[] = [];
  private estadoPernos: EstadoPerno[] = ['normal', 'normal', 'normal', 'normal'];
  private luzClave: THREE.DirectionalLight | null = null;
  private calidadActual: Calidad = 'alta';
  private cuadros = 0;
  private inicioMedicion = performance.now();
  private fpsMedidos = 0;
  private sacudida = new THREE.Vector3();
  readonly placa: string = 'desconocida';
  onClickPieza: (id: string) => void = () => {};
  onClickPerno: (indice: number) => void = () => {};
  readonly disponible: boolean;

  constructor(private contenedor: HTMLElement) {
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      renderer = null;
    }
    this.disponible = renderer !== null;
    this.renderer = renderer ?? (null as unknown as THREE.WebGLRenderer);
    this.camara = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    const { raiz, piezas } = construirMotor();
    this.motor = raiz;
    this.piezas = piezas;
    this.observador = new ResizeObserver(() => this.redimensionar());
    if (!renderer) {
      this.controles = null as unknown as OrbitControls;
      contenedor.innerHTML = '<p class="sin3d">Tu navegador no tiene WebGL: el motor en 3D no se puede mostrar, pero el armado y el sonido funcionan igual.</p>';
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // Placa de video que usa el navegador (para diagnosticar si dibuja por software).
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    this.placa = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    contenedor.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.escena.background = new THREE.Color(0x1a1714);
    this.escena.fog = new THREE.Fog(0x1a1714, 14, 30);

    const clave = new THREE.DirectionalLight(0xfff1dc, 2.2);
    clave.position.set(4, 7, 5);
    clave.castShadow = true;
    clave.shadow.mapSize.set(1024, 1024);
    clave.shadow.camera.left = -5;
    clave.shadow.camera.right = 5;
    clave.shadow.camera.top = 5;
    clave.shadow.camera.bottom = -5;
    clave.shadow.bias = -0.0008;
    this.escena.add(clave);
    this.luzClave = clave;
    const relleno = new THREE.DirectionalLight(0xf0a030, 0.5);
    relleno.position.set(-5, 2, -3);
    this.escena.add(relleno);
    this.escena.add(new THREE.HemisphereLight(0xfff1dc, 0x2a241f, 0.45));

    // Mesa del banco
    const mesa = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.2, 0.2, 64),
      new THREE.MeshStandardMaterial({ color: 0x2b2621, metalness: 0.4, roughness: 0.8 }),
    );
    mesa.position.y = -2.35;
    mesa.receiveShadow = true;
    this.escena.add(mesa);
    const soporte = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 1.0), new THREE.MeshStandardMaterial({ color: 0xf0a030, metalness: 0.3, roughness: 0.6 }));
    soporte.position.set(0.2, -2.1, 0);
    soporte.receiveShadow = true;
    soporte.castShadow = true;
    this.escena.add(soporte);

    this.escena.add(this.motor);
    this.motor.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name.startsWith('perno')) this.pernos[Number(o.name.slice(5))] = o;
    });

    this.camara.position.set(5.2, 3.0, 7.4);
    this.controles = new OrbitControls(this.camara, renderer.domElement);
    this.controles.target.set(0, 0, 0);
    this.controles.enableDamping = true;
    this.controles.minDistance = 4;
    this.controles.maxDistance = 16;
    this.controles.maxPolarAngle = Math.PI * 0.55;
    this.controles.enablePan = false;

    const lienzo = renderer.domElement;
    lienzo.addEventListener('pointerdown', (e) => { this.inicioToque = { x: e.clientX, y: e.clientY }; });
    lienzo.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - this.inicioToque.x, e.clientY - this.inicioToque.y) < 6) this.elegir(e);
    });

    this.observador.observe(contenedor);
    this.redimensionar();
    renderer.setAnimationLoop(() => this.cuadro());
  }

  private redimensionar(): void {
    if (!this.disponible) return;
    const { clientWidth: w, clientHeight: h } = this.contenedor;
    if (w === 0 || h === 0) return;
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    // En pantallas verticales se abre el campo de visión para que el motor entre completo.
    this.camara.fov = w >= h ? 38 : Math.min(70, 38 / Math.pow(w / h, 0.75));
    this.camara.updateProjectionMatrix();
  }

  private elegir(e: PointerEvent): void {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.puntero, this.camara);
    const visibles: THREE.Object3D[] = [];
    this.motor.traverse((o) => { if (o instanceof THREE.Mesh && o.visible && this.visibleEnCadena(o)) visibles.push(o); });
    const hit = this.raycaster.intersectObjects(visibles, false)[0];
    if (!hit) return;
    const nombre = hit.object.name;
    if (nombre.startsWith('perno') && this.estados.get('tapa') === 'colocada') this.onClickPerno(Number(nombre.slice(5)));
    else this.onClickPieza(hit.object.userData.pieza as string);
  }

  private visibleEnCadena(o: THREE.Object3D): boolean {
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  estadoPieza(id: string, estado: EstadoPieza): void {
    const p = this.piezas.get(id);
    if (!p) return;
    this.estados.set(id, estado);
    p.grupo.visible = estado !== 'oculta';
    if (estado === 'colocada') p.grupo.position.copy(p.armada);
    if (estado === 'pendiente') p.grupo.position.copy(p.armada).add(p.desde);
    this.resaltar(p, 0);
  }

  /** Lleva la pieza a su lugar con una animación corta. */
  colocar(id: string): Promise<void> {
    const p = this.piezas.get(id);
    if (!p || !this.disponible) {
      if (p) this.estadoPieza(id, 'colocada');
      return Promise.resolve();
    }
    this.estados.set(id, 'colocada');
    p.grupo.visible = true;
    this.resaltar(p, 0);
    return new Promise((resolver) => this.animaciones.push({ pieza: p, t: 0, resolver }));
  }

  /** Un dibujo por software (sin placa de video) se reconoce por el nombre del renderizador. */
  get porSoftware(): boolean {
    return /swiftshader|llvmpipe|softpipe|software/i.test(this.placa);
  }

  /** Alta: sombras finas y resolución completa. Media: sombras más simples. Baja: sin sombras y resolución 1x. */
  calidad(nivel: Calidad): void {
    this.calidadActual = nivel;
    if (!this.disponible) return;
    const r = this.renderer;
    r.setPixelRatio(nivel === 'alta' ? Math.min(window.devicePixelRatio, 2) : nivel === 'media' ? Math.min(window.devicePixelRatio, 1.25) : 1);
    r.shadowMap.enabled = nivel !== 'baja';
    if (this.luzClave) {
      this.luzClave.castShadow = nivel !== 'baja';
      const tam = nivel === 'alta' ? 1024 : 512;
      this.luzClave.shadow.mapSize.set(tam, tam);
      this.luzClave.shadow.map?.dispose();
      this.luzClave.shadow.map = null;
    }
    this.escena.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
    });
    this.redimensionar();
  }

  rendimiento(): Rendimiento {
    return { fps: this.fpsMedidos, placa: this.placa, porSoftware: this.porSoftware };
  }

  get nivelCalidad(): Calidad {
    return this.calidadActual;
  }

  /** Pausa o reanuda el dibujado (por ejemplo, mientras se ve el taller). */
  activa(si: boolean): void {
    if (!this.disponible) return;
    this.reloj.getDelta();
    this.renderer.setAnimationLoop(si ? () => this.cuadro() : null);
  }

  pernosEstado(estados: EstadoPerno[]): void {
    this.estadoPernos = estados;
  }

  vibracion(rpm: number): void {
    this.rpm = rpm;
  }

  encuadre(modo: 'armado' | 'banco'): void {
    if (!this.disponible) return;
    if (modo === 'banco') this.camara.position.set(4.4, 2.2, 6.2);
    else this.camara.position.set(5.2, 3.0, 7.4);
    this.controles.target.set(0, 0, 0);
  }

  private resaltar(p: Pieza3D, intensidad: number): void {
    p.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.name.startsWith('perno')) {
        const mat = o.material as THREE.MeshStandardMaterial;
        mat.emissive.copy(AMBAR);
        mat.emissiveIntensity = intensidad;
      }
    });
  }

  private cuadro(): void {
    const dt = Math.min(this.reloj.getDelta(), 0.05);
    const t = this.reloj.elapsedTime;
    for (const a of [...this.animaciones]) {
      a.t = Math.min(1, a.t + dt / 0.7);
      const k = 1 - Math.pow(1 - a.t, 3);
      a.pieza.grupo.position.copy(a.pieza.armada).addScaledVector(a.pieza.desde, 1 - k);
      if (a.t >= 1) {
        this.animaciones.splice(this.animaciones.indexOf(a), 1);
        a.resolver();
      }
    }
    const pulso = 0.25 + 0.2 * Math.sin(t * 4);
    for (const [id, estado] of this.estados) {
      if (estado === 'pendiente') this.resaltar(this.piezas.get(id)!, pulso);
    }
    this.pernos.forEach((p, i) => {
      const mat = p.material as THREE.MeshStandardMaterial;
      const e = this.estadoPernos[i];
      mat.emissive.copy(e === 'hecho' ? VERDE : AMBAR);
      mat.emissiveIntensity = e === 'normal' ? 0 : e === 'hecho' ? 0.5 : 0.4 + 0.4 * Math.sin(t * 6);
    });
    // Vibración: un temblor suave cuya amplitud sigue a las rpm. No se dibuja a la
    // frecuencia de las explosiones (decenas por segundo), porque en una pantalla de
    // 60 Hz eso se ve como un salto entrecortado.
    const amp = this.rpm > 100 ? 0.003 + (this.rpm / 10000) * 0.009 : 0;
    const objetivo = new THREE.Vector3(
      (Math.sin(t * 37.1) + Math.sin(t * 23.3)) * 0.5 * amp,
      (Math.sin(t * 41.7 + 1) + Math.sin(t * 19.9)) * 0.5 * amp * 0.6,
      0,
    );
    this.sacudida.lerp(objetivo, Math.min(1, dt * 30));
    this.motor.position.copy(this.sacudida);
    this.controles.update();
    this.renderer.render(this.escena, this.camara);
    this.cuadros++;
    const ahora = performance.now();
    if (ahora - this.inicioMedicion >= 1000) {
      this.fpsMedidos = Math.round((this.cuadros * 1000) / (ahora - this.inicioMedicion));
      this.cuadros = 0;
      this.inicioMedicion = ahora;
    }
  }
}
