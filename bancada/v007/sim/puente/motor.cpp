// Sintetizador provisorio de un motor monocilíndrico de cuatro tiempos.
//
// No es engine-sim: es un modelo físico simplificado para probar la cadena
// completa (WebAssembly -> AudioWorklet -> controles -> telemetría) mientras
// engine-sim no está disponible. La interfaz en C (funciones motor_*) es la
// que después va a implementar el puente a engine-sim, para que el resto del
// juego no cambie.
//
// Modelo:
//  - Cigüeñal con inercia, fricción y un pulso de par por ciclo (720°).
//  - El llenado del cilindro depende del acelerador, de las rpm y de una
//    curva de eficiencia volumétrica con pico según el árbol de levas.
//  - El sonido nace en la apertura de la válvula de escape: un pulso de
//    presión proporcional a la carga entra en una guía de onda (el colector,
//    con su largo real) y sale por un filtro según el silenciador.
//
// Sin biblioteca estándar de C++ (solo <math.h>) para que el módulo de
// WebAssembly no necesite importar nada.

#include <math.h>

#define EXPORTAR extern "C" __attribute__((visibility("default")))

namespace {

const float PI = 3.14159265358979f;
const float CICLO = 4.0f * PI;          // 720 grados
const int MAX_RETARDO = 4096;
const int BLOQUE = 128;

// Defectos ocultos (fallas de armado o de exigencia) con efecto en el par y en el sonido.
enum Defecto {
  FUGA_COMPRESION = 0,   // tapa floja, junta reutilizada, aros mal puestos: menos potencia y soplido
  FUGA_ESCAPE = 1,       // junta de escape floja: chistido en cada pulso
  JUEGO_VALVULAS = 2,    // juego de válvulas grande: tictac
  GOLPE_BIELA = 3,       // cojinete de biela: golpe metálico que crece con las rpm
  MEZCLA_POBRE = 4,      // toma falsa o surtidor chico: cae la potencia arriba y sube la temperatura
  ENCENDIDO_ATRASADO = 5,// menos potencia, escape más caliente
  DETONACION = 6,        // cascabeleo a plena carga y pocas rpm
  CADENA_FLOJA = 7,      // matraca de la distribución, sobre todo en ralentí
  CANTIDAD_DEFECTOS = 8
};

struct Biquad {
  float b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
  void pasaBajos(float fc, float fs, float q) {
    float w = 2.0f * PI * fc / fs, c = cosf(w), s = sinf(w), al = s / (2.0f * q);
    float a0 = 1.0f + al;
    b0 = (1.0f - c) * 0.5f / a0; b1 = (1.0f - c) / a0; b2 = b0;
    a1 = -2.0f * c / a0; a2 = (1.0f - al) / a0;
  }
  void pasaAltos(float fc, float fs, float q) {
    float w = 2.0f * PI * fc / fs, c = cosf(w), s = sinf(w), al = s / (2.0f * q);
    float a0 = 1.0f + al;
    b0 = (1.0f + c) * 0.5f / a0; b1 = -(1.0f + c) / a0; b2 = b0;
    a1 = -2.0f * c / a0; a2 = (1.0f - al) / a0;
  }
  void pasaBanda(float fc, float fs, float q) {
    float w = 2.0f * PI * fc / fs, c = cosf(w), s = sinf(w), al = s / (2.0f * q);
    float a0 = 1.0f + al;
    b0 = al / a0; b1 = 0; b2 = -al / a0;
    a1 = -2.0f * c / a0; a2 = (1.0f - al) / a0;
  }
  float procesar(float x) {
    float y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return y;
  }
};

struct Motor {
  // Configuración (piezas)
  float fs = 48000.0f;
  float cilindradaM3 = 125e-6f;
  float compresion = 9.5f;
  float rpmPico = 8500.0f;        // del árbol de levas
  float largoColectorM = 0.55f;
  float inercia = 0.010f;         // kg m2, depende del volante
  float rpmCorte = 10500.0f;
  int silenciador = 1;            // 0 original, 1 deportivo, 2 directo
  int subpasos = 2;               // calidad de simulación

