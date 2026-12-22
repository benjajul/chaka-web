#!/usr/bin/env python3
"""
CHAKA · Generador de mockups fotorrealistas
===========================================
Toma una imagen plana y la aplica sobre 13 productos modelados en 3D (taza,
tazón, taza mágica, schopero, lienzo, chapita, llaveros destapador y espejo,
mousepad, funda de notebook, polera, polerón y frasco de composta), con luz de
estudio, utilería de marca y render de trazado de rayos (Blender Cycles).

Uso (con el módulo bpy:  pip install bpy):
    python chaka_mockups.py --imagen mi_diseno.png
    python chaka_mockups.py --imagen carpeta_disenos/ --productos taza,lienzo --calidad alta

Uso dentro de Blender instalado (sin pip):
    blender -b -P chaka_mockups.py -- --imagen mi_diseno.png

Opciones principales:
    --imagen      archivo o carpeta con imágenes (png/jpg/webp)
    --productos   lista separada por comas o "todos" (por defecto)
                  taza, tazon, taza_magica, schopero, lienzo, chapita, llavero_destapador,
                  llavero_espejo, mousepad, funda, polera, poleron, frasco
    --ambiente    auto | estudio | cafe | natural | flatlay | escritorio | pared
    --vistas      principal, frente, detalle  (o "todas")
    --calidad     borrador | media | alta | final
    --fondo       arena | blanco | verde | terracota | auxiliar | #RRGGBB
    --encaje      cubrir | contener
    --variante    producto=color, ej. "taza=verde,polera=arena,frasco=terracota"
    --lienzo      formato del lienzo, ej. 30x40 (ancho x alto en cm)
    --hdri        (opcional) mapa HDRI .hdr/.exr para iluminación ambiental
    --salida      carpeta de salida (por defecto ./mockups)
    --sin-hoja    no generar la hoja de contacto final
"""
import argparse, math, os, sys, time, glob

try:
    import bpy, bmesh
except ImportError:
    sys.exit("Falta Blender: instala con  pip install bpy  (Python 3.11+) o ejecuta con  blender -b -P chaka_mockups.py -- ...")
from mathutils import Vector
import numpy as np
from PIL import Image, ImageOps, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
CM = 0.01  # 1 cm en metros

# ------------------------------------------------------------------ marca
MARCA = {"verde": "#1D3C34", "arena": "#D6D2C4", "terracota": "#C07D58", "auxiliar": "#DDDBD4",
         "blanco": "#F4F3EF", "negro": "#1F2120", "madera": "#A07A52", "plata": "#C9CCD0",
         "cobre": "#B9805A", "dorado": "#C9A75C", "ceramica": "#F7F6F2"}

def hex_rgb(h):
    h = MARCA.get(h, h).lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def lin(h):
    """Color de marca (sRGB) → valor lineal que usa Blender."""
    return tuple((c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4) for c in hex_rgb(h)) + (1.0,)

# ------------------------------------------------------------------ catálogo
PRODUCTOS = {
    "taza":        dict(nombre="Taza 11 oz", fondo_area=None, variante="ceramica", variantes=["ceramica", "arena", "verde", "terracota", "negro"]),
    "tazon":       dict(nombre="Tazón 15 oz", fondo_area=None, variante="ceramica", variantes=["ceramica", "arena", "verde", "terracota", "negro"]),
    "taza_magica": dict(nombre="Taza mágica", fondo_area=None, variante="caliente", variantes=["frio", "caliente", "transicion"],
                        estados=["frio", "caliente"], etiquetas={"frio": "en frío", "caliente": "con líquido caliente", "transicion": "calentándose"}),
    "schopero":    dict(nombre="Schopero empavonado", fondo_area=None, variante="cerveza", variantes=["cerveza", "vacio"]),
    "lienzo":      dict(nombre="Lienzo bastidor", fondo_area=None, variante="mirror", variantes=["mirror", "blanco", "verde", "arena"]),
    "chapita":     dict(nombre="Chapita 58 mm", fondo_area="#FFFFFF", variante="plata", variantes=["plata", "cobre", "dorado"]),
    "llavero_destapador": dict(nombre="Chapita llavero destapador", fondo_area="#FFFFFF", variante="plata", variantes=["plata", "negro"]),
    "llavero_espejo":     dict(nombre="Chapita llavero espejo", fondo_area="#FFFFFF", variante="blanco", variantes=["blanco", "negro"]),
    "mousepad":    dict(nombre="Mousepad 22×18", fondo_area="#FFFFFF", variante="negro", variantes=["negro", "verde"]),
    "funda":       dict(nombre="Funda notebook", fondo_area="#FFFFFF", variante="13", variantes=["13", "15"]),
    "polera":      dict(nombre="Polera algodón", fondo_area=None, variante="blanco", variantes=["blanco", "arena", "verde", "negro", "terracota"]),
    "poleron":     dict(nombre="Polerón canguro", fondo_area=None, variante="verde", variantes=["verde", "arena", "blanco", "negro", "terracota"]),
    "frasco":      dict(nombre="Frasco Tierra de Composta", fondo_area="#D6D2C4", variante="verde", variantes=["verde", "terracota", "madera"]),
}
CALIDAD = {"borrador": (900, 32), "media": (1400, 128), "alta": (2000, 384), "final": (3000, 1024)}

# ------------------------------------------------------------------ composición 2D del área de impresión
def componer(ruta, area_cm, encaje="cubrir", fondo=None, max_px=4096):
    """Ajusta la imagen al área de impresión (300 ppp, máx. max_px) y devuelve (PIL RGBA, ppp efectivos)."""
    src = ImageOps.exif_transpose(Image.open(ruta)).convert("RGBA")
    wc, hc = area_cm
    W = round(wc / 2.54 * 300); H = round(hc / 2.54 * 300)
    k = min(1.0, max_px / max(W, H)); W, H = int(W * k), int(H * k)
    lienzo = Image.new("RGBA", (W, H), (0, 0, 0, 0) if not fondo else tuple(int(c * 255) for c in hex_rgb(fondo)) + (255,))
    f = (max if encaje == "cubrir" else min)(W / src.width, H / src.height)
    img = src.resize((max(1, round(src.width * f)), max(1, round(src.height * f))), Image.LANCZOS)
    lienzo.alpha_composite(img, ((W - img.width) // 2, (H - img.height) // 2))
    ppp = round(min(src.width / (img.width / W * wc / 2.54), src.height / (img.height / H * hc / 2.54)))
    return lienzo, ppp

def espejar_bordes(img, m):
    """Extiende la imagen con bordes en espejo (para los cantos del lienzo)."""
    W, H = img.size
    out = Image.new("RGBA", (W + 2 * m, H + 2 * m))
    out.paste(img, (m, m))
    out.paste(ImageOps.mirror(img.crop((0, 0, m, H))), (0, m))
    out.paste(ImageOps.mirror(img.crop((W - m, 0, W, H))), (W + m, m))
    top = out.crop((0, m, W + 2 * m, 2 * m)); out.paste(ImageOps.flip(top), (0, 0))
    bot = out.crop((0, H, W + 2 * m, H + m)); out.paste(ImageOps.flip(bot), (0, H + m))
    return out

# ------------------------------------------------------------------ utilidades Blender
def escena_vacia():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def objeto(nombre, verts, caras, uv=None, mats=None, mat_idx=None, liso=True, angulo=35):
    me = bpy.data.meshes.new(nombre)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in caras])
    me.validate()
    if uv is not None:
        capa = me.uv_layers.new(name="UVMap")
        for p in me.polygons:
            for li in p.loop_indices:
                capa.data[li].uv = uv(me.loops[li].vertex_index, p)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    for m in (mats or []):
        me.materials.append(m)
    if mat_idx:
        for p in me.polygons:
            p.material_index = mat_idx(p)
    if liso:
        for p in me.polygons:
            p.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(angulo))
        except Exception:
            pass
    return ob

def torno(perfil, n=128):
    """Superficie de revolución alrededor de Z a partir de un perfil [(r, z) en cm]."""
    verts, caras, anillos = [], [], []
    for r, z in perfil:
        if r < 1e-6:
            anillos.append([len(verts)]); verts.append((0, 0, z * CM))
        else:
            fila = []
            for i in range(n):
                a = 2 * math.pi * i / n
                fila.append(len(verts)); verts.append((r * CM * math.sin(a), -r * CM * math.cos(a), z * CM))
            anillos.append(fila)
    for A, B in zip(anillos, anillos[1:]):
        if len(A) == 1 and len(B) == 1:
            continue
        for i in range(n):
            j = (i + 1) % n
            if len(A) == 1:
                caras.append((A[0], B[i], B[j]))
            elif len(B) == 1:
                caras.append((A[i], B[0], A[j]))
            else:
                caras.append((A[i], B[i], B[j], A[j]))
    return verts, caras

def curva_a_malla(ob):
    """Convierte una curva con bisel en malla (para que tenga caja y sombreado reales)."""
    bpy.context.view_layer.update()
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = bpy.data.meshes.new_from_object(ev)
    nuevo = bpy.data.objects.new(ob.name + "_m", me)
    bpy.context.scene.collection.objects.link(nuevo)
    nuevo.matrix_world = ob.matrix_world.copy()
    for p in me.polygons:
        p.use_smooth = True
    bpy.data.objects.remove(ob)
    return nuevo

