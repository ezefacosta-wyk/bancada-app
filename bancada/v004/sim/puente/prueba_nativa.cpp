// Prueba nativa del sintetizador: escribe un WAV, mide la curva de
// potencia en el dinamómetro y cuánto tarda en generar audio.
// Uso: prueba_nativa salida.wav

#include <chrono>
#include <cstdio>
#include <cstdint>
#include <vector>

extern "C" {
void motor_iniciar(float);
void motor_configurar(float, float, float, float, int, float);
void motor_calidad(int);
void motor_encender(int);
void motor_acelerar(float);
float *motor_generar(int);
void motor_fijar_rpm(float);
float motor_rpm();
float motor_par();
float motor_potencia_hp();
}

static const int FS = 48000;

static void escribirWav(const char *ruta, const std::vector<float> &m) {
  FILE *f = std::fopen(ruta, "wb");
  if (!f) { std::perror(ruta); return; }
  uint32_t datos = (uint32_t)m.size() * 2, tam = 36 + datos;
  uint16_t pcm = 1, canales = 1, bits = 16, alineado = 2;
  uint32_t fmtTam = 16, fs = FS, bytesSeg = FS * 2;
  std::fwrite("RIFF", 1, 4, f); std::fwrite(&tam, 4, 1, f); std::fwrite("WAVEfmt ", 1, 8, f);
  std::fwrite(&fmtTam, 4, 1, f); std::fwrite(&pcm, 2, 1, f); std::fwrite(&canales, 2, 1, f);
  std::fwrite(&fs, 4, 1, f); std::fwrite(&bytesSeg, 4, 1, f); std::fwrite(&alineado, 2, 1, f);
  std::fwrite(&bits, 2, 1, f); std::fwrite("data", 1, 4, f); std::fwrite(&datos, 4, 1, f);
  for (float x : m) {
    int16_t v = (int16_t)(x * 30000.0f);
    std::fwrite(&v, 2, 1, f);
  }
  std::fclose(f);
}

// Guion: (segundo de inicio, acelerador)
struct Tramo { float desde, acel; };

int main(int argc, char **argv) {
  const char *ruta = argc > 1 ? argv[1] : "motor.wav";

  // 1) Escena de audio: arranque, ralentí, tres golpes de acelerador, a fondo hasta el corte.
  motor_iniciar(FS);
  motor_configurar(125, 9.5f, 8500, 0.55f, 1, 0.9f);
  motor_calidad(2);
  motor_encender(1);
  const Tramo guion[] = {{0, 0}, {3.0f, 0.45f}, {3.35f, 0}, {4.6f, 0.7f}, {5.0f, 0},
                         {6.3f, 1.0f}, {6.8f, 0}, {8.0f, 1.0f}, {11.5f, 0}, {14.0f, 0}};
  const float duracion = 14.0f;
  std::vector<float> audio;
  int bloques = (int)(duracion * FS / 128);
  size_t t = 0;
  float picoRpm = 0;
  for (int b = 0; b < bloques; b++) {
    float seg = (float)(b * 128) / FS;
    float acel = 0;
    for (const Tramo &tr : guion) if (seg >= tr.desde) acel = tr.acel;
    motor_acelerar(acel);
    float *s = motor_generar(128);
    audio.insert(audio.end(), s, s + 128);
    if (motor_rpm() > picoRpm) picoRpm = motor_rpm();
    if (b % (FS / 128 / 2) == 0) {
      std::printf("t=%5.1fs acel=%.2f rpm=%6.0f\n", seg, acel, motor_rpm());
    }
    t++;
  }
  escribirWav(ruta, audio);
  std::printf("WAV: %s (%.1f s), rpm máximas %.0f\n", ruta, duracion, picoRpm);

  // 2) Dinamómetro: a fondo, rpm sostenidas, se lee el par disponible.
  std::printf("\nrpm    par N·m   potencia HP\n");
  float mejorHp = 0, rpmMejor = 0;
  for (int r = 2000; r <= 10500; r += 500) {
    motor_iniciar(FS);
    motor_configurar(125, 9.5f, 8500, 0.55f, 1, 0.9f);
    motor_encender(1);
    motor_acelerar(1.0f);
    motor_fijar_rpm((float)r);
    for (int b = 0; b < FS / 128; b++) motor_generar(128);   // 1 s para estabilizar
    float par = motor_par(), hp = motor_potencia_hp();
    if (hp > mejorHp) { mejorHp = hp; rpmMejor = (float)r; }
    std::printf("%5d  %8.2f  %10.2f\n", r, par, hp);
  }
  std::printf("Potencia máxima: %.1f HP a %.0f rpm\n", mejorHp, rpmMejor);

  // 3) Rendimiento: cuánto tarda en generar 20 s de audio en cada calidad.
  std::printf("\ncalidad  tiempo para 20 s  carga de CPU\n");
  for (int q : {1, 2, 4, 8}) {
    motor_iniciar(FS);
    motor_configurar(125, 9.5f, 8500, 0.55f, 1, 0.9f);
    motor_calidad(q);
    motor_encender(1);
    motor_acelerar(0.8f);
    auto inicio = std::chrono::steady_clock::now();
    for (int b = 0; b < 20 * FS / 128; b++) motor_generar(128);
    double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - inicio).count();
    std::printf("%7d  %13.1f ms  %10.2f %%\n", q, ms, ms / 200.0);
  }
  return 0;
}
