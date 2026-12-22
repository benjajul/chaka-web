# CHAKA · Generador de mockups fotorrealistas

Convierte un diseño plano (PNG/JPG) en fotos de producto realistas, renderizadas con
**Blender Cycles** (trazado de rayos): luz de estudio, sombras suaves, reflejos en la
cerámica, refracción en el vidrio y textura en las telas. Los fondos usan los colores de CHAKA.

**Productos (13):** taza 11 oz · tazón 15 oz · taza mágica (fría y caliente) · schopero empavonado · lienzo con bastidor · chapita 58 mm · chapita llavero destapador · chapita llavero espejo · mousepad 22×18 · funda de notebook 13"/15" · polera · polerón canguro · frasco Tierra de Composta.

**Ambientación:** cada producto se fotografía en una escena pensada para él, con utilería de marca: mesa de madera con granos de café y planta en macetero de terracota para tazas y schopero; tierra de composta y hojas para el frasco; flat-lay sobre lino con hojas y piedras para prendas y chapitas; escritorio con planta, taza y lápiz para mousepad y funda; planta junto al lienzo en la pared.

---

## 1. Instalación (una sola vez)

**Opción A — Python (recomendada)**
Necesitas Python 3.11 o superior.

```bash
pip install bpy pillow numpy
```

**Opción B — Blender instalado**
Si ya tienes Blender 4.2 o superior, no necesitas instalar nada más:

```bash
blender -b -P chaka_mockups.py -- --imagen mi_diseno.png
```

Deja la carpeta `fuentes/` y el archivo `isotipo_chaka.png` junto al script: se usan en la hoja de contacto.

## 2. Uso

```bash
# Los 6 productos con calidad media → carpeta ./mockups
python chaka_mockups.py --imagen mi_diseno.png

# Una carpeta completa de diseños, solo taza y polera, calidad alta
python chaka_mockups.py --imagen disenos/ --productos taza,polera --calidad alta

# Variantes de color y fondo verde
python chaka_mockups.py --imagen logo.png --variante "taza=verde,polera=arena,frasco=terracota" --fondo verde

# Lienzo de 50×70 con bordes blancos, tres vistas
python chaka_mockups.py --imagen ilustracion.png --productos lienzo --lienzo 50x70 --variante lienzo=blanco --vistas todas
```

| Opción | Valores | Por defecto |
|---|---|---|
| `--imagen` | archivo o carpeta | — |
| `--productos` | `taza, tazon, taza_magica, schopero, lienzo, chapita, llavero_destapador, llavero_espejo, mousepad, funda, polera, poleron, frasco` o `todos` | `todos` |
| `--vistas` | `principal, frente, detalle` o `todas` | `principal` |
| `--calidad` | `borrador` (900 px) · `media` (1400 px) · `alta` (2000 px) · `final` (3000 px) | `media` |
| `--fondo` | `arena, blanco, verde, terracota, auxiliar` o `#RRGGBB` | `arena` |
| `--encaje` | `cubrir` (llena el área, recorta) · `contener` (sin recorte) | `cubrir` |
| `--variante` | `producto=color`, separados por comas | ver abajo |
| `--fondo-area` | `producto=#RRGGBB`, color bajo un PNG transparente | según producto |
| `--lienzo` | `ANCHOxALTO` en cm | `30x40` |
| `--ambiente` | `auto`, `estudio` (sin utilería), `cafe`, `natural`, `flatlay`, `escritorio`, `pared` | `auto` |
| `--hdri` | ruta a un `.hdr`/`.exr` para iluminación ambiental | — |
| `--salida` | carpeta | `mockups` |
| `--resolucion`, `--muestras` | ajuste fino del render | según calidad |
| `--sin-hoja` | no genera la hoja de contacto | — |

