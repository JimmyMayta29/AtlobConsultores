# Diseño editorial de ATLOB

La web presenta a la firma como un equipo cercano y riguroso. La jerarquía surge de la tipografía, las fotografías y el espacio; los servicios se agrupan en listas desplegables y los reportes se presentan como una pieza visual.

## Identidad

- Conservar el amarillo `#f2b705` como acento y el azul `#0f3d66` para títulos y navegación.
- Usar fondos claros, bordes discretos y fotografías con luz natural. Evitar bloques oscuros repetidos, tarjetas uniformes y numeraciones decorativas.
- Reservar los trazos y las notas de margen para acentos puntuales. Mantener la lectura y la acción principal como prioridad.
- Las fotografías actuales son recursos del proyecto. Los marcadores de fotografía propia y sus reemplazos están documentados en [fotos-a-reemplazar.md](fotos-a-reemplazar.md).

## Navegación y edición

El header compartido está en `Front-end/Components/header.html`. Sus cuatro opciones principales son Servicios, Nosotros, Revista & Recursos y Contacto, más la cotización. El comportamiento vive en `Front-end/js/layout-loader.js` y sus estilos en `Front-end/css/navigation.css`, importado desde `main.css`.

Los cinco fragmentos `*-editorial.html` de `Front-end/Components/` son la fuente de las secciones principales. Editar allí los textos y el HTML y ejecutar `npm run build`: `scripts/build-editorial.js` actualiza las inclusiones de `Front-end/index.html`, `nosotros.html` y `contacto.html` entre sus comentarios `include`. No editar esas copias a mano ni quitar sus marcadores; el build falla si faltan o están duplicados. La cabecera, el hero y el resto de cada página se conservan. Las páginas de Servicios, Nosotros y Contacto mantienen sus destinos e integraciones específicas.

La página Nosotros reutiliza el fragmento de la firma con su título de página como etiqueta accesible. Contacto reutiliza solo la sección de atención del fragmento de recursos y convierte su título principal en `h1`. Los archivos resultantes siguen siendo HTML estático y se incluyen en el repositorio.

Conservar estos grupos de anclas al reorganizar contenido:

- Servicios: `servicios`, `outsourcing-contable`, `declaraciones-sunat`, `gestion-laboral`, `auditoria`.
- Reportes: `reportes`, `reporte-rentabilidad`, `reporte-costos`, `reporte-flujo`.
- Sectores: `sectores` y las variantes `sector-comercio`, `sector-construccion`, `sector-servicios`, `sector-comunidades`, `sector-personas`.
- Firma: `nosotros`, `metodologia`, `por-que-elegirnos`.
- Recursos y atención: `revista-recursos`, `contacto`, `formulario`.

Los enlaces de recursos deben describir el contenido real de su destino. Un artículo de la revista puede abrirse mediante `revista/articulo.html?slug=...`; comprobar el slug en el catálogo publicado antes de enlazarlo. No presentar una categoría o un caso de compra como una guía específica que aún no existe.

## Movimiento y comprobación

El movimiento acompaña la lectura: entradas breves, revelado de imágenes, trazos gráficos y respuestas de los controles. El menú conserva teclado, foco, Escape y bloqueo del fondo en móvil. Las animaciones respetan `prefers-reduced-motion`.

Después de editar, ejecutar `npm run build` y comprobar móvil y escritorio, los enlaces a secciones, el foco del menú y la validación del formulario. `npm run test:frontend` sincroniza primero las páginas y ejecuta las comprobaciones de navegación, foco, scrollspy, cookies y formulario. Las pruebas visuales no sustituyen la comprobación de envíos o integraciones externas.
