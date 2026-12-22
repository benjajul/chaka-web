#!/usr/bin/env python3
"""
CHAKA · Capas para la galería personalizable de la web («Así se ven en foto»).

Por cada foto renderiza la misma escena tres veces:
  <k>_b.jpg   área de impresión en BLANCO
  <k>_n.jpg   área de impresión en NEGRO   (conserva sombras, brillos y reflejos)
  <k>_p.jpg   producto sin impresión (para las zonas transparentes del diseño)
  <k>_uv.png  coordenadas UV del área por píxel, 12 bits por eje:
              R = u12 >> 4,  G = (u12 & 15) << 4 | v12 >> 8,  B = v12 & 255   (0,0,0 = sin impresión)
En el navegador:  foto = producto + alfa × (negro + diseño × (blanco − negro) − producto), muestreando el diseño en (u, v).

    python pases_galeria.py --salida ../../estudio/galeria --resolucion 640 --muestras 48
"""
import argparse, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chaka_mockups as C
import bpy
import numpy as np
from PIL import Image

# nombre en la galería -> (producto del generador, estado/variante)
FOTOS = {"taza": ("taza", "ceramica"), "tazon": ("tazon", "ceramica"), "taza_magica_caliente": ("taza_magica", "caliente"),
         "schopero": ("schopero", "cerveza"), "lienzo": ("lienzo", "mirror"), "chapita": ("chapita", "plata"),
         "llavero_destapador": ("llavero_destapador", "plata"), "llavero_espejo": ("llavero_espejo", "blanco"),
         "mousepad": ("mousepad", "negro"), "funda": ("funda", "13"), "polera": ("polera", "blanco"),
         "poleron": ("poleron", "verde"), "frasco": ("frasco", "verde")}

def escena(prod, estado, diseno, tmp, res, muestras):
    C.escena_vacia()
    amb = C.AMBIENTE_POR_PRODUCTO.get(prod, "estudio")
    ctx = dict(encaje="cubrir", variante=estado, fondo_area=C.PRODUCTOS[prod]["fondo_area"], lienzo=(30, 40), tmp=tmp, ambiente=amb)
    info = C.CONSTRUIR[prod](diseno, ctx)
    centro, S = C.estudio(info, "arena", None, mesa=amb in ("cafe", "natural", "escritorio"), lino=amb == "flatlay")
    vt = info["vistas"]["principal"]
    C.ambientar(amb, info, centro, S, vt[0])
    C.camara(centro, S, vt, info, res, margen=1.0 if amb == "estudio" else 1.22)
    C.configurar_render(res, muestras)

def es_impresion(m):
    return bool(m and m.use_nodes and any(n.type == "TEX_IMAGE" and n.image and "area_" in os.path.basename(n.image.filepath) for n in m.node_tree.nodes))

def es_transparente(m):
    if not (m and m.use_nodes):
        return False
    for n in m.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED" and "Transmission Weight" in n.inputs and n.inputs["Transmission Weight"].default_value > .5 and not n.inputs["Transmission Weight"].is_linked:
            return True
    return False

