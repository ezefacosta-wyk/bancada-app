#!/usr/bin/env python3
"""versionar.py - Versionado de proyectos por carpetas (delta inverso).

Estructura:
  <proyecto>/
    .versiones/manifest.json   historial y hashes de cada version
    .versiones/ignorar.txt     patrones que no se versionan (uno por linea)
    .versiones/versionar.py    copia de este script
    v001/  v002/  ...  vNNN/   la ultima version cerrada esta COMPLETA;
                               las anteriores guardan solo los archivos que
                               cambiaron (o se borraron) en la version siguiente.
    vXXX/_CAMBIOS.md           que se modifico y en que archivo

Comandos:
  iniciar   RUTA [-m DESC]            crea el proyecto (si RUTA tiene archivos, pasan a v001)
  nueva     RUTA -m DESC              abre la version siguiente (copia de la actual)
  estado    RUTA                      version abierta y cambios pendientes
  cerrar    RUTA [-m DESC] [--nota ARCHIVO=TEXTO ...] [--forzar]
  descartar RUTA                      elimina la version abierta
  historial RUTA                      una linea por version
  ubicar    RUTA VERSION ARCHIVO      ruta fisica del archivo en esa version
  reconstruir RUTA VERSION DESTINO    arma una copia completa de una version

Solo usa la biblioteca estandar. Funciona en Linux, macOS y Windows.
"""
import argparse
import difflib
import fnmatch
import hashlib
import json
import os
import shutil
import sys
from datetime import datetime
from pathlib import Path

META = ".versiones"
CAMBIOS = "_CAMBIOS.md"
PREFIJO = "v"
DIGITOS = 3
IGNORAR_DEFECTO = [
    ".git", "node_modules", "__pycache__", "*.pyc", ".DS_Store", "Thumbs.db",
    ".venv", "venv", "build", "dist", ".dart_tool", ".gradle", ".idea",
]
MAX_DIFF = 2 * 1024 * 1024


def err(msg):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def ahora():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def vid(n):
    return f"{PREFIJO}{n:0{DIGITOS}d}"


# ---------- manifiesto ----------
def cargar(raiz):
    p = raiz / META / "manifest.json"
    if not p.exists():
        err(f"{raiz} no es un proyecto versionado. Usa: iniciar {raiz}")
    return json.loads(p.read_text(encoding="utf-8"))


def guardar(raiz, m):
    p = raiz / META / "manifest.json"
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(m, indent=1, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, p)


def patrones(raiz):
    pats = list(IGNORAR_DEFECTO)
    f = raiz / META / "ignorar.txt"
    if f.exists():
        for l in f.read_text(encoding="utf-8").splitlines():
            l = l.strip()
            if l and not l.startswith("#"):
                pats.append(l.rstrip("/"))
    return pats


def ignorado(rel, pats):
    partes = rel.split("/")
    for pat in pats:
        if "/" in pat:
            if fnmatch.fnmatch(rel, pat) or rel.startswith(pat + "/"):
                return True
        elif any(fnmatch.fnmatch(p, pat) for p in partes):
            return True
    return False


# ---------- archivos ----------
def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def recorrer(carpeta, pats):
    """Devuelve {rel: Path} de archivos versionables."""
    res = {}
    for dp, dns, fns in os.walk(carpeta):
        rd = Path(dp).relative_to(carpeta).as_posix()
        rd = "" if rd == "." else rd
        dns[:] = [d for d in dns if not ignorado(f"{rd}/{d}".lstrip("/"), pats)]
        for fn in fns:
            rel = f"{rd}/{fn}".lstrip("/")
            if rel == CAMBIOS or ignorado(rel, pats):
                continue
            res[rel] = Path(dp) / fn
    return res


def hashes(carpeta, pats):
    return {r: sha(p) for r, p in recorrer(carpeta, pats).items()}


def ignorados_top(carpeta, pats):
    """Elementos ignorados (no versionados) en cualquier nivel: rutas relativas."""
    res = []
    for dp, dns, fns in os.walk(carpeta):
        rd = Path(dp).relative_to(carpeta).as_posix()
        rd = "" if rd == "." else rd
        keep = []
        for d in dns:
            rel = f"{rd}/{d}".lstrip("/")
            (res.append(rel) if ignorado(rel, pats) else keep.append(d))
        dns[:] = keep
        for fn in fns:
            rel = f"{rd}/{fn}".lstrip("/")
            if rel != CAMBIOS and ignorado(rel, pats):
                res.append(rel)
    return res