def nodos(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    return nt, out

def nodo(nt, tipo, **kw):
    n = nt.nodes.new(tipo)
    for k, v in kw.items():
        if k in n.inputs.keys():
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n

def enlazar(nt, a, b):
    nt.links.new(a, b)

def sock(n, ident, salida=False):
    for s in (n.outputs if salida else n.inputs):
        if s.identifier == ident or (s.name == ident and s.enabled):
            return s
    raise KeyError(ident)

def principled(nombre, color, rough=0.5, **kw):
    m = bpy.data.materials.new(nombre)
    nt, out = nodos(m)
    p = nodo(nt, "ShaderNodeBsdfPrincipled", **{"Base Color": lin(color) if isinstance(color, str) else color, "Roughness": rough})
    for k, v in kw.items():
        if k in p.inputs.keys():
            p.inputs[k].default_value = v
    enlazar(nt, p.outputs[0], out.inputs[0])
    return m, nt, p

def textura(nt, ruta, clip=True):
    t = nodo(nt, "ShaderNodeTexImage")
    t.image = bpy.data.images.load(ruta, check_existing=False)
    t.extension = "CLIP" if clip else "EXTEND"
    t.interpolation = "Cubic"
    return t

def mezcla_color(nt, fac, a, b):
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    enlazar(nt, fac, sock(mx, "Factor_Float"))
    for s, v in (("A_Color", a), ("B_Color", b)):
        if isinstance(v, tuple):
            sock(mx, s).default_value = v
        else:
            enlazar(nt, v, sock(mx, s))
    return sock(mx, "Result_Color", True)

def relieve(nt, p, escala, fuerza, detalle=6, tipo="noise"):
    tc = nodo(nt, "ShaderNodeTexCoord")
    if tipo == "noise":
        tx = nodo(nt, "ShaderNodeTexNoise", Scale=escala, Detail=detalle)
        h = tx.outputs["Fac"]
    else:  # tejido: dos ondas cruzadas
        w1 = nodo(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", Scale=escala)
        w2 = nodo(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="Y", Scale=escala)
        enlazar(nt, tc.outputs["Object"], w2.inputs["Vector"])
        mm = nodo(nt, "ShaderNodeMath", operation="MULTIPLY")
        enlazar(nt, w1.outputs["Fac"], mm.inputs[0]); enlazar(nt, w2.outputs["Fac"], mm.inputs[1])
        tx = w1; h = mm.outputs[0]
    enlazar(nt, tc.outputs["Object"], tx.inputs["Vector"])
    b = nodo(nt, "ShaderNodeBump", Strength=fuerza, Distance=0.0005)
    enlazar(nt, h, b.inputs["Height"])
    enlazar(nt, b.outputs["Normal"], p.inputs["Normal"])
    return b

def material_impreso(nombre, ruta, base, rough=0.5, rough_tinta=None, clip=True, **kw):
    """Material del producto con el diseño impreso encima (respeta transparencias del PNG)."""
    m, nt, p = principled(nombre, base, rough, **kw)
    t = textura(nt, ruta, clip)
    col = mezcla_color(nt, t.outputs["Alpha"], lin(base) if isinstance(base, str) else base, t.outputs["Color"])
    enlazar(nt, col, p.inputs["Base Color"])
    if rough_tinta is not None:
        mr = nodo(nt, "ShaderNodeMapRange", **{"From Min": 0.0, "From Max": 1.0, "To Min": rough, "To Max": rough_tinta})
        enlazar(nt, t.outputs["Alpha"], mr.inputs["Value"]); enlazar(nt, mr.outputs["Result"], p.inputs["Roughness"])
    return m, nt, p, t

def guardar_tmp(img, nombre, carpeta):
    os.makedirs(carpeta, exist_ok=True)
    r = os.path.join(carpeta, nombre + ".png"); img.save(r); return r

# ------------------------------------------------------------------ productos
def lienzo(diseno, ctx):
    w, h = ctx["lienzo"]; d = 3.5
    img, ppp = componer(diseno, (w, h), ctx["encaje"], ctx["fondo_area"] or "#F4F2EC")
    m = round(d / w * img.width)
    borde = ctx["variante"]
    if borde == "mirror":
        ext = espejar_bordes(img, m)
    else:
        ext = Image.new("RGBA", (img.width + 2 * m, img.height + 2 * m), tuple(int(c * 255) for c in hex_rgb(borde)) + (255,))
        ext.paste(img, (m, m))
    ruta = guardar_tmp(ext.convert("RGB"), "area_lienzo", ctx["tmp"])
    Wt, Ht = ext.size
    u0, u1, v0, v1 = m / Wt, 1 - m / Wt, m / Ht, 1 - m / Ht
    X, Z, Y = w / 2 * CM, h * CM, d * CM
    # frente en y = -Y (hacia cámara), dorso en y = 0
    V = [(-X, -Y, 0), (X, -Y, 0), (X, -Y, Z), (-X, -Y, Z),   # 0-3 frente
         (-X, 0, 0), (X, 0, 0), (X, 0, Z), (-X, 0, Z)]       # 4-7 dorso
    F = [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7), (3, 2, 6, 7), (4, 5, 1, 0), (7, 6, 5, 4)]
    UVF = {0: [(u0, v0), (u1, v0), (u1, v1), (u0, v1)],
           1: [(u1, v0), (1, v0), (1, v1), (u1, v1)],
           2: [(0, v0), (u0, v0), (u0, v1), (0, v1)],
           3: [(u0, v1), (u1, v1), (u1, 1), (u0, 1)],
           4: [(u0, 0), (u1, 0), (u1, v0), (u0, v0)],
           5: [(0, 0)] * 4}
    me = bpy.data.meshes.new("lienzo"); me.from_pydata(V, [], F); me.validate()
    capa = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for k, li in enumerate(p.loop_indices):
            vi = me.loops[li].vertex_index
            orden = F[p.index]; capa.data[li].uv = UVF[p.index][orden.index(vi)]
    ob = bpy.data.objects.new("lienzo", me); bpy.context.scene.collection.objects.link(ob)
    mat, nt, p, t = material_impreso("tela_lienzo", ruta, "#F4F2EC", rough=0.78)
    relieve(nt, p, 260, 0.18, tipo="tejido")
    lino, *_ = principled("lino_dorso", "#CDBF9F", 0.95)
    me.materials.append(mat); me.materials.append(lino)
    me.polygons[5].material_index = 1
    bev = ob.modifiers.new("bisel", "BEVEL"); bev.width = 0.25 * CM; bev.segments = 3; bev.harden_normals = False
    if ctx.get("ambiente") == "pared":   # apoyado en el piso contra la pared, levemente inclinado
        incl = math.radians(5); ob.rotation_euler.x = -incl; ob.location.y = -h * CM * math.sin(incl)
    else:
        ob.location.z = max(0.0, (60 - h) / 2) * CM + 12 * CM
    return dict(objs=[ob], ppp=ppp, area=(w, h), pared=True,
                vistas={"principal": (28, 84, 1.0), "frente": (0, 88, 1.0), "detalle": (48, 82, 0.55)})

def contorno_redondeado(w, h, r, seg=10):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)):
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg); pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts

def mousepad(diseno, ctx):
    w, h, e = 22, 18, 0.3
    img, ppp = componer(diseno, (w, h), ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_mousepad", ctx["tmp"])
    c = contorno_redondeado(w, h, 1.3)
    n = len(c)
    V = [(x * CM, y * CM, e * CM) for x, y in c] + [(x * CM, y * CM, 0) for x, y in c]
    F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i + n, (i + 1) % n + n, (i + 1) % n, i) for i in range(n)]
    tela, nt, p, t = material_impreso("tela_mousepad", ruta, "#FFFFFF", rough=0.82, **{"Sheen Weight": 0.4})
    relieve(nt, p, 900, 0.08, tipo="tejido")
    goma, gnt, gp = principled("goma", ctx["variante"], 0.9)
    relieve(gnt, gp, 1500, 0.2)
    ob = objeto("mousepad", V, F, lambda i, pl: ((V[i][0] / CM) / w + 0.5, (V[i][1] / CM) / h + 0.5), [tela, goma],
                mat_idx=lambda pl: 0 if pl.normal.z > 0.9 else 1, angulo=30)
    bev = ob.modifiers.new("bisel", "BEVEL"); bev.width = 0.1 * CM; bev.segments = 3; bev.limit_method = "ANGLE"
    return dict(objs=[ob], ppp=ppp, area=(w, h),
                vistas={"principal": (18, 48, 1.0), "frente": (0, 6, 1.0), "detalle": (40, 62, 0.55)})

def _bezier(p0, c, p1, n):
    return [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * p1[1])
            for t in np.linspace(0, 1, n)]

def silueta_polera():
    pts = []
    pts += _bezier((-25, -36), (0, -37.5), (25, -36), 30)
    pts += [(25.5, 14), (37, 4.5), (46.5, 19)]
    pts += _bezier((46.5, 19), (37, 30), (21, 35.5), 16)
    pts += [(9.5, 37.2)]
    pts += _bezier((9.5, 37.2), (0, 34.6), (-9.5, 37.2), 16)          # cuello trasero
    pts += _bezier((-21, 35.5), (-37, 30), (-46.5, 19), 16)
    pts += [(-37, 4.5), (-25.5, 14)]
    # densificar
    P = np.array(pts + [pts[0]], float); out = []
    for a, b in zip(P, P[1:]):
        k = max(1, int(np.linalg.norm(b - a) / 0.4))
        out += [a + (b - a) * t for t in np.linspace(0, 1, k, endpoint=False)]
    return np.array(out)

def _dist_segmentos(Q, P):
    A = P; B = np.roll(P, -1, 0); AB = B - A; L = (AB ** 2).sum(1) + 1e-12
    best = np.full(len(Q), 1e9); proj = np.zeros_like(Q)
    for i in range(0, len(A), 64):
        a, ab, l = A[i:i + 64], AB[i:i + 64], L[i:i + 64]
        t = np.clip(((Q[:, None, :] - a[None]) * ab[None]).sum(2) / l[None], 0, 1)
        C = a[None] + t[..., None] * ab[None]; d = np.linalg.norm(Q[:, None, :] - C, axis=2)
        k = d.argmin(1); dm = d[np.arange(len(Q)), k]; m = dm < best
        best[m] = dm[m]; proj[m] = C[np.arange(len(Q)), k][m]
    return best, proj

def _dentro(Q, P):
    x, y = Q[:, 0], Q[:, 1]; dentro = np.zeros(len(Q), bool)
    xa, ya = P[:, 0], P[:, 1]; xb, yb = np.roll(xa, -1), np.roll(ya, -1)
    for i in range(len(P)):
        c = ((ya[i] > y) != (yb[i] > y)) & (x < (xb[i] - xa[i]) * (y - ya[i]) / (yb[i] - ya[i] + 1e-12) + xa[i])
        dentro ^= c
    return dentro