def pase_uv(ruta_exr):
    """Reemplaza materiales: impresión -> emisión (u, v, 1); vidrio -> transparente; resto -> negro."""
    uvm = bpy.data.materials.new("uv_pase"); nt = uvm.node_tree if uvm.use_nodes else None
    uvm.use_nodes = True; nt = uvm.node_tree; nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); comb = nt.nodes.new("ShaderNodeCombineXYZ")
    em = nt.nodes.new("ShaderNodeEmission"); out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(tc.outputs["UV"], sep.inputs[0]); nt.links.new(sep.outputs["X"], comb.inputs["X"]); nt.links.new(sep.outputs["Y"], comb.inputs["Y"])
    comb.inputs["Z"].default_value = 1.0; nt.links.new(comb.outputs[0], em.inputs["Color"]); nt.links.new(em.outputs[0], out.inputs["Surface"])
    negro = bpy.data.materials.new("negro_pase"); negro.use_nodes = True; n2 = negro.node_tree; n2.nodes.clear()
    e2 = n2.nodes.new("ShaderNodeEmission"); e2.inputs["Color"].default_value = (0, 0, 0, 1); o2 = n2.nodes.new("ShaderNodeOutputMaterial"); n2.links.new(e2.outputs[0], o2.inputs["Surface"])
    trans = bpy.data.materials.new("trans_pase"); trans.use_nodes = True; n3 = trans.node_tree; n3.nodes.clear()
    t3 = n3.nodes.new("ShaderNodeBsdfTransparent"); o3 = n3.nodes.new("ShaderNodeOutputMaterial"); n3.links.new(t3.outputs[0], o3.inputs["Surface"])
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        for s in o.material_slots:
            s.material = uvm if es_impresion(s.material) else trans if es_transparente(s.material) else negro
        if not o.material_slots:
            o.data.materials.append(negro)
    for o in [o for o in bpy.context.scene.objects if o.type == "LIGHT"]:
        o.hide_render = True
    w = bpy.context.scene.world; bg = w.node_tree.nodes.get("Background")
    if bg:
        for l in list(bg.inputs["Color"].links): w.node_tree.links.remove(l)
        bg.inputs["Color"].default_value = (0, 0, 0, 1); bg.inputs["Strength"].default_value = 0
    sc = bpy.context.scene
    sc.cycles.samples = 24; sc.cycles.use_adaptive_sampling = False; sc.cycles.use_denoising = False
    sc.cycles.filter_width = 0.6; sc.cycles.max_bounces = 0; sc.cycles.transparent_max_bounces = 16
    sc.render.image_settings.file_format = "OPEN_EXR"; sc.render.image_settings.color_depth = "32"
    sc.render.filepath = ruta_exr; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(ruta_exr); W, H = im.size
    px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px)
    return px.reshape(H, W, 4)[::-1]

def codificar_uv(a, ruta):
    m = a[..., 2]; ok = m > 0.03
    u = np.where(ok, a[..., 0] / np.maximum(m, 1e-6), 0); v = np.where(ok, a[..., 1] / np.maximum(m, 1e-6), 0)
    u12 = np.clip(np.round(u * 4094) + 1, 1, 4095).astype(np.uint16); v12 = np.clip(np.round(v * 4094) + 1, 1, 4095).astype(np.uint16)
    dentro = ok & (u > -0.002) & (u < 1.002) & (v > -0.002) & (v < 1.002)   # fuera del área: el diseño no aplica
    R = (u12 >> 4).astype(np.uint8); G = (((u12 & 15) << 4) | (v12 >> 8)).astype(np.uint8); B = (v12 & 255).astype(np.uint8)
    rgb = np.stack([R, G, B], -1); rgb[~dentro] = 0
    Image.fromarray(rgb, "RGB").save(ruta, optimize=True)

def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(); ap.add_argument("--salida", default="galeria"); ap.add_argument("--resolucion", type=int, default=640)
    ap.add_argument("--muestras", type=int, default=48); ap.add_argument("--solo", default="")
    a = ap.parse_args(argv)
    os.makedirs(a.salida, exist_ok=True); tmp = os.path.abspath(os.path.join(a.salida, "_tmp")); os.makedirs(tmp, exist_ok=True)
    W = os.path.join(tmp, "blanco.png"); N = os.path.join(tmp, "negro.png")
    Image.new("RGB", (64, 64), (255, 255, 255)).save(W); Image.new("RGB", (64, 64), (0, 0, 0)).save(N)
    V = os.path.join(tmp, "vacio.png"); Image.new("RGBA", (64, 64), (0, 0, 0, 0)).save(V)
    for k in ([x for x in a.solo.split(",") if x] or FOTOS):
        prod, estado = FOTOS[k]; t0 = time.time()
        for sufijo, dis in (("b", W), ("n", N), ("p", V)):
            escena(prod, estado, dis, tmp, a.resolucion, a.muestras)
            png = os.path.join(tmp, f"{k}_{sufijo}.png"); bpy.context.scene.render.filepath = png
            bpy.ops.render.render(write_still=True)
            Image.open(png).convert("RGB").save(os.path.join(a.salida, f"{k}_{sufijo}.jpg"), quality=88, optimize=True, progressive=True)
        escena(prod, estado, W, tmp, a.resolucion, a.muestras)
        codificar_uv(pase_uv(os.path.join(tmp, f"{k}_uv.exr")), os.path.join(a.salida, f"{k}_uv.png"))
        print(f"  ✓ {k}  ({time.time() - t0:.0f} s)", flush=True)
    import shutil; shutil.rmtree(tmp, ignore_errors=True)

if __name__ == "__main__":
    main()