def mover_ignorados(origen, destino, pats):
    for rel in ignorados_top(origen, pats):
        d = destino / rel
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(origen / rel), str(d))


def limpiar_vacias(carpeta):
    for dp, dns, fns in os.walk(carpeta, topdown=False):
        if Path(dp) != carpeta and not os.listdir(dp):
            os.rmdir(dp)


def lineas(a, b):
    """(+agregadas, -quitadas) o None si es binario / muy grande."""
    try:
        if a.stat().st_size > MAX_DIFF or b.stat().st_size > MAX_DIFF:
            return None
        ra, rb = a.read_bytes(), b.read_bytes()
        if b"\0" in ra[:8192] or b"\0" in rb[:8192]:
            return None
        la = ra.decode("utf-8", "replace").splitlines()
        lb = rb.decode("utf-8", "replace").splitlines()
    except OSError:
        return None
    mas = menos = 0
    for l in difflib.unified_diff(la, lb, n=0, lineterm=""):
        if l.startswith("+") and not l.startswith("+++"):
            mas += 1
        elif l.startswith("-") and not l.startswith("---"):
            menos += 1
    return mas, menos


def abierta(m):
    v = m["versiones"]
    return v[-1] if v and v[-1]["estado"] == "abierta" else None


def ultima_cerrada(m):
    for v in reversed(m["versiones"]):
        if v["estado"] == "cerrada":
            return v
    return None


def comparar(prev, nuevo):
    ag = sorted(r for r in nuevo if r not in prev)
    bo = sorted(r for r in prev if r not in nuevo)
    mo = sorted(r for r in nuevo if r in prev and prev[r] != nuevo[r])
    ig = sorted(r for r in nuevo if r in prev and prev[r] == nuevo[r])
    return ag, mo, bo, ig


# ---------- comandos ----------
def c_iniciar(a):
    raiz = Path(a.ruta).expanduser().resolve()
    if (raiz / META / "manifest.json").exists():
        err(f"{raiz} ya esta versionado.")
    raiz.mkdir(parents=True, exist_ok=True)
    (raiz / META).mkdir(exist_ok=True)
    ign = raiz / META / "ignorar.txt"
    if not ign.exists():
        ign.write_text("# Un patron por linea (ademas de los de fabrica: "
                       + ", ".join(IGNORAR_DEFECTO) + ")\n", encoding="utf-8")
    try:
        shutil.copy2(__file__, raiz / META / "versionar.py")
    except OSError:
        pass
    v1 = raiz / vid(1)
    v1.mkdir(exist_ok=True)
    existentes = [p for p in raiz.iterdir() if p.name not in (META, v1.name)]
    for p in existentes:
        shutil.move(str(p), str(v1 / p.name))
    m = {"formato": 1, "proyecto": raiz.name, "versiones": [
        {"id": vid(1), "fecha": ahora(), "descripcion": a.m or "Version inicial",
         "estado": "abierta"}]}
    guardar(raiz, m)
    if existentes:
        a.nota, a.forzar = [], True
        c_cerrar(a)
    else:
        print(f"OK proyecto creado. Trabaja en: {v1}")
        print("Al terminar: cerrar")


def c_nueva(a):
    raiz = Path(a.ruta).expanduser().resolve()
    m = cargar(raiz)
    if abierta(m):
        err(f"ya hay una version abierta: {abierta(m)['id']}. Cerrala o descartala.")
    prev = m["versiones"][-1]
    n = len(m["versiones"]) + 1
    dst = raiz / vid(n)
    if dst.exists():
        err(f"{dst} ya existe.")
    pats = patrones(raiz)
    src = raiz / prev["id"]
    shutil.copytree(src, dst, ignore=lambda d, names: [
        x for x in names
        if (Path(d) == src and x == CAMBIOS)
        or ignorado((Path(d) / x).relative_to(src).as_posix(), pats)])
    mover_ignorados(src, dst, pats)  # node_modules, .git, etc: se mueven, no se copian
    m["versiones"].append({"id": vid(n), "fecha": ahora(),
                           "descripcion": a.m or "", "estado": "abierta"})
    guardar(raiz, m)
    print(f"OK {vid(n)} abierta. Edita solo en: {dst}")


