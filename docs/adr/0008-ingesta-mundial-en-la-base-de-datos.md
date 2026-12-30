# 0008: guardar los incendios de todo el mundo en Neon

**Estado: aceptada el 29 dic 2026.**

## Contexto
La consulta debe servir para cualquier lugar sin pagar servicios. La ingesta actual pide a la NASA (FIRMS) un rectángulo alrededor de España y pregunta a Nominatim el nombre de cada incendio nuevo, a 1 por segundo.

## Opciones
- **Ingesta mundial cada 20 min.** Una sola petición a FIRMS, que admite el mundo entero. Conserva identificadores, incendios pasados y la API actual. Hay que rehacer la agrupación, las escrituras y los nombres.
- **Consultar FIRMS en el momento, por zonas.** Ocupa menos, pero cada pregunta depende de que la NASA responda, no hay incendios pasados y los identificadores cambian.
- **Mundo solo como imagen de la NASA en el mapa.** Fácil, pero los agentes no podrían calcular distancias.

## Decisión
Ingesta mundial. Los nombres fuera de España salen de un listado propio de GeoNames, no de Nominatim.

## Consecuencias
- Se borran los incendios apagados hace más de 30 días fuera de España, para caber en 1 GB. Los de España se conservan.
- Fuera de España el nombre es la población más cercana, no el municipio exacto.
- Hay que citar a GeoNames (CC BY 4.0).
- `INGEST_AREA=es` devuelve la ingesta a España si algo falla.
