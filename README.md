# CHAKA · Vidas Conectadas — sitio web

Sitio estático (HTML + CSS + JS, sin compilación). Se publica tal cual con GitHub Pages.

```
index.html              ← la página completa (8 secciones por #ancla)
precios.json            ← precios exportados desde el programa CHAKA
logos/                  ← logos oficiales del brandbook
estudio/estudio.js      ← estudio 3D de la pestaña «Visualiza tu diseño» (#estudio)
estudio/modelos/         ← modelos 3D (GLB comprimido) de los productos, los mismos de los renders
estudio/fotos/          ← renders fotorrealistas de la galería «Así se ven en foto»
estudio/galeria/        ← capas de esas fotos para recomponerlas con el diseño del cliente
herramientas/generador-mockups/  ← generador de fotos de producto en Blender (uso interno, no se publica en la web)
```

## Pestaña «Visualiza tu diseño»
El cliente sube su imagen y la ve en 3D sobre 13 productos (taza, tazón, taza mágica, schopero,
lienzo, chapita, llaveros destapador y espejo, mousepad, funda de notebook, polera, polerón y frasco).
Puede ajustar el encuadre, revisar la resolución de impresión, descargar la imagen o una plantilla
y **agregar el producto a su pedido**, que llega al mensaje de WhatsApp de «Personaliza».

- three.js se carga desde jsDelivr **solo al abrir la pestaña**, así el resto del sitio no se hace más pesado.
- Flujo guiado en 4 pasos: Producto → Diseño → Ajustes → Confirmar (cantidad, observaciones e imagen de referencia).
  El estado se guarda en la sesión del navegador mientras la pestaña esté abierta.
- Para cambiar productos, medidas o colores: objeto `P` al inicio de `estudio/estudio.js`.
- Los modelos se generan con `herramientas/generador-mockups/exportar_modelos_web.py` (Blender) y se comprimen con
  `npx @gltf-transform/cli draco entrada.glb salida.glb`. Lienzo y mousepad se construyen en código.
- Para renovar las fotos de la galería: genera nuevos renders con el generador y reemplaza los JPG de
  `estudio/fotos/` (800 × 800 px, mismos nombres).

## Actualizar precios
1. En el programa CHAKA: Catálogo → **⬆ Precios para la web**.
2. Reemplaza `precios.json` en este repositorio por el exportado.
3. Haz commit y push. GitHub Pages publica el cambio en uno o dos minutos.

Formato del archivo: ver `conexion-precios-web.md` en el proyecto CHAKA.

## Ver en local
Abre una terminal en esta carpeta y ejecuta `python -m http.server`, luego visita
http://localhost:8000. (Abrir index.html con doble clic no carga precios.json.)

### Galería que se actualiza con el diseño
Cuando el cliente sube su diseño, las fotos de «Así se ven en foto» se recomponen con él en su navegador
(no se sube nada). Cada foto tiene 4 capas en `estudio/galeria/`: producto sin impresión (`_p`), área en blanco (`_b`),
área en negro (`_n`) y mapa de coordenadas (`_uv`). Se generan con `herramientas/generador-mockups/pases_galeria.py`.
Si cambias una foto de `estudio/fotos/`, vuelve a generar sus capas.

### Al actualizar el estudio
Cada vez que cambies algo dentro de `estudio/`, sube el número de `window.CHAKA_V` en `index.html`
(por ejemplo `2026-12-22c` → `2026-12-23a`). Así los navegadores descargan los archivos nuevos en vez de usar los guardados.
