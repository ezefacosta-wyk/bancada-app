import { motores, piezas, fallas } from './game/datos';

// Punto de entrada provisorio: muestra que los datos cargan.
// La interfaz real (banco de armado, banco de pruebas, dinamómetro) se
// construye a partir de los diseños de /diseno.
const app = document.querySelector<HTMLDivElement>('#app');
if (app) {
  app.innerHTML = `
    <main style="font-family: system-ui, sans-serif; padding: 32px; background: #1A1714; color: #EDE6DA; min-height: 100vh">
      <h1 style="color: #F0A030">Bancada</h1>
      <p>${motores.length} motores · ${piezas.length} piezas · ${fallas.length} fallas posibles cargadas.</p>
    </main>`;
}