def c_estado(a):
    raiz = Path(a.ruta).expanduser().resolve()
    m = cargar(raiz)
    ab = abierta(m)
    uc = ultima_cerrada(m)
    print(f"proyecto: {m['proyecto']} | versiones: {len(m['versiones'])} | "
          f"ultima cerrada: {uc['id'] if uc else '-'}")
    if not ab:
        print("sin version abierta. Para cambiar algo: nueva -m \"...\"")
        return
    print(f"ABIERTA: {ab['id']} -> {raiz / ab['id']}")
    nuevo = hashes(raiz / ab["id"], patrones(raiz))
    ag, mo, bo, _ = comparar(uc["archivos"] if uc else {}, nuevo)
    if not (ag or mo or bo):
        print("sin cambios pendientes")
    for t, l in (("+", ag), ("M", mo), ("-", bo)):
        for r in l:
            print(f"  {t} {r}")


def c_cerrar(a):
    raiz = Path(a.ruta).expanduser().resolve()
    m = cargar(raiz)
    ab = abierta(m)
    if not ab:
        err("no hay version abierta.")
    if a.m:
        ab["descripcion"] = a.m
    pats = patrones(raiz)
    carpeta = raiz / ab["id"]
    nuevo = hashes(carpeta, pats)
    uc = ultima_cerrada(m)
    prev = uc["archivos"] if uc else {}
    ag, mo, bo, ig = comparar(prev, nuevo)
    if uc and not (ag or mo or bo) and not a.forzar:
        err("no hay cambios respecto de " + uc["id"] + ". Usa descartar, o --forzar.")

    notas = {}
    for n in a.nota or []:
        if "=" in n:
            k, v = n.split("=", 1)
            notas[k.strip().replace("\\", "/")] = v.strip()

    detalle = {}
    if uc:
        pc = raiz / uc["id"]
        for r in mo:
            d = lineas(pc / r, carpeta / r)
            detalle[r] = f"+{d[0]} / -{d[1]} lineas" if d else "binario"
        # Delta inverso: lo que no cambio se queda SOLO en la version nueva.
        for r in ig:
            p = pc / r
            if p.exists():
                p.unlink()
        limpiar_vacias(pc)
        # Anotar en la version anterior que conserva y por que.
        conserva = mo + bo
        with open(pc / CAMBIOS, "a", encoding="utf-8") as f:
            f.write(f"\n## Contenido actual de esta carpeta (tras cerrar {ab['id']})\n\n")
            if conserva:
                f.write(f"Se conservan solo los archivos que cambiaron o se borraron en "
                        f"{ab['id']}. El resto paso a {ab['id']} sin cambios "
                        f"({len(ig)} archivos).\n\n")
                f.write("".join(f"- `{r}` ({'modificado' if r in mo else 'borrado'} "
                                f"en {ab['id']})\n" for r in conserva))
            else:
                f.write(f"Ningun archivo propio: todo paso a {ab['id']}.\n")

    # _CAMBIOS.md de la version nueva
    filas = ([(r, "agregado", "") for r in ag] + [(r, "modificado", detalle.get(r, "")) for r in mo]
             + [(r, "borrado", "") for r in bo])
    t = [f"# {ab['id']} - {ab['descripcion'] or '(sin descripcion)'}\n",
         f"- Fecha: {ahora()}",
         f"- Version anterior: {uc['id'] if uc else '(ninguna)'}",
         f"- Resumen: {len(ag)} agregados, {len(mo)} modificados, {len(bo)} borrados, "
         f"{len(ig)} sin cambios\n",
         "## Cambios por archivo\n"]
    if filas:
        t.append("| Archivo | Cambio | Detalle | Nota |\n|---|---|---|---|")
        t += [f"| `{r}` | {c} | {d} | {notas.get(r, '')} |" for r, c, d in filas]
    else:
        t.append("Sin cambios de archivos.")
    extra = [k for k in notas if k not in nuevo and k not in prev]
    if extra:
        t.append("\n## Notas generales\n")
        t += [f"- {k}: {notas[k]}" for k in extra]
    (carpeta / CAMBIOS).write_text("\n".join(t) + "\n", encoding="utf-8")

    ab.update(estado="cerrada", fecha=ahora(), archivos=nuevo,
              resumen={"agregados": len(ag), "modificados": len(mo),
                       "borrados": len(bo), "sin_cambios": len(ig)})
    guardar(raiz, m)
    print(f"OK {ab['id']} cerrada: +{len(ag)} M{len(mo)} -{len(bo)} ={len(ig)}"
          + (f" | {uc['id']} conserva {len(mo) + len(bo)} archivos" if uc else ""))