  // Estado mecánico
  float angulo = 0.0f;            // 0..720 grados, 0 = PMS de explosión
  float omega = 0.0f;             // rad/s
  float acelerador = 0.0f;
  float llenadoCiclo = 0.0f;
  bool encendido = false;
  float tiempoArranque = 0.0f;
  bool corteActivo = false;
  bool combustionCiclo = false;   // se decide una vez por ciclo: el corte salta explosiones enteras

  // Telemetría suavizada
  float parMedio = 0.0f;          // par disponible (gases menos fricción)
  float temperatura = 25.0f;
  float rpmFija = 0.0f;           // > 0: el freno del dinamómetro sostiene estas rpm
  float freno = 0.0f;             // 0..1: carga de un freno hidráulico (par proporcional a rpm^2)
  float defecto[CANTIDAD_DEFECTOS] = {};

  // Audio
  float envolvente = 0.0f, envRuido = 0.0f;
  float retardo[MAX_RETARDO] = {};
  int posRetardo = 0, largoRetardo = 100;
  float perdidaTubo = 0.0f;
  float camara[MAX_RETARDO] = {};
  int posCamara = 0, largoCamara = 30;
  Biquad silencio, salidaDC, admision;
  unsigned int semilla = 12345u;
  float clic = 0.0f;
  float ruidoGas = 0.0f;          // turbulencia filtrada (gases, ~1,5 kHz)
  float ruidoAire = 0.0f;         // ruido de admisión filtrado
  float envAdmision = 0.0f;       // solo suena durante la carrera de admisión
  // Sonidos de los defectos
  float eChistido = 0.0f, eSoplido = 0.0f, impGolpe = 0.0f, impPing = 0.0f, impCadena = 0.0f;
  Biquad bChistido, bGolpe, bPing, bCadena, bSoplido;
  float ganancia = 0.9f;

  float salida[BLOQUE] = {};

  float ruido() {
    semilla = semilla * 1664525u + 1013904223u;
    return ((semilla >> 9) & 0x7FFFFF) / 4194304.0f - 1.0f;
  }

  void configurarFiltros() {
    largoRetardo = (int)(2.0f * largoColectorM / 520.0f * fs);
    if (largoRetardo < 8) largoRetardo = 8;
    if (largoRetardo > MAX_RETARDO - 1) largoRetardo = MAX_RETARDO - 1;
    largoCamara = (int)(0.0009f * fs);
    float fc = silenciador == 0 ? 700.0f : silenciador == 1 ? 2200.0f : 6500.0f;
    ganancia = silenciador == 0 ? 0.55f : silenciador == 1 ? 0.85f : 1.0f;
    silencio.pasaBajos(fc, fs, 0.8f);
    salidaDC.pasaAltos(28.0f, fs, 0.7f);
    admision.pasaBanda(420.0f, fs, 1.2f);
    bChistido.pasaAltos(2600.0f, fs, 0.7f);
    bGolpe.pasaBanda(380.0f, fs, 9.0f);
    bPing.pasaBanda(6200.0f, fs, 14.0f);
    bCadena.pasaBanda(2400.0f, fs, 5.0f);
    bSoplido.pasaBanda(1500.0f, fs, 0.8f);
  }

  float rpm() const { return omega * 60.0f / (2.0f * PI); }

  // Par que el motor puede entregar a estas rpm con este acelerador
  // (lo que mediría un freno de dinamómetro).
  float parDisponible() const {
    if (!encendido) return 0.0f;
    float w = omega;
    float indicado = 1.2e6f * llenado() * cilindradaM3 / (4.0f * PI) * factorDefectos(rpm()) * eficienciaTermica();
    float friccion = 0.38f + 0.0006f * w + 1.15e-6f * w * w
                     + 1.6f * (1.0f - acelerador) * (w / 1047.0f);
    return indicado - friccion;
  }

