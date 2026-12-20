# Cobros y Pagos — v2.0

Aplicación web estática de gestión de cobros y pagos. HTML, CSS y JavaScript, sin framework, servidor, claves ni dependencias externas.

## Actualización del repositorio de GitHub Pages

1. **Antes de actualizar**, abre la aplicación antigua desde la misma dirección / acceso directo que utilizas normalmente. Si tus datos son los que venían escritos en el código original, cambia el saldo inicial y vuelve a poner el importe correcto (o activa y desactiva un movimiento para forzar el guardado). La versión antigua no persistía sus valores iniciales hasta realizar algún cambio. Conserva además una copia manual de tus datos importantes.
2. Descarga y descomprime el ZIP.
3. En el repositorio, abre la carpeta desde la que publica GitHub Pages (la raíz o `docs`, según la configuración anterior).
4. Sube el contenido de este paquete **directamente a esa carpeta**, reemplazando los archivos anteriores. No metas todo en una carpeta adicional. No borres otros archivos del repositorio.
5. Haz commit en la misma rama que publica Pages. No necesitas cambiar la configuración de publicación.
6. Espera al despliegue. Abre la **misma URL** que antes y recarga. Si utilizas un acceso directo en iPhone, ciérralo por completo y vuelve a abrirlo.
7. Si aún no tienes el acceso directo: abre la URL en Safari, toca Compartir y selecciona «Añadir a pantalla de inicio».

Todas las rutas son relativas y están preparadas para una URL del tipo `https://usuario.github.io/repositorio/`. El alojamiento debe usar HTTPS para activar el Service Worker. La aplicación no necesita conexión después de cargar y almacenar correctamente la versión.

## Funciones

- **Saldo real**: inicial + cobros realizados − pagos realizados. Solo cuenta los movimientos incluidos y con fecha no posterior a hoy.
- **Saldo final estimado**: saldo inicial + todos los cobros incluidos − todos los pagos incluidos, tanto pendientes como realizados.
- **Pendiente / realizado**: la etiqueta cambia el estado del movimiento. El círculo de la izquierda incluye o excluye una operación del cálculo. Toca el concepto o el importe para editar sus datos. Los gastos semanales y mensuales solo cuentan operaciones realizadas.
- Calendario con navegación libre por los meses, detalle por día y resumen semanal. Alterna previsión y realizados.
- Estadísticas por mes: balance, ingresos y gastos, categorías y balance de los últimos seis meses.
- Repetición semanal, mensual o anual. Cada regla genera las ocurrencias vencidas y, como máximo, una fecha futura. Las nuevas ocurrencias se marcan pendientes. Una repetición mensual iniciada el día 31 utiliza el último día en los meses más cortos. Puedes detener futuras generaciones desde Ajustes. Se conservan las ocurrencias ya creadas, y puedes editar o borrar cada una por separado.
- Exportación e importación JSON desde Ajustes. Importar sustituye los datos actuales tras confirmación.
- Modo claro/oscuro y soporte de instalación y caché sin conexión.

## Datos anteriores y privacidad

Se conserva la clave original de `localStorage` (`calculadora_cobros_pagos_v1`). La v2 mantiene los movimientos guardados, importes, fechas, indicador de inclusión y saldo inicial. Debido a que el código antiguo no distinguía el estado realizado frente al pendiente, los movimientos antiguos se importan como **pendientes**. Marca manualmente los que ya hayas cobrado o pagado.

Los valores de ejemplo escritos en el código anterior se han eliminado del código de esta versión: una instalación sin almacenamiento previo comienza en 0 €.

Los datos pertenecen al navegador / contexto de instalación y no se suben a GitHub ni se sincronizan entre dispositivos. Mantener el mismo enlace permite que la aplicación vuelva a utilizar su almacenamiento existente si ese contexto lo conserva. Safari y la app instalada pueden almacenar los datos por separado, así que para pasar de uno a otro utiliza exportar/importar. No publiques los JSON de copia de seguridad en un repositorio público.

## Archivos

- `index.html`: estructura y vistas.
- `styles.css`: diseño móvil, claro y oscuro.
- `core.js`: fechas, importes en céntimos, validación, totales y recurrencias.
- `app.js`: interfaz, almacenamiento, edición, filtros y copias.
- `manifest.json`, `sw.js`: instalación y caché de la PWA.
- `icono.png` y los PNG redimensionados: icono original y tamaños para iOS y navegadores.

Al hacer cambios futuros, incrementa `VERSION` en `sw.js` para que se actualice la caché. Si la actualización no aparece inmediatamente, cierra las pestañas y el acceso directo, abre nuevamente la aplicación con conexión y vuelve a abrirla tras instalarse la actualización.

## Pruebas

Con Node.js instalado: `node tests/core.test.cjs`. Las pruebas cubren migración, saldos, céntimos, fechas, periodos, exclusiones, recurrencias y validación de copias.
