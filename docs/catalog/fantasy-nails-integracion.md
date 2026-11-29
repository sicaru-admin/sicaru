# Fantasy Nails · Integración con el catálogo nativo

El PR #30 reúne un piloto informativo y sus evidencias visuales. El [manifiesto fijado por commit](https://github.com/sicaru-admin/sicaru/blob/052c511c6ea96e3337b3c0f0153afc9416c5275a/docs/catalog/revision-visual-fantasy-nails/control-seleccion-final/MANIFIESTO_APROBACION.md) identifica los seis PNG candidatos por SKU, bytes y SHA-256. La aceptación de Petal R2 como referencia del piloto precede a la autorización visual del conjunto comercial. El [control de Dirección](https://github.com/sicaru-admin/sicaru/blob/052c511c6ea96e3337b3c0f0153afc9416c5275a/docs/catalog/revision-visual-fantasy-nails/control-seleccion-final/AUTORIZACION_VISUAL_UNICA.md) registra el estado de esa decisión.

La preparación lleva al `main` actual la herramienta sin red del PR #56 y su prueba con una exportación PostgreSQL consistente de Medusa. Las futuras fichas usarán el catálogo, la galería y WhatsApp nativos. Los JPEG históricos, rutas de piloto, categoría editorial, archivos de máscaras y comparativas del PR #30 son material de revisión. Los PNG seleccionados tienen su propia liberación por bytes tras la aprobación visual.

## Auditoría local

```sh
node --test tests/audit-fantasy-skus.test.mjs
node scripts/audit-fantasy-skus.mjs /ruta/privada/export-medusa.json
```

La captura SQL de catálogo debe usar una única transacción TLS de solo lectura y `REPEATABLE READ`. Se comparan los totales de las tablas con todas las filas exportadas, incluidas las que tienen `deleted_at`, los borradores y los productos fuera de canal. Los IDs y SKU se conservan como cadenas. La evaluación comprueba consistencia, no la identidad del operador ni la autenticidad del archivo. Adjuntar la evidencia y el SHA en el expediente privado, fuera de GitHub.

## Orden de integración tras las autorizaciones

1. Conciliar identidad y presentación con la Base Maestra, las etiquetas y la nota de proveedor. Validar el estado operativo de búsqueda y desde qué fuente es accesible cada borrador.
2. Aprobar los hashes visuales. Preparar un PR de activos con los PNG exactos, sin incorporar los JPEG del piloto ni las variantes de edición. Verificar sus URLs permanentes por GET anónimo y SHA antes de conectar las fichas.
3. Volver a conciliar los seis SKU y la categoría en la base vigente. Si existe un registro, conservar sus IDs y revisar su identidad. Si la coincidencia es múltiple o ambigua, detener esa referencia. En un ensayo aislado, comprobar el plan de borrador nativo y la reversión antes de solicitar cualquier alta.
4. Vincular las fichas aprobadas a catálogo informativo por una autorización separada. Verificar privacidad de borradores, galerías, WhatsApp, sitemap y búsquedas. Precio y disponibilidad salen de la variante con aprobaciones y evidencia vigentes.
5. La venta online y Meta se revisan como entregas independientes. La rama de revisión tiene desactivado el despliegue automático y conserva el modo catálogo.