  // Fracción del cilindro que se llena en este ciclo.
  float llenado() const {
    float r = rpm();
    float d = (r - rpmPico) / 4500.0f;
    float eficiencia = 0.55f + 0.42f * expf(-d * d);
    // El silenciador restringe la salida de gases: original -4 %, directo +3 %.
    eficiencia *= silenciador == 0 ? 0.96f : silenciador == 1 ? 1.0f : 1.03f;
    float paso = 0.012f + 0.988f * powf(acelerador, 1.5f);
    float limite = paso * 12000.0f / (r > 800.0f ? r : 800.0f);
    if (limite > 1.0f) limite = 1.0f;
    return eficiencia * limite;
  }

  // Más compresión, más trabajo por explosión (relativo al pistón original de 9,5:1).
  float eficienciaTermica() const { return powf(compresion / 9.5f, 0.35f); }

  // Cuánto par se pierde por los defectos a estas rpm.
  float factorDefectos(float r) const {
    float f = (1.0f - 0.22f * defecto[FUGA_COMPRESION]) * (1.0f - 0.18f * defecto[ENCENDIDO_ATRASADO]);
    if (r > 7000.0f) {
      float x = (r - 7000.0f) / 3000.0f;
      f *= 1.0f - 0.22f * defecto[MEZCLA_POBRE] * (x > 1.0f ? 1.0f : x);
    }
    return f;
  }

  // Un paso de integración mecánica; devuelve true si abrió la válvula de escape.
  bool pasoMecanico(float dt, float &pulsoEscape) {
    float r = rpm();
    float torque = 0.0f;
    float anguloRad = angulo;

    // Arranque: el motor de arranque empuja el primer segundo.
    if (encendido && tiempoArranque < 0.9f && r < 1400.0f) {
      torque += 7.0f;
      tiempoArranque += dt;
    }

    // Corte de encendido con histéresis; se aplica al empezar cada ciclo.
    if (r > rpmCorte) corteActivo = true;
    else if (r < rpmCorte - 300.0f) corteActivo = false;

    bool combustion = combustionCiclo;

    // Par de los gases: explosión (0..180), compresión (540..720).
    float compresionPar = 1.1f * compresion / 9.0f * (0.35f + 0.65f * llenadoCiclo);
    float indicado = 1.2e6f * llenadoCiclo * cilindradaM3 / (4.0f * PI) * factorDefectos(r) * eficienciaTermica();
    if (anguloRad < PI) {
      if (combustion) torque += (indicado * 4.0f * PI + compresionPar) * 0.5f * sinf(anguloRad);
    } else if (anguloRad > 3.0f * PI) {
      torque -= compresionPar * 0.5f * sinf(anguloRad - 3.0f * PI);
    }

    // Fricción y bombeo.
    float w = omega;
    float gases = torque;
    float friccion = 0.38f + 0.0006f * w + 1.15e-6f * w * w
                     + 1.6f * (1.0f - acelerador) * (w / 1047.0f);   // bombeo con la mariposa cerrada
    torque -= friccion;
    if (freno > 0.0f) { float q = r / 10000.0f; torque -= freno * 14.0f * q * q; }
    if (omega <= 0.0f && torque < 0.0f) torque = 0.0f;

    if (rpmFija > 0.0f) omega = rpmFija * 2.0f * PI / 60.0f;
    else omega += torque / inercia * dt;
    if (omega < 0.0f) omega = 0.0f;
    parMedio += ((gases - friccion) - parMedio) * (dt * 4.0f);

    float antes = angulo;
    angulo += omega * dt;
    // Eventos de los defectos según la posición del cigüeñal.
    if (antes < 2.0f * PI && angulo >= 2.0f * PI) {          // PMS de escape
      impGolpe += defecto[GOLPE_BIELA] * (0.15f + (r / 9000.0f) * (r / 9000.0f));
    }
    if (antes < 0.2f && angulo >= 0.2f && combustion) {      // inicio de la combustión
      impGolpe += defecto[GOLPE_BIELA] * (0.15f + (r / 9000.0f) * (r / 9000.0f)) * 1.3f;
      if (llenadoCiclo > 0.6f && r < 7500.0f) impPing += defecto[DETONACION] * (llenadoCiclo - 0.5f) * 2.0f;
    }
    if (antes >= 3.0f * PI || angulo >= 3.0f * PI) {          // compresión: escapa gas por la fuga
      eSoplido += (defecto[FUGA_COMPRESION] * (0.3f + llenadoCiclo) - eSoplido) * 0.002f;
    } else {
      eSoplido *= 0.9995f;
    }
    bool abrioEscape = false;
    const float ESCAPE = PI * 0.78f;          // apertura ~140 grados después del PMS
    if (antes < ESCAPE && angulo >= ESCAPE) {
      abrioEscape = combustion || llenadoCiclo > 0.0f;
      pulsoEscape = combustion ? (0.25f + 0.9f * llenadoCiclo) * (1.0f + 0.35f * defecto[ENCENDIDO_ATRASADO]) : 0.025f;
      eChistido += defecto[FUGA_ESCAPE] * pulsoEscape;
    }
    if (angulo >= CICLO) {
      angulo -= CICLO;
      // Nuevo ciclo: se fija el llenado con una pequeña variación entre ciclos.
      llenadoCiclo = llenado() * (1.0f + 0.03f * ruido());
      combustionCiclo = encendido && rpm() > 180.0f && !corteActivo;
      // Mezcla pobre: arriba de 7.000 rpm saltan explosiones sueltas (tironeo audible).
      if (combustionCiclo && defecto[MEZCLA_POBRE] > 0.0f && rpm() > 7000.0f && acelerador > 0.5f
          && (ruido() * 0.5f + 0.5f) < defecto[MEZCLA_POBRE] * 0.12f) {
        combustionCiclo = false;
      }
      clic = 0.5f * (1.0f + 5.0f * defecto[JUEGO_VALVULAS]);
    }

    // Telemetría.
    float calor = combustion ? llenadoCiclo * r / 9000.0f : 0.0f;
    calor *= 1.0f + 0.6f * defecto[MEZCLA_POBRE] + 0.5f * defecto[ENCENDIDO_ATRASADO]
                  + 0.3f * defecto[FUGA_COMPRESION] + 0.4f * freno;
    temperatura += ((25.0f + 95.0f * calor) - temperatura) * 0.00002f;
    return abrioEscape;
  }