**Variantes disponibles**
- taza y tazon: `ceramica`, `arena`, `verde`, `terracota`, `negro`
- taza_magica (estado): `frio`, `caliente`, `transicion` (si no indicas nada, genera fría y caliente)
- schopero: `cerveza`, `vacio`
- llavero_destapador (metal): `plata`, `negro`
- llavero_espejo (carcasa): `blanco`, `negro`
- funda (tamaño): `13`, `15`
- poleron (tela): `verde`, `arena`, `blanco`, `negro`, `terracota`
- lienzo (bordes): `mirror` (espejo), `blanco`, `verde`, `arena`
- chapita (reverso): `plata`, `cobre`, `dorado`
- mousepad (base): `negro`, `verde`
- polera (tela): `blanco`, `arena`, `verde`, `negro`, `terracota`
- frasco (tapa): `verde`, `terracota`, `madera`

## 3. Qué entrega

- `NOMBRE_producto_vista.png`: un render por producto y vista.
- `NOMBRE_hoja.png`: hoja de contacto con la marca CHAKA, lista para enviar a un cliente.
- `_areas/`: el área de impresión ya ajustada de cada producto (sirve de referencia para producción).
- En consola, los **ppp efectivos** de cada producto, con un aviso si la imagen es chica para imprimir.

## 4. Medidas de impresión (a 300 ppp)

| Producto | Área | Píxeles ideales |
|---|---|---|
| Taza 11 oz / taza mágica | 20 × 8,5 cm | 2362 × 1004 |
| Tazón 15 oz | 23 × 10 cm | 2717 × 1181 |
| Schopero empavonado | 21 × 9 cm | 2480 × 1063 |
| Lienzo 30×40 | 30 × 40 cm (+3,5 cm de canto) | 3543 × 4724 |
| Chapita 58 mm y llaveros | 7 × 7 cm (visible Ø 5,8) | 827 × 827 |
| Funda notebook 13" / 15" | 35 × 25 / 39 × 28 cm | 4134 × 2953 / 4606 × 3307 |
| Mousepad | 22 × 18 cm | 2598 × 2126 |
| Polera | 30 × 40 cm | 3543 × 4724 |
| Polerón canguro (pecho, sobre el bolsillo) | 28 × 24 cm | 3307 × 2835 |
| Frasco (etiqueta) | 22 × 7 cm | 2598 × 827 |

## 5. Tiempos aproximados (por imagen)

| Equipo | `borrador` | `media` | `alta` |
|---|---|---|---|
| Notebook sin GPU (4 núcleos) | 10–20 s | 1–2 min | 4–8 min |
| PC con GPU NVIDIA/AMD/Apple | 3–5 s | 10–20 s | 30–60 s |

El script usa la GPU automáticamente si la encuentra. La polera y el polerón tardan unos 15–30 s más porque simulan la tela. Las escenas con ambientación tardan un poco más que las de estudio vacío.

Para renderizar solo los productos nuevos: `--productos tazon,taza_magica,schopero,llavero_destapador,llavero_espejo,poleron,funda`

## 6. Consejos

- Usa **PNG con fondo transparente** en polera y taza: así se ve el color del producto y no un rectángulo.
- Para pruebas rápidas usa `--calidad borrador`, y deja `alta` o `final` para lo que vas a publicar.
- Con `--hdri` y un HDRI de interior (por ejemplo, de polyhaven.com) los reflejos se ven aún más reales.

## 7. Modelos 3D para la web

`exportar_modelos_web.py` exporta los mismos modelos (incluida la simulación de tela) como GLB para el estudio de la página:

```bash
python exportar_modelos_web.py --salida modelos
npx @gltf-transform/cli draco modelos/taza.glb ../../estudio/modelos/taza.glb   # compresión (≈10× más liviano)
```

Los materiales salen con nombres de rol (`impresion`, `base_*`, `metal`, `vidrio`…) que la web reemplaza por los suyos.

## 8. Capas para la galería personalizable de la web

`pases_galeria.py` renderiza cada foto de la galería 4 veces (producto sin impresión, área blanca, área negra y mapa UV)
para que la web pueda recomponerlas con el diseño del cliente:

```bash
python pases_galeria.py --salida ../../estudio/galeria --resolucion 640 --muestras 32
```
