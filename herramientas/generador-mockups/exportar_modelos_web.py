#!/usr/bin/env python3
"""
CHAKA · Exporta los modelos 3D del generador a GLB para el estudio web.
Usa exactamente la misma geometría que los renders fotorrealistas (incluida la
simulación de tela de polera y polerón), con las coordenadas UV del área de impresión.

    python exportar_modelos_web.py --salida ../../estudio/modelos

La web reemplaza los materiales por los suyos según el nombre:
  impresion*  superficie que recibe el diseño (UV = área de impresión)
  base_*      cuerpo del producto (su color cambia con la variante)
  el resto    materiales fijos (metal, vidrio, cerveza, composta...)
"""
import argparse, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chaka_mockups as C
import bpy
from PIL import Image

# producto web -> (constructor, variante para la geometría, renombres de material)
MODELOS = {
    "taza":       ("taza", "ceramica", {"ceramica": "impresion", "asa": "base_ceramica"}),
    "tazon":      ("tazon", "ceramica", {"ceramica": "impresion", "asa": "base_ceramica"}),
    "magica":     ("taza_magica", "caliente", {"magica": "impresion", "asa_negra": "base_ceramica", "cafe": "cafe"}),
    "schopero":   ("schopero", "cerveza", {"empavonado": "impresion_vidrio", "empavonado_asa": "vidrio_esmerilado"}),
    "chapita":    ("chapita", "plata", {"film_cara": "impresion", "metal_reverso": "base_metal"}),
    "destapador": ("llavero_destapador", "plata", {"film_cara_a": "impresion", "film_cara_b": "impresion", "acero_a": "base_metal", "acero_b": "base_metal"}),
    "espejo":     ("llavero_espejo", "blanco", {"film_cara_a": "impresion", "film_cara_b": "impresion", "acero_a": "metal", "acero_b": "metal",
                                                "plastico_a": "base_plastico", "plastico_b": "base_plastico", "espejo_a": "espejo", "espejo_b": "espejo"}),
    "funda13":    ("funda", "13", {"neopreno": "impresion", "cinta": "cinta", "dientes": "dientes", "carro": "metal"}),
    "funda15":    ("funda", "15", {"neopreno": "impresion", "cinta": "cinta", "dientes": "dientes", "carro": "metal"}),
    "polera":     ("polera", "blanco", {"algodon": "impresion_tela", "rib": "base_tela"}),
    "poleron":    ("poleron", "verde", {"felpa": "impresion_tela", "costura": "base_tela_costura", "boca_bolsillo": "sombra", "cordon": "base_tela_cordon",
                                         "puntera": "metal", "ribete": "base_tela"}),
    "frasco":     ("frasco", "verde", {"vidrio": "vidrio", "composta": "composta", "tapa": "base_tapa", "papel": "impresion_papel"}),
}

def vaciar_materiales(objs, renombres):
    """Deja materiales simples con nombres de rol (sin texturas: la web pone las suyas)."""
    cache = {}
    for o in objs:
        for slot in o.material_slots:
            if not slot.material:
                continue
            base = slot.material.name.split(".")[0]
            rol = renombres.get(base, base)
            if rol not in cache:
                m = bpy.data.materials.new(rol); m.use_nodes = True
                cache[rol] = m
            slot.material = cache[rol]

def tinte_vertices(o):
    """Polera/polerón: oscurece el interior del cuello/capucha y los puños como color de vértice."""
    me = o.data
    a_int, a_rib = me.attributes.get("interior"), me.attributes.get("rib")
    if not a_int and not a_rib:
        return
    n = len(me.vertices)
    vi = [0.0] * n; vr = [0.0] * n
    if a_int: a_int.data.foreach_get("value", vi)
    if a_rib: a_rib.data.foreach_get("value", vr)
    col = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for i in range(n):
        k = 1 - 0.45 * vi[i] - 0.1 * vr[i]
        col.data[i].color = (k, k, k, 1)
    me.color_attributes.active_color = col

def exportar(nombre, salida, tmp):
    constructor, variante, renombres = MODELOS[nombre]
    C.escena_vacia()
    vacio = os.path.join(tmp, "vacio.png")
    if not os.path.exists(vacio):
        Image.new("RGBA", (64, 64), (0, 0, 0, 0)).save(vacio)
    ctx = dict(encaje="cubrir", variante=variante, fondo_area=None, lienzo=(30, 40), tmp=tmp, ambiente="estudio")
    info = C.CONSTRUIR[constructor](vacio, ctx)
    objs = info["objs"]
    for o in objs:
        if o.type == "MESH":
            tinte_vertices(o)
    vaciar_materiales(objs, renombres)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    ruta = os.path.join(salida, nombre + ".glb")
    opciones = dict(filepath=ruta, export_format="GLB", use_selection=True, export_apply=True, export_texcoords=True,
                    export_normals=True, export_materials="EXPORT", export_yup=True,
                    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7,
                    export_draco_position_quantization=14, export_draco_texcoord_quantization=12, export_draco_normal_quantization=10)
    try:
        bpy.ops.export_scene.gltf(**opciones, export_vertex_color="ACTIVE")
    except TypeError:
        bpy.ops.export_scene.gltf(**opciones)
    print(f"  ✓ {ruta}  ({os.path.getsize(ruta) / 1024:.0f} KB)", flush=True)

if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(); ap.add_argument("--salida", default="modelos"); ap.add_argument("--solo", default="")
    a = ap.parse_args(argv)
    os.makedirs(a.salida, exist_ok=True); tmp = os.path.join(a.salida, "_tmp"); os.makedirs(tmp, exist_ok=True)
    for n in ([x for x in a.solo.split(",") if x] or MODELOS):
        exportar(n, a.salida, tmp)
    import shutil; shutil.rmtree(tmp, ignore_errors=True)