  float muestra() {
    float dt = 1.0f / fs / subpasos;
    for (int i = 0; i < subpasos; i++) {
      float pulso = 0.0f;
      if (pasoMecanico(dt, pulso)) {
        envolvente += pulso;
        envRuido += pulso * 0.6f;
      }
    }

    // Excitación: pulso de presión con turbulencia filtrada (sin agudos de ruido blanco).
    ruidoGas += (ruido() - ruidoGas) * 0.18f;
    float exc = envolvente * (1.0f + 0.25f * ruidoGas) + envRuido * 0.3f * ruidoGas;
    envolvente *= 0.9645f;   // ~0,6 ms
    envRuido *= 0.975f;

    // Colector: guía de onda con reflexión invertida en el extremo abierto.
    int lectura = posRetardo - largoRetardo;
    if (lectura < 0) lectura += MAX_RETARDO;
    float vuelta = retardo[lectura];
    perdidaTubo += (vuelta - perdidaTubo) * 0.45f;
    float tubo = exc - 0.62f * perdidaTubo;
    retardo[posRetardo] = tubo;
    posRetardo = (posRetardo + 1) % MAX_RETARDO;

    // Silenciador: cámara corta y filtro según el tipo.
    int lc = posCamara - largoCamara;
    if (lc < 0) lc += MAX_RETARDO;
    float cam = tubo + 0.35f * camara[lc];
    camara[posCamara] = cam;
    posCamara = (posCamara + 1) % MAX_RETARDO;
    float escape = silencio.procesar(cam) * ganancia;

    // Admisión: solo durante la carrera de admisión (360..540 grados), grave y suave.
    bool admitiendo = angulo >= 2.0f * PI && angulo < 3.0f * PI;
    envAdmision += ((admitiendo ? llenadoCiclo : 0.0f) - envAdmision) * 0.01f;
    ruidoAire += (ruido() - ruidoAire) * 0.08f;
    float adm = admision.procesar(ruidoAire) * envAdmision * acelerador * 0.12f;
    float mec = clic * ruido() * 0.04f;
    clic *= 0.92f;

    // Defectos.
    float chist = bChistido.procesar(ruido()) * eChistido * 0.5f;
    eChistido *= 0.992f;
    float golpe = bGolpe.procesar(impGolpe) * 34.0f;
    impGolpe = 0.0f;
    float ping = bPing.procesar(impPing) * 7.0f;
    impPing = 0.0f;
    if (defecto[CADENA_FLOJA] > 0.0f) {
      float prob = defecto[CADENA_FLOJA] * (rpm() < 3000.0f ? 0.004f : 0.0015f);
      if ((ruido() * 0.5f + 0.5f) < prob) impCadena += 0.5f + 0.5f * ruido();
    }
    float cadena = bCadena.procesar(impCadena) * 3.0f;
    impCadena = 0.0f;
    float soplido = bSoplido.procesar(ruido()) * eSoplido * 0.22f;

    float y = salidaDC.procesar(escape + adm + mec + chist + golpe + ping + cadena + soplido) * 1.5f;
    return tanhf(y);
  }
};

Motor motor;

}  // namespace