def polera(diseno, ctx):
    """Polera en flat-lay: dos paños cosidos, inflados con simulación de tela (pliegues reales) y apoyados en el piso."""
    img, ppp = componer(diseno, (30, 40), ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_polera", ctx["tmp"])
    P = silueta_polera(); paso = 1.0
    xs = np.arange(-48, 48.01, paso); ys = np.arange(-39, 39.01, paso)
    G = np.stack(np.meshgrid(xs, ys), -1).reshape(-1, 2); nx = len(xs)
    dentro = _dentro(G, P); d, proj = _dist_segmentos(G, P)
    caras, usar = [], np.zeros(len(G), bool)
    for j in range(len(ys) - 1):
        for i in range(nx - 1):
            q = (j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i)
            if dentro[list(q)].sum() >= 2:
                caras.append(q); usar[list(q)] = True
    Q = G.copy(); Q[~dentro] = proj[~dentro]
    idx = np.where(usar)[0]; nV = len(idx); remap = -np.ones(len(G), int); remap[idx] = np.arange(nV)
    Q = Q[idx]; borde = ~dentro[idx]
    rng = np.random.default_rng(ctx.get("semilla", 11))
    V = [(x * CM, y * CM, 0.3 * CM + rng.normal(0, 0.05) * CM) for x, y in Q]
    espalda = np.arange(nV)
    for k in range(nV):
        if not borde[k]:
            espalda[k] = len(V); V.append((Q[k, 0] * CM, Q[k, 1] * CM, -0.3 * CM))
    F = [tuple(remap[list(q)]) for q in caras]
    F += [tuple(espalda[remap[list(q)]][::-1]) for q in caras]
    F = [f for f in F if len(set(f)) == 4]
    ob = objeto("polera_sim", V, F, liso=True)
    cl = ob.modifiers.new("tela", "CLOTH"); s = cl.settings
    s.quality = 6; s.mass = 0.15; s.air_damping = 2.0
    s.tension_stiffness = 15; s.compression_stiffness = 15; s.shear_stiffness = 6; s.bending_stiffness = 0.05
    s.use_pressure = True; s.uniform_pressure_force = ctx.get("presion", 0.32); s.effector_weights.gravity = 0.0
    s.shrink_min = 0.03
    cl.point_cache.frame_start = 1; cl.point_cache.frame_end = 40
    sc = bpy.context.scene
    for f in range(1, 41):
        sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    me_ev = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    co = np.array([v.co[:] for v in me_ev.vertices])
    bpy.data.objects.remove(ob); sc.frame_set(1)
    # apoyada en el piso: la espalda se aplana contra la superficie
    piso = np.percentile(co[:, 2], 8)
    co[:, 2] = np.where(co[:, 2] < piso, piso + (co[:, 2] - piso) * 0.08, co[:, 2])
    co[:, 2] -= co[:, 2].min() - 0.05 * CM
    # zona interior visible del cuello (espalda vista a través del escote delantero)
    def y_cuello(x, c):
        t = (9.5 - x) / 19; return 37.2 * (1 - t) ** 2 + c * 2 * t * (1 - t) + 37.2 * t * t
    rest = np.array(V)[:, :2] / CM
    esc = (np.abs(rest[:, 0]) < 9.5) & (rest[:, 1] > y_cuello(rest[:, 0], 27.5))
    frente = np.zeros(len(V), bool); frente[:nV] = True
    ocultar_cara = [all(esc[i] and frente[i] for i in f) for f in F]   # caras del frente dentro del escote: fuera
    F2 = [f for f, o in zip(F, ocultar_cara) if not o]
    interior = (esc & ~frente).astype(np.float32)
    color = ctx["variante"]
    m = bpy.data.materials.new("algodon"); nt, out = nodos(m)
    p = nodo(nt, "ShaderNodeBsdfPrincipled", Roughness=0.9, **{"Sheen Weight": 0.7, "Sheen Roughness": 0.4})
    t = textura(nt, ruta)
    attr = nodo(nt, "ShaderNodeAttribute", attribute_name="interior")
    base = mezcla_color(nt, attr.outputs["Fac"], lin(color), tuple(c * 0.7 for c in lin(color)[:3]) + (1,))
    tinta = nodo(nt, "ShaderNodeMath", operation="MULTIPLY"); tinta.inputs[1].default_value = 0.97
    enlazar(nt, t.outputs["Alpha"], tinta.inputs[0])
    col = mezcla_color(nt, tinta.outputs[0], base, t.outputs["Color"])
    enlazar(nt, col, p.inputs["Base Color"]); enlazar(nt, p.outputs[0], out.inputs[0])
    relieve(nt, p, 2200, 0.12, tipo="tejido")
    pc = 4.0  # centro vertical del estampado (cm): ~8 cm bajo el escote
    def uv(i, pl):
        if not frente[i]:
            return (-3, -3)
        x, y = rest[i]; return (x / 30 + 0.5, (y - pc) / 40 + 0.5)
    ob = objeto("polera", co, F2, uv, [m], angulo=80)
    at = ob.data.attributes.new("interior", "FLOAT", "POINT"); at.data.foreach_set("value", interior)
    sub = ob.modifiers.new("suave", "SUBSURF"); sub.levels = 1; sub.render_levels = 2
    # cuello acanalado: sigue el escote ya deformado por la simulación
    cu = bpy.data.curves.new("cuello", "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); cp = np.array(_bezier((9.3, 36.6), (0, 27.6), (-9.3, 36.6), 48))
    sp.points.add(len(cp) - 1)
    fr = np.where(frente)[0]
    for k, (xx, yy) in enumerate(cp):
        dd = np.hypot(rest[fr, 0] - xx, rest[fr, 1] - yy); cerca = fr[np.argsort(dd)[:4]]
        w = 1 / (np.sort(dd)[:4] + 0.05); pnt = (co[cerca] * w[:, None]).sum(0) / w.sum()
        sp.points[k].co = (pnt[0], pnt[1], pnt[2] + 0.15 * CM, 1)
    cu.bevel_depth = 0.6 * CM; cu.bevel_resolution = 4
    cuello = bpy.data.objects.new("cuello", cu); bpy.context.scene.collection.objects.link(cuello)
    mc, cnt, cpn = principled("rib", tuple(c * 0.92 for c in lin(color)[:3]) + (1,), 0.95, **{"Sheen Weight": 0.6})
    relieve(cnt, cpn, 700, 0.35, tipo="tejido")
    cuello.data.materials.append(mc)
    cuello = curva_a_malla(cuello)
    return dict(objs=[ob, cuello], ppp=ppp, area=(30, 40),
                vistas={"principal": (0, 20, 0.95), "frente": (0, 2, 1.0), "detalle": (14, 34, 0.5)}, centro_det=(0, 4 * CM))

def frasco(diseno, ctx):
    img, ppp = componer(diseno, (22, 7), ctx["encaje"], ctx["fondo_area"] or "#D6D2C4")
    ruta = guardar_tmp(img.convert("RGB"), "area_frasco", ctx["tmp"])
    vidrio_perfil = [(0, 0), (3.9, 0), (4.12, 0.12), (4.2, 0.5), (4.2, 9.8), (4.05, 10.5), (3.7, 10.95), (3.6, 11.2), (3.6, 12.1),
                     (3.42, 12.1), (3.42, 11.25), (3.52, 10.95), (3.86, 10.5), (3.98, 9.8), (3.98, 0.55), (3.7, 0.42), (0, 0.42)]
    v, f = torno(vidrio_perfil, 128)
    vid, nt, p = principled("vidrio", "#F2F6F3", 0.02, **{"Transmission Weight": 1.0, "IOR": 1.5})
    jar = objeto("frasco", v, f, mats=[vid], angulo=40)
    tierra_perfil = [(0, 0.43), (3.96, 0.43), (3.97, 9.4), (3.0, 9.65), (1.5, 9.78), (0, 9.8)]
    v, f = torno(tierra_perfil, 96)
    m = bpy.data.materials.new("composta"); nt2, out = nodos(m)
    p2 = nodo(nt2, "ShaderNodeBsdfPrincipled", Roughness=0.95)
    tc = nodo(nt2, "ShaderNodeTexCoord"); vo = nodo(nt2, "ShaderNodeTexVoronoi", Scale=180.0)
    nz = nodo(nt2, "ShaderNodeTexNoise", Scale=60.0, Detail=10.0)
    enlazar(nt2, tc.outputs["Object"], vo.inputs["Vector"]); enlazar(nt2, tc.outputs["Object"], nz.inputs["Vector"])
    ramp = nodo(nt2, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin("#3A281C"); ramp.color_ramp.elements[1].color = lin("#7A5A40")
    enlazar(nt2, nz.outputs["Fac"], ramp.inputs["Fac"]); enlazar(nt2, ramp.outputs["Color"], p2.inputs["Base Color"])
    b = nodo(nt2, "ShaderNodeBump", Strength=0.9, Distance=0.002); enlazar(nt2, vo.outputs["Distance"], b.inputs["Height"])
    enlazar(nt2, b.outputs["Normal"], p2.inputs["Normal"]); enlazar(nt2, p2.outputs[0], out.inputs[0])
    tierra = objeto("composta", v, f, mats=[m])
    tapa_perfil = [(0, 12.0), (3.78, 12.0), (3.82, 12.15), (3.82, 13.45), (3.75, 13.6), (3.5, 13.66), (0, 13.66)]
    v, f = torno(tapa_perfil, 128)
    tapa_m, tnt, tp = principled("tapa", ctx["variante"], 0.42, **{"Coat Weight": 0.6, "Coat Roughness": 0.2})
    if ctx["variante"] == "madera":
        relieve(tnt, tp, 120, 0.3)
    tapa = objeto("tapa", v, f, mats=[tapa_m], angulo=40)
    # etiqueta de papel (¾ de vuelta, centrada al frente)
    th = 22 / 4.215; n = 160
    V, F = [], []
    for i in range(n + 1):
        a = -th / 2 + th * i / n
        for zz in (1.8, 8.8):
            V.append((4.215 * CM * math.sin(a), -4.215 * CM * math.cos(a), zz * CM))
    for i in range(n):
        F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    def uvl(i, p):
        k, s = divmod(i, 2); return (k / n, float(s))
    pap, pnt, pp, pt = material_impreso("papel", ruta, "#F4F2EC", rough=0.6, clip=False)
    relieve(pnt, pp, 700, 0.05)
    eti = objeto("etiqueta", V, F, uvl, [pap])
    so = eti.modifiers.new("grosor", "SOLIDIFY"); so.thickness = 0.02 * CM; so.offset = -1
    return dict(objs=[jar, tierra, tapa, eti], ppp=ppp, area=(22, 7),
                vistas={"principal": (28, 76, 1.0), "frente": (0, 84, 1.0), "detalle": (-20, 70, 0.6)})

# ==================================================================  tazas (genérico)
def _perfil_taza(R, H):
    return [(0, 0), (R - .55, 0), (R - .25, .04), (R - .1, .15), (R - .02, .4), (R, .7), (R, H - .3), (R - .01, H - .12),
            (R - .06, H - .02), (R - .14, H + .02), (R - .22, H - .02), (R - .27, H - .12), (R - .3, H - .3),
            (R - .34, 1.0), (R - .5, .62), (R - .9, .52), (0, .5)]

def _uv_cilindro(v, R, area, zc):
    th = area[0] / R
    def uv(i, p):
        if math.hypot(p.center.x, p.center.y) < (R - 0.1) * CM:
            return (-2, -2)
        x, y, z = v[i]; a = math.atan2(x, -y)
        return (a / th + 0.5, (z / CM - zc) / area[1] + 0.5)
    return uv

def _asa(R, H, mat, grosor=0.5, ancho=1.0, nombre="asa"):
    """Asa en la parte trasera (+Y), proporcional a la taza."""
    k = H / 9.5
    pts = [(R - .5, 7.9 * k), (R + 1.3 * ancho, 8.0 * k), (R + 2.8 * ancho, 7.3 * k), (R + 3.2 * ancho, 5.2 * k),
           (R + 2.5 * ancho, 3.2 * k), (R + 0.9 * ancho, 2.55 * k), (R - .5, 2.6 * k)]
    cu = bpy.data.curves.new(nombre, "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("NURBS"); sp.points.add(len(pts) - 1)
    for i, (yy, zz) in enumerate(pts):
        sp.points[i].co = (0, yy * CM, zz * CM, 1)
    sp.use_endpoint_u = True; sp.order_u = 4; sp.resolution_u = 24
    cu.bevel_mode = "ROUND"; cu.bevel_depth = grosor * CM; cu.bevel_resolution = 8
    ob = bpy.data.objects.new(nombre, cu); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat); ob.scale.x = 0.75
    return curva_a_malla(ob)

def _mat_ceramica(nombre, color, ruta=None):
    kw = {"Coat Weight": 1.0, "Coat Roughness": 0.03}
    if ruta:
        return material_impreso(nombre, ruta, color, rough=0.06, **kw)[0]
    return principled(nombre, color, 0.06, **kw)[0]

def _taza_base(diseno, ctx, R, H, area, nombre, mat_cuerpo, mat_asa, grosor_asa=0.5, ancho_asa=1.0):
    img, ppp = componer(diseno, area, ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_" + nombre, ctx["tmp"])
    v, f = torno(_perfil_taza(R, H), 160)
    cuerpo = objeto(nombre, v, f, _uv_cilindro(v, R, area, (0.4 + H) / 2), [mat_cuerpo(ruta)], angulo=50)
    asa = _asa(R, H, mat_asa, grosor_asa, ancho_asa)
    return [cuerpo, asa], ppp

VISTAS_TAZA = {"principal": (55, 74, 1.0), "frente": (0, 80, 1.0), "detalle": (-25, 62, 0.62)}

def taza(diseno, ctx):
    c = ctx["variante"]
    objs, ppp = _taza_base(diseno, ctx, 4.1, 9.5, (20, 8.5), "taza", lambda r: _mat_ceramica("ceramica", c, r), _mat_ceramica("asa", c))
    return dict(objs=objs, ppp=ppp, area=(20, 8.5), vistas=VISTAS_TAZA)

def tazon(diseno, ctx):
    c = ctx["variante"]
    objs, ppp = _taza_base(diseno, ctx, 4.35, 12.0, (23, 10), "tazon", lambda r: _mat_ceramica("ceramica", c, r),
                           _mat_ceramica("asa", c), 0.55, 1.1)
    return dict(objs=objs, ppp=ppp, area=(23, 10), vistas=VISTAS_TAZA)

def _liquido(R_int, z0, z1, mat, nombre="liquido"):
    v, f = torno([(0, z0), (R_int, z0), (R_int, z1), (0, z1)], 96)
    return objeto(nombre, v, f, mats=[mat], angulo=30)

def taza_magica(diseno, ctx):
    """Taza mágica: negra en frío; con líquido caliente aparece el estampado (estado frio | caliente | transicion)."""
    R, H, area = 4.1, 9.5, (20, 8.5); estado = ctx["variante"]
    def mat(ruta):
        m = bpy.data.materials.new("magica"); nt, out = nodos(m)
        p = nodo(nt, "ShaderNodeBsdfPrincipled", Roughness=0.1, **{"Coat Weight": 1.0, "Coat Roughness": 0.04})
        negro = lin("#141615")
        if estado == "frio":
            p.inputs["Base Color"].default_value = negro
        else:
            t = textura(nt, ruta); fac = t.outputs["Alpha"]
            if estado == "transicion":   # el calor sube con el líquido: se revela de abajo hacia arriba
                tc = nodo(nt, "ShaderNodeTexCoord"); sep = nodo(nt, "ShaderNodeSeparateXYZ")
                enlazar(nt, tc.outputs["Object"], sep.inputs[0])
                nz = nodo(nt, "ShaderNodeTexNoise", Scale=45.0, Detail=4.0); enlazar(nt, tc.outputs["Object"], nz.inputs["Vector"])
                ad = nodo(nt, "ShaderNodeMath", operation="MULTIPLY_ADD"); ad.inputs[1].default_value = 0.012
                enlazar(nt, nz.outputs["Fac"], ad.inputs[0]); enlazar(nt, sep.outputs["Z"], ad.inputs[2])
                z0 = H * 0.55 * CM
                mr = nodo(nt, "ShaderNodeMapRange", **{"From Min": z0 - 0.002, "From Max": z0 + 0.008, "To Min": 1.0, "To Max": 0.0})
                enlazar(nt, ad.outputs[0], mr.inputs["Value"])
                mul = nodo(nt, "ShaderNodeMath", operation="MULTIPLY")
                enlazar(nt, mr.outputs["Result"], mul.inputs[0]); enlazar(nt, t.outputs["Alpha"], mul.inputs[1]); fac = mul.outputs[0]
            enlazar(nt, mezcla_color(nt, fac, negro, t.outputs["Color"]), p.inputs["Base Color"])
        enlazar(nt, p.outputs[0], out.inputs[0])
        return m
    objs, ppp = _taza_base(diseno, ctx, R, H, area, "taza_magica", mat, principled("asa_negra", "#141615", 0.1, **{"Coat Weight": 1.0})[0])
    if estado != "frio":
        cafe, *_ = principled("cafe", "#2A1608", 0.03, IOR=1.33, **{"Coat Weight": 0.3})
        objs.append(_liquido(R - 0.335, H - 2.6, H - 1.3, cafe, "cafe"))
    return dict(objs=objs, ppp=ppp, area=area, vistas=VISTAS_TAZA)

def schopero(diseno, ctx):
    """Schopero de vidrio empavonado (esmerilado) sublimado; variante cerveza | vacio."""
    R, H, area = 4.3, 14.5, (21, 9)
    img, ppp = componer(diseno, area, ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_schopero", ctx["tmp"])
    perfil = [(0, 0), (R - .4, 0), (R - .1, .1), (R, .4), (R, H - .2), (R - .08, H), (R - .3, H), (R - .38, H - .2),
              (R - .38, 1.95), (R - .8, 1.72), (0, 1.66)]
    v, f = torno(perfil, 160)
    m, nt, p = principled("empavonado", "#F3F5F3", 0.36, IOR=1.5, **{"Transmission Weight": 1.0})
    t = textura(nt, ruta)
    enlazar(nt, mezcla_color(nt, t.outputs["Alpha"], lin("#F3F5F3"), t.outputs["Color"]), p.inputs["Base Color"])
    mr = nodo(nt, "ShaderNodeMapRange", **{"From Min": 0.0, "From Max": 1.0, "To Min": 1.0, "To Max": 0.2})
    enlazar(nt, t.outputs["Alpha"], mr.inputs["Value"]); enlazar(nt, mr.outputs["Result"], p.inputs["Transmission Weight"])
    vaso = objeto("schopero", v, f, _uv_cilindro(v, R, area, (1.95 + H) / 2), [m], angulo=40)
    esm, *_ = principled("empavonado_asa", "#F3F5F3", 0.36, IOR=1.5, **{"Transmission Weight": 1.0})
    asa = _asa(R, H, esm, 0.75, 1.2)
    objs = [vaso, asa]
    if ctx["variante"] == "cerveza":
        cer = bpy.data.materials.new("cerveza"); cnt, cout = nodos(cer)
        cp = nodo(cnt, "ShaderNodeBsdfPrincipled", Roughness=0.0, IOR=1.33, **{"Base Color": lin("#E8A93A"), "Transmission Weight": 1.0})
        va = nodo(cnt, "ShaderNodeVolumeAbsorption", Color=lin("#D98A1E"), Density=25.0)
        enlazar(cnt, cp.outputs[0], cout.inputs["Surface"]); enlazar(cnt, va.outputs[0], cout.inputs["Volume"])
        v2, f2 = torno([(0, 1.7), (R - .8, 1.75), (R - .41, 1.98), (R - .41, H - 2.7), (0, H - 2.7)], 128)
        objs.append(objeto("cerveza", v2, f2, mats=[cer], angulo=40))
        esp, ent, epn = principled("espuma", "#F6F0E1", 0.75, **{"Subsurface Weight": 0.4})
        relieve(ent, epn, 900, 0.5)
        v3, f3 = torno([(0, H - 2.7), (R - .41, H - 2.7), (R - .41, H - 0.9), (R - 1.0, H - 0.55), (R - 2.5, H - 0.4), (0, H - 0.38)], 128)
        objs.append(objeto("espuma", v3, f3, mats=[esp], angulo=60))
    return dict(objs=objs, ppp=ppp, area=area, vistas={"principal": (50, 76, 1.0), "frente": (0, 82, 1.0), "detalle": (-25, 66, 0.62)})

# ==================================================================  botones (chapita y llaveros)
def _cara_boton(ruta, a=2.9, hd=0.55, hl=0.45, nombre="cara"):
    """Cúpula impresa con el film que se dobla por el canto (uv por longitud de arco)."""
    R = (a * a + hd * hd) / (2 * hd); n, K = 128, 40
    verts, caras, uvs = [(0, 0, (hl + hd) * CM)], [], [(0.5, 0.5)]
    filas = []
    for k in range(1, K + 1):
        r = a * k / K; z = hl + math.sqrt(R * R - r * r) - (R - hd); s = R * math.asin(r / R)
        fila = []
        for i in range(n):
            t = 2 * math.pi * i / n
            fila.append(len(verts)); verts.append((r * math.cos(t) * CM, r * math.sin(t) * CM, z * CM))
            uvs.append((0.5 + s * math.cos(t) / 7, 0.5 + s * math.sin(t) / 7))
        filas.append(fila)
    s_borde = R * math.asin(a / R)
    for zz in (hl * 0.5, 0.0):
        fila = []
        for i in range(n):
            t = 2 * math.pi * i / n; s = s_borde + (hl - zz)
            fila.append(len(verts)); verts.append((a * math.cos(t) * CM, a * math.sin(t) * CM, zz * CM))
            uvs.append((0.5 + s * math.cos(t) / 7, 0.5 + s * math.sin(t) / 7))
        filas.append(fila)
    for i in range(n):
        caras.append((0, filas[0][i], filas[0][(i + 1) % n]))
    for A, B in zip(filas, filas[1:]):
        for i in range(n):
            j = (i + 1) % n; caras.append((A[i], B[i], B[j], A[j]))
    mat = material_impreso("film_" + nombre, ruta, "#FFFFFF", rough=0.05, **{"Coat Weight": 1.0, "Coat Roughness": 0.02})[0]
    return objeto(nombre, verts, caras, lambda i, pl: uvs[i], [mat], angulo=70)

def chapita(diseno, ctx):
    img, ppp = componer(diseno, (7, 7), ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_chapita", ctx["tmp"])
    ob = _cara_boton(ruta)
    met, *_ = principled("metal_reverso", ctx["variante"], 0.28, Metallic=1.0)
    bv, bf = torno([(0, 0.02), (2.9 * 0.97, 0.02), (2.9 * 0.97, 0.0), (0, 0.0)], 96)
    return dict(objs=[ob, objeto("dorso", bv, bf, mats=[met])], ppp=ppp, area=(7, 7),
                vistas={"principal": (20, 42, 1.0), "frente": (0, 8, 1.0), "detalle": (35, 62, 0.7)})

def _toro(Rm, rm, n=64, m=14):
    V, F = [], []
    for i in range(n):
        a = 2 * math.pi * i / n
        for j in range(m):
            b = 2 * math.pi * j / m; r = Rm + rm * math.cos(b)
            V.append((r * math.cos(a) * CM, r * math.sin(a) * CM, rm * math.sin(b) * CM))
    for i in range(n):
        for j in range(m):
            F.append((i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m))
    return V, F

def _transformar(objs, rot_z=0.0, voltear=False, dx=0.0, dy=0.0, dz=0.0):
    from mathutils import Matrix
    bpy.context.view_layer.update()  # matrix_world al día antes de componer
    M = Matrix.Translation((dx, dy, dz)) @ Matrix.Rotation(rot_z, 4, "Z")
    if voltear:
        M = M @ Matrix.Rotation(math.pi, 4, "Y")
    for o in objs:
        o.matrix_world = M @ o.matrix_world

def _unidad_llavero(ruta, ctx, tipo, voltear, sufijo):
    a = 2.85; base = 0.42
    cara = _cara_boton(ruta, a, 0.5, 0.33, "cara" + sufijo); cara.location.z = base * CM
    acero, *_ = principled("acero" + sufijo, "#C9CCD0" if ctx["variante"] != "negro" else "#2A2C2B", 0.22, Metallic=1.0)
    if tipo == "destapador":
        carc_m = acero
    else:
        carc_m = principled("plastico" + sufijo, "#F4F3EF" if ctx["variante"] == "blanco" else "#1F2120", 0.3, **{"Coat Weight": 0.4})[0]
    perfil = [(0, 0.03), (a + .07, 0), (a + .2, .06), (a + .26, .2), (a + .26, .55), (a + .2, .7), (a + .08, .76),
              (a - .03, .7), (a - .03, .45), (0, base)]
    cv, cf = torno(perfil, 128)
    carcasa = objeto("carcasa" + sufijo, cv, cf, mats=[carc_m], angulo=35)
    objs = [cara, carcasa]
    if tipo == "espejo":
        esp, *_ = principled("espejo" + sufijo, "#ECEEF0", 0.0, Metallic=1.0)
        ev, ef = torno([(0, -0.01), (a - .12, -0.01), (a - .12, 0.04), (0, 0.04)], 96)
        objs.append(objeto("espejo" + sufijo, ev, ef, mats=[esp]))
    else:
        pv, pf = torno([(0, -0.18), (a + .12, -0.18), (a + .2, -0.1), (a + .2, 0.03), (0, 0.03)], 128)
        placa = objeto("placa" + sufijo, pv, pf, mats=[acero])
        corte = bpy.data.objects.new("corte" + sufijo, bpy.data.meshes.new("corte" + sufijo))
        bpy.context.scene.collection.objects.link(corte)
        import bmesh as _bm
        bm = _bm.new(); _bm.ops.create_cube(bm, size=1.0); bm.to_mesh(corte.data); bm.free()
        corte.scale = (2.6 * CM, 0.95 * CM, 0.6 * CM); corte.location = (0, -1.05 * CM, 0)
        corte.hide_render = True; corte.display_type = "WIRE"
        bo = placa.modifiers.new("ranura", "BOOLEAN"); bo.operation = "DIFFERENCE"; bo.object = corte
        try:
            bo.solver = "EXACT"
        except Exception:
            pass
        labio = objeto("labio" + sufijo, *[[(x * CM, y * CM, z * CM) for x, y, z in
                       [(-1.0, -.66, -.18), (1.0, -.66, -.18), (1.0, -.4, -.18), (-1.0, -.4, -.18),
                        (-1.0, -.72, -.42), (1.0, -.72, -.42), (1.0, -.5, -.36), (-1.0, -.5, -.36)]],
                       [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]], mats=[acero], liso=False)
        objs += [placa, labio]
    # argolla: ojal en la carcasa + anillo partido
    tv, tf = _toro(0.32, 0.075, 32, 10)
    ojal = objeto("ojal" + sufijo, tv, tf, mats=[acero]); ojal.rotation_euler = (0, math.pi / 2, 0)
    ojal.location = (0, (a + 0.45) * CM, 0.38 * CM)
    objs.append(ojal)
    _transformar(objs, voltear=voltear, dz=(1.3 * CM if voltear else 0.0))
    rv, rf = _toro(1.25, 0.09, 72, 12)
    anillo = objeto("anillo" + sufijo, rv, rf, mats=[acero])
    anillo.location = (0, (a + 0.45 + 1.2) * CM, 0.09 * CM)
    anillo.rotation_euler = (0.06, 0, 0)
    objs.append(anillo)
    return objs

def _llavero(diseno, ctx, tipo):
    img, ppp = componer(diseno, (7, 7), ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_llavero_" + tipo, ctx["tmp"])
    A = _unidad_llavero(ruta, ctx, tipo, False, "_a"); _transformar(A, rot_z=math.radians(14), dx=-3.7 * CM, dy=-0.6 * CM)
    B = _unidad_llavero(ruta, ctx, tipo, True, "_b"); _transformar(B, rot_z=math.radians(-24), dx=4.0 * CM, dy=0.8 * CM)
    return dict(objs=A + B, ppp=ppp, area=(7, 7),
                vistas={"principal": (16, 46, 1.0), "frente": (0, 10, 1.0), "detalle": (30, 58, 0.62)}, centro_det=(-3.7 * CM, -0.6 * CM))

def llavero_destapador(diseno, ctx):
    return _llavero(diseno, ctx, "destapador")

def llavero_espejo(diseno, ctx):
    return _llavero(diseno, ctx, "espejo")

# ==================================================================  prendas simuladas (polerón)
def _simular_prenda(P, ctx, caja_xy, paso=1.1, presion=0.32, cuadros=40):
    """Dos paños (frente/espalda) cosidos por el borde, inflados con tela simulada.
    Devuelve rest (cm, 2D), co (m, 3D deformado), caras, máscara de frente."""
    x0, x1, y0, y1 = caja_xy
    xs = np.arange(x0, x1 + 0.01, paso); ys = np.arange(y0, y1 + 0.01, paso)
    G = np.stack(np.meshgrid(xs, ys), -1).reshape(-1, 2); nx = len(xs)
    dentro = _dentro(G, P); d, proj = _dist_segmentos(G, P)
    caras, usar = [], np.zeros(len(G), bool)
    for j in range(len(ys) - 1):
        for i in range(nx - 1):
            q = (j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i)
            if dentro[list(q)].sum() >= 2:
                caras.append(q); usar[list(q)] = True
    Q = G.copy(); Q[~dentro] = proj[~dentro]
    idx = np.where(usar)[0]; nV = len(idx); remap = -np.ones(len(G), int); remap[idx] = np.arange(nV)
    Q = Q[idx]; borde = ~dentro[idx]
    rng = np.random.default_rng(ctx.get("semilla", 11))
    V = [(x * CM, y * CM, 0.3 * CM + rng.normal(0, 0.05) * CM) for x, y in Q]
    espalda = np.arange(nV)
    for k in range(nV):
        if not borde[k]:
            espalda[k] = len(V); V.append((Q[k, 0] * CM, Q[k, 1] * CM, -0.3 * CM))
    F = [tuple(remap[list(q)]) for q in caras] + [tuple(espalda[remap[list(q)]][::-1]) for q in caras]
    F = [f for f in F if len(set(f)) == 4]
    ob = objeto("prenda_sim", V, F, liso=True)
    cl = ob.modifiers.new("tela", "CLOTH"); s = cl.settings
    s.quality = 6; s.mass = 0.2; s.air_damping = 2.0
    s.tension_stiffness = 15; s.compression_stiffness = 15; s.shear_stiffness = 6; s.bending_stiffness = 0.12
    s.use_pressure = True; s.uniform_pressure_force = presion; s.effector_weights.gravity = 0.0; s.shrink_min = 0.03
    cl.point_cache.frame_start = 1; cl.point_cache.frame_end = cuadros
    sc = bpy.context.scene
    for fr in range(1, cuadros + 1):
        sc.frame_set(fr)
    me_ev = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    co = np.array([v.co[:] for v in me_ev.vertices]); bpy.data.objects.remove(ob); sc.frame_set(1)
    piso = np.percentile(co[:, 2], 8)
    co[:, 2] = np.where(co[:, 2] < piso, piso + (co[:, 2] - piso) * 0.08, co[:, 2])
    co[:, 2] -= co[:, 2].min() - 0.05 * CM
    rest = np.array(V)[:, :2] / CM
    frente = np.zeros(len(V), bool); frente[:nV] = True
    return rest, co, F, frente

def _sobre_superficie(pts, rest, co, frente, alza=0.2):
    """Lleva puntos 2D (cm, en el patrón) a la superficie ya deformada."""
    fr = np.where(frente)[0]; out = []
    for xx, yy in pts:
        dd = np.hypot(rest[fr, 0] - xx, rest[fr, 1] - yy); o = np.argsort(dd)[:4]
        w = 1 / (dd[o] + 0.05); p = (co[fr[o]] * w[:, None]).sum(0) / w.sum()
        out.append((p[0], p[1], p[2] + alza * CM))
    return out

def _tubo(nombre, puntos3d, radio, mat, escala_z=1.0):
    cu = bpy.data.curves.new(nombre, "CURVE"); cu.dimensions = "3D"
    sp = cu.splines.new("POLY"); sp.points.add(len(puntos3d) - 1)
    for k, p in enumerate(puntos3d):
        sp.points[k].co = (p[0], p[1], p[2], 1)
    cu.bevel_depth = radio * CM; cu.bevel_resolution = 3
    ob = bpy.data.objects.new(nombre, cu); bpy.context.scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    if escala_z != 1.0:
        zc = sum(p[2] for p in puntos3d) / len(puntos3d)
        ob.location.z = zc * (1 - escala_z); ob.scale.z = escala_z
    return curva_a_malla(ob)

def _densificar(pts, paso=0.4):
    P = np.array(list(pts) + [pts[0]], float); out = []
    for a, b in zip(P, P[1:]):
        k = max(1, int(np.linalg.norm(b - a) / paso))
        out += [a + (b - a) * t for t in np.linspace(0, 1, k, endpoint=False)]
    return np.array(out)

def silueta_poleron():
    der = [(0, -38.5)] + _bezier((0, -38.5), (14, -38.8), (28, -38), 10) + [(29.5, 12)]
    der += [(49, -33), (59, -27)] + _bezier((59, -27), (47, 8), (25, 31), 18) + [(12, 35)]
    der += _bezier((12, 35), (17, 50), (9, 63), 14) + _bezier((9, 63), (5, 65.5), (0, 65.5), 6)
    izq = [(-x, y) for x, y in reversed(der[1:-1])]
    return _densificar(der + izq, 0.4)

def poleron(diseno, ctx):
    """Polerón canguro en flat-lay: capucha, bolsillo canguro cosido, cordones y puños acanalados."""
    area = (28, 24); pc = 7.0
    img, ppp = componer(diseno, area, ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_poleron", ctx["tmp"])
    P = silueta_poleron()
    rest, co, F, frente = _simular_prenda(P, ctx, (-62, 62, -40, 67), paso=1.1, presion=0.28)
    X, Y = rest[:, 0], rest[:, 1]
    capucha = ((X / 8.0) ** 2 + ((Y - 47) / 12.5) ** 2 < 1) & (Y > 35.5)
    ocultar = [all(capucha[i] and frente[i] for i in f) for f in F]
    F2 = [f for f, o in zip(F, ocultar) if not o]
    def d_seg(px, py, a, b):
        a, b = np.array(a), np.array(b); ab = b - a
        t = np.clip(((px - a[0]) * ab[0] + (py - a[1]) * ab[1]) / (ab @ ab), 0, 1)
        return np.hypot(px - (a[0] + t * ab[0]), py - (a[1] + t * ab[1]))
    rib = (Y < -33) & (np.abs(X) < 30)
    rib |= d_seg(X, Y, (49, -33), (59, -27)) < 5.5
    rib |= d_seg(X, Y, (-49, -33), (-59, -27)) < 5.5
    color = ctx["variante"]; base_c = lin(color)
    m = bpy.data.materials.new("felpa"); nt, out = nodos(m)
    p = nodo(nt, "ShaderNodeBsdfPrincipled", Roughness=0.93, **{"Sheen Weight": 0.8, "Sheen Roughness": 0.5})
    t = textura(nt, ruta)
    a_int = nodo(nt, "ShaderNodeAttribute", attribute_name="interior")
    a_rib = nodo(nt, "ShaderNodeAttribute", attribute_name="rib")
    c1 = mezcla_color(nt, a_int.outputs["Fac"], base_c, tuple(c * 0.6 for c in base_c[:3]) + (1,))
    c2 = mezcla_color(nt, a_rib.outputs["Fac"], c1, tuple(c * 0.9 for c in base_c[:3]) + (1,))
    tinta = nodo(nt, "ShaderNodeMath", operation="MULTIPLY"); tinta.inputs[1].default_value = 0.96
    enlazar(nt, t.outputs["Alpha"], tinta.inputs[0])
    enlazar(nt, mezcla_color(nt, tinta.outputs[0], c2, t.outputs["Color"]), p.inputs["Base Color"])
    enlazar(nt, p.outputs[0], out.inputs[0])
    tc = nodo(nt, "ShaderNodeTexCoord")
    nz = nodo(nt, "ShaderNodeTexNoise", Scale=1800.0, Detail=4.0); enlazar(nt, tc.outputs["Object"], nz.inputs["Vector"])
    wv = nodo(nt, "ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", Scale=260.0); enlazar(nt, tc.outputs["Object"], wv.inputs["Vector"])
    rr = nodo(nt, "ShaderNodeMath", operation="MULTIPLY"); enlazar(nt, wv.outputs["Fac"], rr.inputs[0]); enlazar(nt, a_rib.outputs["Fac"], rr.inputs[1])
    hh = nodo(nt, "ShaderNodeMath", operation="ADD"); enlazar(nt, nz.outputs["Fac"], hh.inputs[0]); enlazar(nt, rr.outputs[0], hh.inputs[1])
    bp = nodo(nt, "ShaderNodeBump", Strength=0.35, Distance=0.0006); enlazar(nt, hh.outputs[0], bp.inputs["Height"]); enlazar(nt, bp.outputs["Normal"], p.inputs["Normal"])
    def uv(i, pl):
        if not frente[i]:
            return (-3, -3)
        return (rest[i, 0] / area[0] + 0.5, (rest[i, 1] - pc) / area[1] + 0.5)
    ob = objeto("poleron", co, F2, uv, [m], angulo=80)
    for nombre, val in (("interior", capucha & ~frente), ("rib", rib)):
        at = ob.data.attributes.new(nombre, "FLOAT", "POINT"); at.data.foreach_set("value", val.astype(np.float32))
    ob.modifiers.new("suave", "SUBSURF").render_levels = 2
    objs = [ob]
    # bolsillo canguro: paño encima siguiendo la tela
    pk = [(-18, -31.5), (18, -31.5), (18, -23)] + _bezier((18, -23), (13.5, -19), (12.5, -12), 10)[1:] + [(-12.5, -12)] + \
         _bezier((-12.5, -12), (-13.5, -19), (-18, -23), 10)[1:]
    pkd = _densificar(pk, 0.5)
    dentro_pk = _dentro(rest, pkd) & frente
    caras_pk = [f for f in F2 if all(dentro_pk[i] for i in f)]
    usados = sorted({i for f in caras_pk for i in f}); mp = {v: k for k, v in enumerate(usados)}
    Vp = [(co[i, 0], co[i, 1], co[i, 2] + 0.32 * CM) for i in usados]
    bols = objeto("bolsillo", Vp, [tuple(mp[i] for i in f) for f in caras_pk], lambda i, pl: (-3, -3), [m], angulo=80)
    for nombre in ("interior", "rib"):
        bols.data.attributes.new(nombre, "FLOAT", "POINT")
    so = bols.modifiers.new("grosor", "SOLIDIFY"); so.thickness = 0.2 * CM; so.offset = -1
    objs.append(bols)
    costura, *_ = principled("costura", tuple(c * 0.75 for c in base_c[:3]) + (1,), 0.9)
    sombra, *_ = principled("boca_bolsillo", tuple(c * 0.35 for c in base_c[:3]) + (1,), 0.95)
    for k, seg in enumerate(([(-18, -31.2), (18, -31.2)], [(12.5, -12.3), (-12.5, -12.3)])):
        pts = np.linspace(seg[0], seg[1], 40)
        objs.append(_tubo(f"costura{k}", _sobre_superficie(pts, rest, co, frente, 0.55), 0.06, costura))
    for k, sgn in enumerate((1, -1)):
        boca = [(sgn * x, y) for x, y in _bezier((18, -23), (13.5, -19), (12.5, -12), 20)]
        objs.append(_tubo(f"boca{k}", _sobre_superficie(boca, rest, co, frente, 0.5), 0.18, sombra, 0.5))
    # cordones con puntera metálica
    cordon, *_ = principled("cordon", tuple(min(1, c * 1.15) for c in base_c[:3]) + (1,), 0.8)
    metal, *_ = principled("puntera", "#C9CCD0", 0.25, Metallic=1.0)
    rng = np.random.default_rng(5)
    for sgn in (1, -1):
        ys = np.linspace(35.0, 13.0, 40)
        xs = sgn * (4.0 + 1.2 * np.sin(np.linspace(0, 2.4, 40)) + rng.normal(0, 0.05, 40))
        pts3 = _sobre_superficie(list(zip(xs, ys)), rest, co, frente, 0.55)
        objs.append(_tubo(f"cordon{sgn}", pts3[:-4], 0.28, cordon))
        objs.append(_tubo(f"puntera{sgn}", pts3[-5:], 0.33, metal))
    # borde de la capucha (ribete)
    ribete = [(8.0 * math.sin(a), 47 + 12.5 * math.cos(a)) for a in np.linspace(-2.2, 2.2, 60)]
    objs.append(_tubo("ribete", _sobre_superficie(ribete, rest, co, frente, 0.25), 0.45, principled("ribete", tuple(c * 0.92 for c in base_c[:3]) + (1,), 0.95)[0], 0.6))
    return dict(objs=objs, ppp=ppp, area=area,
                vistas={"principal": (0, 20, 0.95), "frente": (0, 2, 1.0), "detalle": (12, 32, 0.45)}, centro_det=(0, 2 * CM))

# ==================================================================  funda de notebook
def funda(diseno, ctx):
    """Funda de neopreno acolchada con cierre; variante 13 | 15 (pulgadas)."""
    w, h = (39, 28) if ctx["variante"] == "15" else (35, 25)
    img, ppp = componer(diseno, (w, h), ctx["encaje"], ctx["fondo_area"])
    ruta = guardar_tmp(img, "area_funda", ctx["tmp"])
    P = _densificar(contorno_redondeado(w, h, 2.6), 0.35)
    paso = 0.5; t = 1.05; r_b = 1.3
    xs = np.arange(-w / 2 - 1, w / 2 + 1.01, paso); ys = np.arange(-h / 2 - 1, h / 2 + 1.01, paso)
    G = np.stack(np.meshgrid(xs, ys), -1).reshape(-1, 2); nx = len(xs)
    dentro = _dentro(G, P); d, proj = _dist_segmentos(G, P)
    caras, usar = [], np.zeros(len(G), bool)
    for j in range(len(ys) - 1):
        for i in range(nx - 1):
            q = (j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i)
            if dentro[list(q)].sum() >= 2:
                caras.append(q); usar[list(q)] = True
    Q = G.copy(); Q[~dentro] = proj[~dentro]; d[~dentro] = 0
    idx = np.where(usar)[0]; nV = len(idx); remap = -np.ones(len(G), int); remap[idx] = np.arange(nV)
    Q = Q[idx]; d = d[idx]; borde = ~dentro[idx]
    rng = np.random.default_rng(3)
    perfil = t * np.sqrt(np.clip(1 - (1 - np.minimum(d, r_b) / r_b) ** 2, 0, 1))
    ondula = 0.05 * np.sin(Q[:, 0] * 0.31 + 1) * np.sin(Q[:, 1] * 0.27) * np.clip(d / 3, 0, 1)
    ztop = perfil + ondula
    V = [(x * CM, y * CM, (t + z) * CM) for (x, y), z in zip(Q, ztop)]
    abajo = np.arange(nV)
    for k in range(nV):
        if not borde[k]:
            abajo[k] = len(V); V.append((Q[k, 0] * CM, Q[k, 1] * CM, (t - perfil[k]) * CM))
    Fs = [tuple(remap[list(q)]) for q in caras]; Fi = [tuple(abajo[remap[list(q)]][::-1]) for q in caras]
    Fall = [f for f in Fs + Fi if len(set(f)) == 4]
    top = np.zeros(len(V), bool); top[:nV] = True
    def uv(i, pl):
        if not top[i]:
            return (-3, -3)
        x, y = V[i][0] / CM, V[i][1] / CM
        return (x / w + 0.5, y / h + 0.5)
    neo, nt, p, tx = material_impreso("neopreno", ruta, "#F4F3EF", rough=0.72, **{"Sheen Weight": 0.3})
    relieve(nt, p, 1400, 0.12)
    ob = objeto("funda", V, Fall, uv, [neo], angulo=80)
    ob.modifiers.new("suave", "SUBSURF").render_levels = 1
    # cierre: cinta + dientes alrededor de 3 lados, a media altura
    cz = t * CM
    ruta_c = [p_ for p_ in contorno_redondeado(w + 0.3, h + 0.3, 2.7, 14) if p_[1] > -h / 2 + 5]
    pts = np.array(ruta_c)  # ya viene ordenado: lado derecho → arriba → lado izquierdo
    camino = [(x * CM, y * CM, cz) for x, y in pts]
    cinta, cnt, cpn = principled("cinta", "#1F2120", 0.75)
    relieve(cnt, cpn, 1600, 0.6)
    objs = [ob, _tubo("cierre", camino, 0.32, cinta, 0.45)]
    dient, *_ = principled("dientes", "#2B2D2C", 0.35, **{"Coat Weight": 0.5})
    objs.append(_tubo("dientes", [(x, y, z + 0.02 * CM) for x, y, z in camino], 0.16, dient, 0.8))
    metal, *_ = principled("carro", "#C9CCD0", 0.2, Metallic=1.0)
    x0, y0 = pts[0]
    tirador = objeto("tirador", *[[((x0 + x) * CM, (y0 + y) * CM, cz + z * CM) for x, y, z in
                     [(-.55, -.3, -.18), (.55, -.3, -.18), (.55, .3, -.18), (-.55, .3, -.18), (-.45, -.25, .22), (.45, -.25, .22), (.45, .25, .22), (-.45, .25, .22)]],
                     [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]], mats=[metal], liso=False)
    tv, tf = _toro(0.9, 0.12, 48, 10)
    lengueta = objeto("lengueta", tv, tf, mats=[metal]); lengueta.scale = (0.55, 1.0, 1.0)
    lengueta.location = ((x0 - 0.2) * CM, (y0 + 1.1) * CM, (t + 0.3) * CM); lengueta.rotation_euler = (0.25, 0, 0.3)
    objs += [tirador, lengueta]
    return dict(objs=objs, ppp=ppp, area=(w, h),
                vistas={"principal": (18, 44, 1.0), "frente": (0, 4, 1.0), "detalle": (35, 60, 0.5)})

# ==================================================================  ambientación (utilería)
def _mat_composta():
    m = bpy.data.materials.new("composta"); nt2, out = nodos(m)
    p2 = nodo(nt2, "ShaderNodeBsdfPrincipled", Roughness=0.95)
    tc = nodo(nt2, "ShaderNodeTexCoord"); vo = nodo(nt2, "ShaderNodeTexVoronoi", Scale=180.0)
    nz = nodo(nt2, "ShaderNodeTexNoise", Scale=60.0, Detail=10.0)
    enlazar(nt2, tc.outputs["Object"], vo.inputs["Vector"]); enlazar(nt2, tc.outputs["Object"], nz.inputs["Vector"])
    ramp = nodo(nt2, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin("#3A281C"); ramp.color_ramp.elements[1].color = lin("#7A5A40")
    enlazar(nt2, nz.outputs["Fac"], ramp.inputs["Fac"]); enlazar(nt2, ramp.outputs["Color"], p2.inputs["Base Color"])
    b = nodo(nt2, "ShaderNodeBump", Strength=0.9, Distance=0.002); enlazar(nt2, vo.outputs["Distance"], b.inputs["Height"])
    enlazar(nt2, b.outputs["Normal"], p2.inputs["Normal"]); enlazar(nt2, p2.outputs[0], out.inputs[0])
    return m

def _mat_madera():
    m, nt, p = principled("madera", "#9A7B5E", 0.5, **{"Coat Weight": 0.1})
    tc = nodo(nt, "ShaderNodeTexCoord"); mp = nodo(nt, "ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (2.5, 60.0, 60.0)
    enlazar(nt, tc.outputs["Object"], mp.inputs["Vector"])
    nz = nodo(nt, "ShaderNodeTexNoise", Scale=1.2, Detail=12.0, Distortion=2.5); enlazar(nt, mp.outputs["Vector"], nz.inputs["Vector"])
    ramp = nodo(nt, "ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = lin("#6E5440"); ramp.color_ramp.elements[1].color = lin("#B39272")
    enlazar(nt, nz.outputs["Fac"], ramp.inputs["Fac"]); enlazar(nt, ramp.outputs["Color"], p.inputs["Base Color"])
    b = nodo(nt, "ShaderNodeBump", Strength=0.12, Distance=0.001); enlazar(nt, nz.outputs["Fac"], b.inputs["Height"]); enlazar(nt, b.outputs["Normal"], p.inputs["Normal"])
    return m

def _mat_hoja(nombre="hoja", color="#3E6B4D"):
    m, nt, p = principled(nombre, color, 0.42, **{"Subsurface Weight": 0.15, "Coat Weight": 0.2})
    uvn = nodo(nt, "ShaderNodeUVMap"); sep = nodo(nt, "ShaderNodeSeparateXYZ"); enlazar(nt, uvn.outputs["UV"], sep.inputs[0])
    ab = nodo(nt, "ShaderNodeMath", operation="SUBTRACT"); ab.inputs[1].default_value = 0.5; enlazar(nt, sep.outputs["X"], ab.inputs[0])
    ab2 = nodo(nt, "ShaderNodeMath", operation="ABSOLUTE"); enlazar(nt, ab.outputs[0], ab2.inputs[0])
    mr = nodo(nt, "ShaderNodeMapRange", **{"From Min": 0.0, "From Max": 0.05, "To Min": 1.0, "To Max": 0.0}); enlazar(nt, ab2.outputs[0], mr.inputs["Value"])
    tc = nodo(nt, "ShaderNodeTexCoord"); nz = nodo(nt, "ShaderNodeTexNoise", Scale=30.0); enlazar(nt, tc.outputs["Object"], nz.inputs["Vector"])
    c0 = mezcla_color(nt, nz.outputs["Fac"], tuple(c * 0.8 for c in lin(color)[:3]) + (1,), tuple(min(1, c * 1.25) for c in lin(color)[:3]) + (1,))
    enlazar(nt, mezcla_color(nt, mr.outputs["Result"], c0, lin("#8FAF7E")), p.inputs["Base Color"])
    return m

def _malla_hoja(L, W, curv, pliegue, nu=18, nv=6):
    V, F, U = [], [], []
    for i in range(nu + 1):
        u = i / nu; ww = W * (math.sin(math.pi * u) ** 0.75) * (1 - 0.25 * u)
        for j in range(nv + 1):
            v = -1 + 2 * j / nv
            V.append((v * ww / 2 * CM, u * L * CM, (curv * L * u * u + pliegue * W * abs(v) * math.sin(math.pi * u) * 0.5) * CM))
            U.append((j / nv, u))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j; F.append((a, a + 1, a + nv + 2, a + nv + 1))
    return V, F, U

def _hoja(nombre, L, W, curv, pliegue, mat, loc, rot):
    V, F, U = _malla_hoja(L, W, curv, pliegue)
    ob = objeto(nombre, V, F, lambda i, pl: U[i], [mat], angulo=80)
    ob.location = loc; ob.rotation_euler = rot
    return ob

def planta(pos, rp, rng, mats):
    """Maceta de terracota con tierra y follaje (rp = radio superior de la maceta, cm)."""
    h = rp * 1.55; r0 = rp * 0.74; x, y = pos
    perfil = [(0, 0), (r0, 0), (r0 + .08, .12), (rp - .1, h - 1.3), (rp + .35, h - 1.3), (rp + .4, h - 1.1), (rp + .4, h),
              (rp - .3, h), (rp - .45, h - 1.5), (0, h - 1.5)]
    v, f = torno(perfil, 96)
    mac = objeto("maceta", v, f, mats=[mats["terracota"]], angulo=50); mac.location = (x, y, 0)
    v, f = torno([(0, h - 1.55), (rp - .45, h - 1.55), (rp - .5, h - 1.1), (rp * .5, h - 0.95), (0, h - 0.9)], 64)
    t = objeto("tierra_maceta", v, f, mats=[mats["composta"]]); t.location = (x, y, 0)
    objs = [mac, t]
    n = int(rng.integers(15, 20)); oro = math.radians(137.5)
    tonos = [mats["hoja"], mats.get("hoja2", mats["hoja"])]
    for k in range(n):
        L = rp * rng.uniform(1.6, 2.9) * (0.7 + 0.3 * k / n); W = L * rng.uniform(0.16, 0.24)
        el = math.radians(rng.uniform(38, 82)); az = k * oro + rng.uniform(-0.2, 0.2)
        objs.append(_hoja(f"hoja{k}", L, W, -rng.uniform(0.12, 0.35), 0.4, tonos[k % 2],
                          (x + 0.3 * CM * math.cos(az), y + 0.3 * CM * math.sin(az), (h - 1.0) * CM), (el, 0, az - math.pi / 2)))
    return objs

def _malla_grano():
    V, F = [], []; nu, nv = 14, 20
    for i in range(nu + 1):
        th = math.pi * i / nu
        for j in range(nv):
            ph = 2 * math.pi * j / nv
            x, y, z = 0.55 * math.sin(th) * math.cos(ph), 0.42 * math.sin(th) * math.sin(ph), 0.3 * math.cos(th)
            if z > 0:
                z -= 0.09 * math.exp(-(x / 0.07) ** 2) * (z / 0.3)
            V.append((x * CM, y * CM, (z + 0.25) * CM))
    for i in range(nu):
        for j in range(nv):
            a = i * nv + j; b = i * nv + (j + 1) % nv; F.append((a, b, b + nv, a + nv))
    return V, F

def granos_cafe(centro, radio, n, rng, mat):
    V, F = _malla_grano(); objs = []
    base = objeto("grano", V, F, mats=[mat], angulo=80); me = base.data
    for k in range(n):
        o = base if k == 0 else bpy.data.objects.new(f"grano{k}", me)
        if k:
            bpy.context.scene.collection.objects.link(o)
        r = radio * math.sqrt(rng.uniform(0, 1)); a = rng.uniform(0, 2 * math.pi)
        o.location = (centro[0] + r * math.cos(a), centro[1] + r * math.sin(a), 0)
        voltear = rng.uniform() < 0.35
        o.rotation_euler = (math.pi if voltear else rng.uniform(-0.15, 0.15), rng.uniform(-0.15, 0.15), rng.uniform(0, 6.3))
        if voltear:
            o.location.z = 0.55 * CM
        s = rng.uniform(0.9, 1.1); o.scale = (s, s, s); objs.append(o)
    return objs

def piedra(nombre, pos, tam, rng, mat):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    fa = [rng.uniform(1, 3, 3) for _ in range(3)]; ph = [rng.uniform(0, 6, 3) for _ in range(3)]
    for vtx in bm.verts:
        c = vtx.co; k = 1 + sum(0.07 * math.sin(f[0] * c.x + f[1] * c.y + f[2] * c.z + p[0]) for f, p in zip(fa, ph))
        vtx.co = Vector((c.x * tam[0] * k, c.y * tam[1] * k, c.z * tam[2] * k)) * CM
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    for pl in me.polygons:
        pl.use_smooth = True
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    o.location = (pos[0], pos[1], tam[2] * 0.75 * CM); o.rotation_euler = (0, 0, rng.uniform(0, 6.3))
    return o

def monticulo(pos, R, h, rng, mat):
    nr, na = 24, 64; V = [(0, 0, h * CM)]; F = []
    for i in range(1, nr + 1):
        r = R * i / nr
        for j in range(na):
            a = 2 * math.pi * j / na
            z = h * math.exp(-(r / (R * 0.5)) ** 2) * (1 + 0.12 * math.sin(5 * a + i)) + rng.normal(0, 0.03)
            V.append((r * math.cos(a) * CM, r * math.sin(a) * CM, max(0.0, z) * CM))
    for j in range(na):
        F.append((0, 1 + j, 1 + (j + 1) % na))
    for i in range(nr - 1):
        for j in range(na):
            a = 1 + i * na + j; b = 1 + i * na + (j + 1) % na; F.append((a, a + na, b + na, b))
    o = objeto("monticulo", V, F, mats=[mat], angulo=80); o.location = (pos[0], pos[1], 0)
    return o

def lapiz(pos, rot, mats):
    v, f = torno([(0, 0), (0.38, 0), (0.38, 15), (0, 15)], 6)
    cuerpo = objeto("lapiz", v, f, mats=[mats["verde_lacado"]], liso=False)
    v, f = torno([(0, 15), (0.37, 15), (0.1, 17.0), (0, 17.0)], 24); punta = objeto("punta", v, f, mats=[mats["madera_clara"]])
    v, f = torno([(0, 17.0), (0.1, 17.0), (0, 17.45)], 16); mina = objeto("mina", v, f, mats=[mats["grafito"]])
    v, f = torno([(0, -1.2), (0.4, -1.2), (0.4, 0.2), (0, 0.2)], 24); vir = objeto("virola", v, f, mats=[mats["metal"]])
    v, f = torno([(0, -2.0), (0.36, -2.0), (0.38, -1.2), (0, -1.2)], 24); goma = objeto("goma", v, f, mats=[mats["goma_borrar"]])
    objs = [cuerpo, punta, mina, vir, goma]
    from mathutils import Matrix
    M = Matrix.Translation((pos[0], pos[1], 0.4 * CM)) @ Matrix.Rotation(rot, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Translation((0, 0, -7.5 * CM))
    for o in objs:
        o.matrix_world = M @ o.matrix_world
    return objs

def taza_lisa(pos, rot, color="ceramica"):
    v, f = torno(_perfil_taza(4.1, 9.5), 128)
    c = objeto("taza_lisa", v, f, mats=[_mat_ceramica("ceramica_lisa", color)], angulo=50)
    a = _asa(4.1, 9.5, _mat_ceramica("ceramica_lisa_asa", color))
    _transformar([c, a], rot_z=rot, dx=pos[0], dy=pos[1])
    return [c, a]

AMBIENTE_POR_PRODUCTO = {"taza": "cafe", "tazon": "cafe", "taza_magica": "cafe", "schopero": "cafe", "frasco": "natural",
                         "polera": "flatlay", "poleron": "flatlay", "chapita": "flatlay", "llavero_destapador": "flatlay",
                         "llavero_espejo": "flatlay", "mousepad": "escritorio", "funda": "escritorio", "lienzo": "pared"}
AMBIENTES = ["auto", "estudio", "cafe", "natural", "flatlay", "escritorio", "pared"]

def ambientar(preset, info, centro, S, az_cam, semilla=7):
    """Coloca utilería de marca alrededor del producto, ubicada según la cámara (atrás/izquierda/derecha)."""
    if preset == "estudio":
        return
    rng = np.random.default_rng(semilla)
    mn, mx = caja(info["objs"])
    Rp = max(mx.x - mn.x, mx.y - mn.y) / 2 / CM   # radio de la huella del producto (cm)
    a = math.radians(az_cam)
    der = np.array([math.cos(a), math.sin(a)]); fondo = np.array([-math.sin(a), math.cos(a)])
    c0 = np.array([centro.x, centro.y]) / CM
    def P(dx, dy):
        q = (c0 + der * dx + fondo * dy) * CM; return (q[0], q[1])
    mats = dict(terracota=principled("terracota", "#C07D58", 0.85)[0], composta=_mat_composta(), hoja=_mat_hoja(), hoja2=_mat_hoja("hoja2", "#2F5A44"),
                verde_lacado=principled("verde_lacado", "#1D3C34", 0.25, **{"Coat Weight": 0.6})[0],
                madera_clara=principled("madera_clara", "#D9B98F", 0.7)[0], grafito=principled("grafito", "#333333", 0.4, Metallic=0.6)[0],
                metal=principled("metal", "#C9CCD0", 0.25, Metallic=1.0)[0], goma_borrar=principled("goma_borrar", "#C07D58", 0.8)[0])
    piedra_m, pnt, pp = principled("piedra", "#A49C8F", 0.75); relieve(pnt, pp, 300, 0.3)
    cafe_m, *_ = principled("grano_cafe", "#4A2C1A", 0.32, **{"Coat Weight": 0.3})
    rp = float(np.clip(Rp * 0.42, 4.5, 11.0))
    if preset == "cafe":
        planta(P(-(Rp + rp + 4), Rp * 1.4), rp, rng, mats)
        granos_cafe(P(Rp * 1.35, -Rp * 0.55), Rp * 0.55 * CM, 22, rng, cafe_m)
        granos_cafe(P(-Rp * 1.2, -Rp * 0.9), Rp * 0.25 * CM, 6, rng, cafe_m)
    elif preset == "natural":
        planta(P(Rp + rp + 4, Rp * 1.3), rp, rng, mats)
        monticulo(P(-(Rp * 1.75), -Rp * 0.1), Rp * 0.75, Rp * 0.35, rng, mats["composta"])
        for k in range(4):
            q = P(rng.uniform(-Rp * 1.6, Rp * 1.6), -Rp * rng.uniform(0.9, 1.4))
            _hoja(f"suelta{k}", Rp * rng.uniform(0.9, 1.3), Rp * 0.4, 0.06, 0.15, mats["hoja"], (q[0], q[1], 0.15 * CM), (0.03, 0, rng.uniform(0, 6.3)))
    elif preset == "flatlay":
        if Rp >= 7:   # en piezas chicas (chapita) el macetero sobra: solo hojas y piedras
            planta(P(-(Rp + rp * 0.6), Rp * 0.95), rp, rng, mats)
        for k in range(5):
            ang = rng.uniform(0, 2 * math.pi); r = Rp * rng.uniform(1.15, 1.5)
            q = P(r * math.cos(ang), r * math.sin(ang) * 0.85)
            _hoja(f"suelta{k}", Rp * rng.uniform(0.35, 0.55), Rp * 0.16, 0.05, 0.15, mats["hoja"], (q[0], q[1], 0.1 * CM), (0.02, 0, rng.uniform(0, 6.3)))
        for k in range(3):
            q = P(Rp * rng.uniform(1.1, 1.45), -Rp * rng.uniform(0.3, 0.9))
            t = Rp * rng.uniform(0.07, 0.12); piedra(f"piedra{k}", q, (t * 1.3, t, t * 0.6), rng, piedra_m)
    elif preset == "escritorio":
        planta(P(-(Rp + rp + 3), Rp * 1.25), rp, rng, mats)
        taza_lisa(P(Rp + 8, Rp * 1.0), rng.uniform(0, 6.3))
        lapiz(P(Rp * 1.05, -Rp * 0.55), math.radians(rng.uniform(55, 75)) + a, mats)
    elif preset == "pared":
        rp2 = float(np.clip(Rp * 0.4, 8, 16))
        planta((mx.x + (rp2 + 6) * CM, mn.y - rp2 * 0.6 * CM), rp2, rng, mats)
        planta((mn.x - (rp2 * 0.7 + 5) * CM, mn.y + rp2 * 0.2 * CM), rp2 * 0.7, rng, mats)

CONSTRUIR = dict(taza=taza, tazon=tazon, taza_magica=taza_magica, schopero=schopero, lienzo=lienzo, chapita=chapita,
                 llavero_destapador=llavero_destapador, llavero_espejo=llavero_espejo, mousepad=mousepad, funda=funda,
                 polera=polera, poleron=poleron, frasco=frasco)

# ------------------------------------------------------------------ estudio: fondo curvo, luces y cámara
def caja(objs):
    pts = []
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        ev = o.evaluated_get(deps)
        pts += [ev.matrix_world @ Vector(c) for c in ev.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx

def estudio(info, fondo, hdri=None, mesa=False, lino=False):
    mn, mx = caja(info["objs"])
    centro = (mn + mx) / 2; radio = (mx - mn).length / 2
    S = max(radio, 0.035)
    # fondo infinito (sin fin) — piso + curva + pared
    pared_y = mx.y + (0.002 if info.get("pared") else S * (5.0 if mesa else 2.2))
    rc = S * (0.06 if info.get("pared") else 1.6); prof = S * 16; alto = S * 14; ancho = S * 44
    perfil = [(-prof, 0)] + [(pared_y - rc + rc * math.sin(a), rc - rc * math.cos(a)) for a in np.linspace(0, math.pi / 2, 24)] + [(pared_y, alto)]
    V, F = [], []
    for x in (-ancho / 2, ancho / 2):
        for y, z in perfil:
            V.append((x, y, z))
    k = len(perfil)
    for i in range(k - 1):
        F.append((i, i + 1, k + i + 1, k + i))
    m, nt, p = principled("fondo", fondo, 0.85)
    if lino:  # fondo de lino para flat-lay
        relieve(nt, p, 420, 0.22, tipo="tejido")
    sweep = objeto("estudio", V, F, mats=[m], angulo=80)
    if mesa:  # cubierta de madera bajo el producto
        g = max(2.5 * CM, S * 0.22); x0, x1 = centro.x - S * 9, centro.x + S * 9; y0, y1 = centro.y - S * 4, pared_y - S * 1.7
        Vm = [(x0, y0, -g), (x1, y0, -g), (x1, y1, -g), (x0, y1, -g), (x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)]
        Fm = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        tabla = objeto("mesa", Vm, Fm, mats=[_mat_madera()], liso=False)
        tabla.modifiers.new("bisel", "BEVEL").width = 0.3 * CM
        sweep.location.z = -g
    if info.get("pared"):
        sweep.location.y = 0.0
    # mundo
    w = bpy.data.worlds.new("mundo"); bpy.context.scene.world = w
    w.use_nodes = True; wnt = w.node_tree
    bg = wnt.nodes.get("Background") or wnt.nodes.new("ShaderNodeBackground")
    if hdri and os.path.exists(hdri):
        env = wnt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(hdri)
        wnt.links.new(env.outputs["Color"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 1.0
    else:
        bg.inputs["Color"].default_value = (0.82, 0.82, 0.8, 1); bg.inputs["Strength"].default_value = 0.08
    # luces de estudio (softbox principal, relleno, contraluz) — potencia escalada con la distancia
    def luz(nombre, az, el, dist, potencia, tam, color=(1, 1, 1)):
        L = bpy.data.lights.new(nombre, "AREA"); L.shape = "RECTANGLE"; L.size = tam[0]; L.size_y = tam[1]
        L.energy = potencia * dist * dist; L.color = color
        o = bpy.data.objects.new(nombre, L); bpy.context.scene.collection.objects.link(o)
        o.visible_camera = False  # la fuente ilumina y se refleja, pero no aparece en cuadro
        a, e = math.radians(az), math.radians(el)
        o.location = centro + Vector((dist * math.cos(e) * math.sin(a), -dist * math.cos(e) * math.cos(a), dist * math.sin(e)))
        o.rotation_euler = (centro - o.location).to_track_quat("-Z", "Y").to_euler()
        return o
    D = S * 7
    luz("softbox", -42, 42, D, 13, (D * 0.9, D * 0.6))
    luz("relleno", 65, 18, D, 2.5, (D * 1.2, D * 0.8), (1.0, 0.97, 0.93))
    luz("contraluz", 170, 55, D, 9, (D * 0.5, D * 1.0))
    luz("cenital", 0, 88, D, 1.5, (D * 1.4, D * 1.4))
    luz("tira", 125, 14, D * 0.8, 4, (D * 0.07, D * 0.9))  # brillo vertical típico de foto de producto
    return centro, S

def camara(centro, S, vista, info, res, margen=1.0):
    az, pol, zoom = vista
    zoom = zoom * margen
    cam = bpy.data.cameras.new("cam"); cam.lens = 85; cam.sensor_width = 36
    o = bpy.data.objects.new("cam", cam); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera = o
    fov = 2 * math.atan(18 / 85)
    d = S / math.sin(fov / 2) * 1.12 * zoom
    objetivo = centro.copy()
    if zoom < 0.8 * margen and info.get("centro_det"):
        objetivo.x, objetivo.y = info["centro_det"]
    a, p = math.radians(az), math.radians(pol)
    o.location = objetivo + Vector((d * math.sin(p) * math.sin(a), -d * math.sin(p) * math.cos(a), d * math.cos(p)))
    o.rotation_euler = (objetivo - o.location).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True; cam.dof.focus_distance = (objetivo - o.location).length; cam.dof.aperture_fstop = 32 if zoom >= 0.8 * margen else 11
    return o

def configurar_render(res, muestras):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = muestras; sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    sc.cycles.max_bounces = 12; sc.cycles.transmission_bounces = 12; sc.cycles.glossy_bounces = 6
    sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    # GPU si existe
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for tipo in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
            try:
                prefs.compute_device_type = tipo; prefs.get_devices()
                if any(d.type != "CPU" for d in prefs.devices):
                    for d in prefs.devices: d.use = True
                    sc.cycles.device = "GPU"; break
            except Exception:
                continue
    except Exception:
        pass
    sc.render.resolution_x = sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    for vt in ("Khronos PBR Neutral", "AgX", "Standard"):
        try:
            sc.view_settings.view_transform = vt; break
        except Exception:
            continue
    sc.view_settings.look = "None"

# ------------------------------------------------------------------ hoja de contacto
def fuente(nombre, tam):
    for r in (os.path.join(AQUI, "fuentes", nombre),):
        if os.path.exists(r):
            return ImageFont.truetype(r, tam)
    return ImageFont.load_default(tam)

def hoja_contacto(renders, titulo, salida):
    if not renders:
        return
    n = len(renders); cols = 3 if n > 4 else min(n, 2) if n > 1 else 1; filas = math.ceil(n / cols)
    T = 640; pad = 36; cab = 170
    W = cols * T + (cols + 1) * pad; H = cab + filas * (T + 70) + pad
    hoja = Image.new("RGB", (W, H), hex_rgb("verde") and tuple(int(c * 255) for c in hex_rgb("verde")))
    d = ImageDraw.Draw(hoja); arena = tuple(int(c * 255) for c in hex_rgb("arena"))
    iso = os.path.join(AQUI, "isotipo_chaka.png")
    x0 = pad
    if os.path.exists(iso):
        im = Image.open(iso).convert("RGBA"); h = 96; im = im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
        a = im.split()[3]; tint = Image.new("RGBA", im.size, arena + (255,)); tint.putalpha(a)
        hoja.paste(tint, (pad, 38), tint); x0 = pad + im.width + 24
    d.text((x0, 52), "CHAKA · Mockups", font=fuente("raleway-latin-800-normal.woff", 46), fill=(255, 255, 255))
    d.text((x0, 110), titulo, font=fuente("poppins-latin-400-normal.woff", 24), fill=arena)
    for k, (ruta, nombre) in enumerate(renders):
        c, f = k % cols, k // cols
        im = Image.open(ruta).convert("RGB").resize((T, T), Image.LANCZOS)
        x = pad + c * (T + pad); y = cab + f * (T + 70)
        hoja.paste(im, (x, y))
        d.text((x, y + T + 14), nombre, font=fuente("raleway-latin-600-normal.woff", 26), fill=arena)
    hoja.save(salida)

# ------------------------------------------------------------------ principal
def args_cli():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(description="CHAKA · generador de mockups fotorrealistas")
    ap.add_argument("--imagen", required=True)
    ap.add_argument("--productos", default="todos")
    ap.add_argument("--vistas", default="principal")
    ap.add_argument("--calidad", default="media", choices=list(CALIDAD))
    ap.add_argument("--resolucion", type=int, default=None, help="lado en px (opcional; sobrescribe la calidad)")
    ap.add_argument("--muestras", type=int, default=None)
    ap.add_argument("--fondo", default="arena")
    ap.add_argument("--encaje", default="cubrir", choices=["cubrir", "contener"])
    ap.add_argument("--variante", default="")
    ap.add_argument("--fondo-area", default="", help="color de fondo del área de impresión, ej. producto=#ffffff")
    ap.add_argument("--lienzo", default="30x40")
    ap.add_argument("--hdri", default=None)
    ap.add_argument("--ambiente", default="auto", choices=AMBIENTES, help="utilería alrededor del producto")
    ap.add_argument("--salida", default="mockups")
    ap.add_argument("--sin-hoja", action="store_true")
    return ap.parse_args(argv)

def pares(txt):
    return dict(p.split("=", 1) for p in txt.split(",") if "=" in p)

def main():
    a = args_cli()
    imgs = sorted(sum([glob.glob(os.path.join(a.imagen, e)) for e in ("*.png", "*.jpg", "*.jpeg", "*.webp")], [])) if os.path.isdir(a.imagen) else [a.imagen]
    prods = list(PRODUCTOS) if a.productos == "todos" else [p.strip() for p in a.productos.split(",")]
    vistas = ["principal", "frente", "detalle"] if a.vistas == "todas" else [v.strip() for v in a.vistas.split(",")]
    res, muestras = CALIDAD[a.calidad]
    res = a.resolucion or res; muestras = a.muestras or muestras
    var = pares(a.variante); fa = pares(a.fondo_area)
    lw, lh = (float(x) for x in a.lienzo.lower().split("x"))
    os.makedirs(a.salida, exist_ok=True)
    tmp = os.path.join(a.salida, "_areas")
    for ruta in imgs:
        base = os.path.splitext(os.path.basename(ruta))[0]
        hechos = []
        for prod in prods:
            if prod not in PRODUCTOS:
                print(f"  · producto desconocido: {prod}"); continue
            P = PRODUCTOS[prod]
            estados = [var[prod]] if prod in var else P.get("estados", [P["variante"]])
            amb = AMBIENTE_POR_PRODUCTO.get(prod, "estudio") if a.ambiente == "auto" else a.ambiente
            for estado, vista in [(e, v) for e in estados for v in vistas]:
                t0 = time.time()
                escena_vacia()
                ctx = dict(encaje=a.encaje, variante=estado, fondo_area=fa.get(prod, P["fondo_area"]),
                           lienzo=(lw, lh), tmp=tmp, ambiente=amb)
                info = CONSTRUIR[prod](ruta, ctx)
                centro, S = estudio(info, a.fondo, a.hdri, mesa=amb in ("cafe", "natural", "escritorio"), lino=amb == "flatlay")
                vt = info["vistas"].get(vista, info["vistas"]["principal"])
                ambientar(amb, info, centro, S, vt[0])
                camara(centro, S, vt, info, res, margen=1.0 if amb == "estudio" else 1.22)
                configurar_render(res, muestras)
                suf = f"_{estado}" if len(estados) > 1 else ""
                out = os.path.join(a.salida, f"{base}_{prod}{suf}_{vista}.png")
                bpy.context.scene.render.filepath = os.path.abspath(out)
                bpy.ops.render.render(write_still=True)
                aviso = "" if info["ppp"] >= 200 else f"  ⚠ resolución baja para imprimir ({info['ppp']} ppp; ideal ≥ 300)"
                print(f"  ✓ {out}  ({time.time() - t0:.0f} s · {info['ppp']} ppp efectivos){aviso}", flush=True)
                nombre = P["nombre"] + (f" · {P.get('etiquetas', {}).get(estado, estado)}" if suf else "")
                hechos.append((out, nombre + ("" if vista == "principal" else f" · {vista}")))
        if not a.sin_hoja and len(hechos) > 1:
            hoja = os.path.join(a.salida, f"{base}_hoja.png")
            hoja_contacto(hechos, f"Diseño: {os.path.basename(ruta)}", hoja); print(f"  ✓ hoja de contacto: {hoja}")

if __name__ == "__main__":
    main()
