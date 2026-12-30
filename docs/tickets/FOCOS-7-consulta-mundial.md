# FOCOS-7: consulta mundial

## Qué se construyó
- Ingesta de todo el mundo cada 20 min (`src/lib/ingest.ts`), con la agrupación y el emparejado sobre una cuadrícula (`src/lib/spatial-grid.ts`).
- Nombres: Nominatim en España y hasta 10 km fuera (`src/lib/spain.ts`); en el resto, la población más cercana (`src/lib/places.ts`).
- `GET /api/fires` por zona (`bbox`) y por cercanía (`near`), y `GET /api/places`.


### Parte 2: agentes
- `check_fires` acepta cualquier lugar (`public/agentes/incendios.js`). `GET /api/places?resolve=1` decide el lugar o devuelve los candidatos.
- La acción ya no depende de la página: comparten la ubicación y el resultado en `public/agentes/estado.js`.
- La red deja de hablar solo de España y pide elegir si el nombre es ambiguo.
- `/agentes` cambia el desplegable de capitales por un campo de texto. El diseño nuevo va en FOCOS-6.

## Publicarlo
1. Ejecutar `drizzle/0004_country_code.sql` en el editor SQL de Neon **antes** de mergear. La versión actual de la web sigue funcionando después.
2. Mergear y lanzar a mano el workflow «FOCOS ingest cron». Su salida dice cuántas detecciones e incendios ha guardado.
3. Mirar en Neon, a las 24 h, el espacio y la salida de datos (5 GB al mes).

Si algo falla: `INGEST_AREA=es` en Vercel y redeploy.

## Regenerar el listado de lugares
`scripts/generar-lugares.mjs` con `cities5000.json` (paquete de PyPI `geonamescache` 3.0.2) y `admin1.json` (paquete de npm `cities.json` 1.1.67). Los dos son datos de GeoNames, CC BY 4.0. El contorno de España (`src/data/spain.json`) es el país 724 de `countries-10m.json`, del paquete de npm `world-atlas` 2.0.2, con tres decimales (Natural Earth, dominio público).

## Probar con el modelo real
Hasta ahora, solo con el modelo simulado. Cuando esté `LLM_API_KEY`:
1. «¿Hay algún incendio cerca de Valencia?»: pregunta cuál y no da incendios. Al contestar «la de Venezuela», responde sobre esa.
2. «Springfield», y después «the one in Missouri»: pregunta y luego responde sobre esa, sin repetir la pregunta.
3. «Is there a fire near Perth, Australia?»: responde en inglés y nombra el lugar con su país.
4. «¿Hay incendios en Grecia?»: pide una ciudad.
5. «¿Hay fuego cerca?» sin lugar: pregunta por uno.
6. «¿Hay fuego cerca de mi ubicación?» sin compartirla y después de compartirla.
7. Un lugar inventado: dice que no lo conoce y no lo cambia por otro.
8. Un lugar fuera de la UE: no da otro número de emergencias inventado.
9. Medir el gasto por pregunta. El esquema de la acción ya no lleva la lista de capitales, así que debería bajar.

## Qué se midió
En producción, 29 dic 2026: 80.151 detecciones, 6.134 incendios en 97 países, 9 s, y la base pasó de 10 a 16 MB. Antes, con datos inventados:

Con 105.000 detecciones inventadas y repartidas al azar, agrupar tarda 0,3 s y la primera ingesta 28 s contra un Postgres en memoria. Falta medir la salida de datos de Neon con visitas reales.

## Qué se aprendió
- El bloqueo `pg_try_advisory_lock` no protegía: cada consulta HTTP a Neon va en su propia sesión. Ahora lo evita `concurrency` en el workflow; una llamada manual a la vez que el cron podría duplicar incendios.
- FIRMS puede responder 200 con un texto de error: se comprueba que llegue un CSV antes de cerrar incendios.
- La población más próxima no sirve para saber el país: una aldea de Zamora puede tener más cerca Bragança que ningún pueblo español. Hace falta el contorno.
- Los tests de base de datos usan PGlite con las migraciones reales.

## Tras la revisión
Se corrigió que los incendios de la frontera con Portugal salieran como portugueses, que un fallo de Nominatim dejara sin mostrar los de España, que un incendio que supera los 50 km quedara duplicado y que un corte a media escritura perdiera detecciones.

### Parte 2
Los dos verificadores se pasaron con contexto limpio antes de la PR. Se corrigió que un nombre alternativo eligiera otra ciudad («Tortosa» daba Tartus, en Siria), que una consulta anterior del asistente tapara la de la persona, que la ubicación tardía pisara lo escrito y que unas coordenadas escritas a mano salieran del navegador. En la segunda pasada: «Gerona» daba Filipinas, «Paradise, CA» daba Canadá, y algunos candidatos volvían a ser ambiguos al elegirlos. Repetida la consulta con nombre, región y país para los 69.472 lugares, se resuelven todos salvo una decena. En la tercera: «Grecia» daba un pueblo de Nueva York; ahora pide una población. En la cuarta: «Ruanda» daba Angola y «La Palma, España», un pueblo de Huelva; un test recorre ya todos los países en los dos idiomas.

## Deuda
- Quien pida muchas zonas distintas a propósito aún puede gastar la salida de datos de Neon; solo lo frena el límite de 60 peticiones por minuto.
- Los puntos guardados antes de partir un incendio extenso siguen en el trozo que conserva el identificador.
- Un incendio puede seguir activo hasta 48 h: mientras FIRMS lo incluye en su ventana de dos días, no se cierra. Ya pasaba antes.
- Fuera de España, junto a una frontera, el país puede ser el del pueblo vecino.
- Una región extranjera poco poblada puede dar una ciudad de otro sitio con ese nombre («Delaware» da la de Ohio); la respuesta siempre dice qué lugar ha usado.
- Un nombre que solo figura como alternativo puede dar un lugar lejano: «Doñana» da un pueblo de Mozambique y «Moncayo», uno de Filipinas. La respuesta dice cuál ha usado. Conviene preguntar en esos casos.
- Las regiones se reconocen en inglés (GeoNames) y, las de España, también en español. Con otras puede salir una población que se llame así («Lombardía» da la de México); la respuesta dice cuál ha usado.
- El umbral más bajo para los lugares de España espera a que Carol lo valide. Se probó a bajarlo para todos, pero entonces preguntaban «Boston», «San Francisco» y «Washington».
- El mismo umbral hace que también pregunten «Laredo», «Durango», «Loja», «Alameda», «Timón» y «San Ildefonso».
- Solo se ofrecen cinco candidatos: en «Concepción», «La Unión» y «Dolores» la de España se queda fuera. Con el país sí sale.
- Las coordenadas escritas en el chat sí llegan al proveedor del modelo; el aviso legal pide no escribir datos personales.
- Si Neon falla al contar peticiones, `/api/places` y `/api/fires` responden 500 y el error puede dejar la IP en los registros del servidor. Ya pasaba antes; conviene un ticket.
- Los nombres de lugares pueden venir de OpenStreetMap y llegan al modelo como datos; la red solo tiene una acción, de lectura.
- `build_network.mjs --check` no se ha ejecutado en la parte 2: el entorno no llega al repositorio de la skill. `focos.network.json` se generó con el lector HOCON del runtime y un test compara los dos archivos.