EXPORTAR void motor_iniciar(float frecuenciaMuestreo) {
  motor = Motor();
  motor.fs = frecuenciaMuestreo;
  motor.configurarFiltros();
}

// Piezas: cilindrada (cc), compresión, rpm del pico del árbol de levas,
// largo del colector (m), tipo de silenciador, masa del volante (kg).
EXPORTAR void motor_configurar(float cilindradaCc, float compresion, float rpmPico,
                               float largoColectorM, int silenciador, float masaVolanteKg) {
  motor.cilindradaM3 = cilindradaCc * 1e-6f;
  motor.compresion = compresion;
  motor.rpmPico = rpmPico;
  motor.largoColectorM = largoColectorM;
  motor.silenciador = silenciador;
  motor.inercia = 0.004f + 0.0065f * masaVolanteKg;
  motor.configurarFiltros();
}

EXPORTAR void motor_calidad(int subpasos) { motor.subpasos = subpasos < 1 ? 1 : subpasos > 64 ? 64 : subpasos; }
EXPORTAR void motor_encender(int si) { motor.encendido = si != 0; motor.tiempoArranque = 0.0f; }
EXPORTAR void motor_acelerar(float valor) { motor.acelerador = valor < 0 ? 0 : valor > 1 ? 1 : valor; }

// Genera n muestras (hasta 128) en el búfer interno y devuelve su dirección.
EXPORTAR float *motor_generar(int n) {
  if (n > BLOQUE) n = BLOQUE;
  for (int i = 0; i < n; i++) motor.salida[i] = motor.muestra();
  return motor.salida;
}

// Dinamómetro: sostiene las rpm indicadas (0 = motor libre).
EXPORTAR void motor_fijar_rpm(float rpm) { motor.rpmFija = rpm; }

// Carga del freno del banco: 0 = sin carga, 1 = carga máxima.
EXPORTAR void motor_freno(float carga) { motor.freno = carga < 0 ? 0 : carga > 1 ? 1 : carga; }

// Defectos ocultos: tipo 0..7 (ver enum Defecto), severidad 0..1.
EXPORTAR void motor_defecto(int tipo, float severidad) {
  if (tipo < 0 || tipo >= CANTIDAD_DEFECTOS) return;
  motor.defecto[tipo] = severidad < 0 ? 0 : severidad > 1 ? 1 : severidad;
}
EXPORTAR void motor_limpiar_defectos() {
  for (int i = 0; i < CANTIDAD_DEFECTOS; i++) motor.defecto[i] = 0.0f;
}

// Lectura del compresímetro en arranque (psi).
EXPORTAR float motor_compresion_psi() {
  return 14.7f * powf(motor.compresion, 1.1f) * (1.0f - 0.45f * motor.defecto[FUGA_COMPRESION]);
}

EXPORTAR float motor_rpm() { return motor.rpm(); }
EXPORTAR float motor_par() { return motor.parDisponible(); }
EXPORTAR float motor_potencia_hp() { return motor.parDisponible() * motor.omega / 745.7f; }
EXPORTAR float motor_temperatura() { return motor.temperatura; }
EXPORTAR int motor_en_corte() { return motor.corteActivo ? 1 : 0; }