def c_descartar(a):
    raiz = Path(a.ruta).expanduser().resolve()
    m = cargar(raiz)
    ab = abierta(m)
    if not ab:
        err("no hay version abierta.")
    carpeta = raiz / ab["id"]
    uc = ultima_cerrada(m)
    if uc:
        mover_ignorados(carpeta, raiz / uc["id"], patrones(raiz))
        shutil.rmtree(carpeta)
        m["versiones"].pop()
    else:
        err("es la version inicial; borrala a mano si de verdad queres descartarla.")
    guardar(raiz, m)
    print(f"OK {ab['id']} descartada. Version actual: {uc['id']}")


def c_historial(a):
    m = cargar(Path(a.ruta).expanduser().resolve())
    for v in m["versiones"]:
        r = v.get("resumen")
        rs = (f"+{r['agregados']} M{r['modificados']} -{r['borrados']}" if r else v["estado"])
        print(f"{v['id']}  {v['fecha']}  {rs:<14} {v['descripcion']}")


def buscar(raiz, m, version, rel):
    ids = [v["id"] for v in m["versiones"]]
    if version not in ids:
        err(f"version inexistente: {version}")
    vs = m["versiones"]
    i = ids.index(version)
    h = vs[i].get("archivos", {}).get(rel)
    if h is None:
        return None
    for v in vs[i:]:
        if v["estado"] != "cerrada":
            break
        p = raiz / v["id"] / rel
        if v.get("archivos", {}).get(rel) == h and p.exists():
            return p
    return None


def c_ubicar(a):
    raiz = Path(a.ruta).expanduser().resolve()
    p = buscar(raiz, cargar(raiz), a.version, a.archivo.replace("\\", "/"))
    if not p:
        err("el archivo no existe en esa version.")
    print(p)


def c_reconstruir(a):
    raiz = Path(a.ruta).expanduser().resolve()
    m = cargar(raiz)
    dst = Path(a.destino).expanduser().resolve()
    if dst.exists() and any(dst.iterdir()):
        err(f"{dst} no esta vacio.")
    v = next((x for x in m["versiones"] if x["id"] == a.version), None)
    if not v or v["estado"] != "cerrada":
        err("la version no existe o no esta cerrada.")
    faltan = 0
    for rel in v["archivos"]:
        p = buscar(raiz, m, a.version, rel)
        if not p:
            faltan += 1
            print(f"  falta: {rel}", file=sys.stderr)
            continue
        d = dst / rel
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, d)
    print(f"OK {a.version} reconstruida en {dst} ({len(v['archivos']) - faltan} archivos"
          + (f", {faltan} faltantes)" if faltan else ")"))


def main():
    ap = argparse.ArgumentParser(description="Versionado de proyectos por carpetas")
    sp = ap.add_subparsers(dest="cmd", required=True)
    for n in ("iniciar", "nueva", "estado", "cerrar", "descartar", "historial"):
        s = sp.add_parser(n)
        s.add_argument("ruta")
        if n in ("iniciar", "nueva", "cerrar"):
            s.add_argument("-m", help="descripcion de la version")
        if n == "cerrar":
            s.add_argument("--nota", action="append", help="ARCHIVO=texto (repetible)")
            s.add_argument("--forzar", action="store_true")
    s = sp.add_parser("ubicar"); s.add_argument("ruta"); s.add_argument("version"); s.add_argument("archivo")
    s = sp.add_parser("reconstruir"); s.add_argument("ruta"); s.add_argument("version"); s.add_argument("destino")
    a = ap.parse_args()
    if a.cmd == "iniciar":
        a.nota, a.forzar = [], False
    globals()["c_" + a.cmd](a)


if __name__ == "__main__":
    main()
