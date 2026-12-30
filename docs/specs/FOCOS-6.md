# FOCOS-6: asistente integrado en el mapa, en inglés y con recorrido de inicio

**Estado: aprobada por Carol el 29 dic 2026**, con la vista satélite como condición. Séptima versión: correcciones tras la revisión de la parte 1 (30 dic 2026), pendientes de que Carol las valide en la PR.

## Contexto
Carol eligió la propuesta A y después pidió: un aspecto que no parezca hecho por IA, la web en inglés para el jurado, un recorrido de inicio, consulta de incendios de todo el mundo, colores claros y que la web detecte el país de quien entra. Al concurso va FOCOS completo con datos reales, sin web de demo aparte. Diseño: página «Versión 2» del [lienzo](https://claude.ai/artifact/PQ9oktJ5Rub22eSQGE3AeP). Movimiento, satélite, llamas y magnitud: [prueba interactiva](https://claude.ai/artifact/VwjPevGwhf3zJtYMS2Yi8g), que manda sobre el lienzo donde difieran.

## Partes
| | Parte 1, sin IA | Parte 2, tras FOCOS-5 |
|---|---|---|
| Buscador | Lugares y ubicación | Preguntas a los agentes |
| Panel | Distancia, antigüedad y emergencias | Quién ha hecho qué |
| Recorrido, paso 3 | Qué dicen el tamaño y las cifras | Quién ha hecho qué |
| `/agentes` | Sin cambios | El mismo mapa |
| Criterios | Todos menos 3, 4 (agentes), 7, 12, 13 y 14 | Los que faltan |

En la parte 1 el campo dice «Find fires near» y el botón «Search», para no prometer agentes que aún no están.

## Lo que piden las bases
[Bases](https://cognizant-agenticweb.devpost.com/rules), consultadas el 29 dic 2026:

| Bases | Cómo se cumple |
|---|---|
| Materiales en inglés | Web en inglés para quien no tenga el navegador en español, y con `?lang=en` siempre |
| Red `.json`, runtime e interfaz públicos en la dirección enviada | Se envía `/agentes?lang=en`; los archivos de la red no cambian de sitio |
| Gratis y sin restricciones hasta el 18 ene 2027, 17:00 (Pacífico) | Sin registro ni clave. Si se agota el cupo del modelo, elegir un lugar sigue funcionando |
| Funciona como en el vídeo y el texto | El vídeo se graba después de este ticket |
| Interfaz para configurar modelos y claves | Es opcional: no se incluye |
| Proyecto anterior muy actualizado | Se explica en Devpost qué es nuevo |

## Alcance
1. **Barra de pregunta** unida al borde del mapa: arriba en escritorio, abajo en móvil. Campo, «Ask» y «Use my location». Al escribir, el campo sugiere lugares de todo el mundo con su región y país; la última opción es preguntar a los agentes.
2. **Dos caminos:** elegir un lugar sugerido o la ubicación calcula al instante, sin IA ni cupo. Escribir una pregunta la responden los agentes.
3. **Panel de respuesta** a la derecha en escritorio y debajo del mapa en móvil: la distancia en grande, la antigüedad del dato, el aviso de emergencias y qué hizo cada agente. Si no hay incendios activos a menos de 100 km, lo dice y da el más cercano.
4. **Mapa en vista satélite**, como hoy, con botón para pasar al mapa claro. Abre en el país desde el que se conecta la persona, sin pedir permiso. Una franja lo dice («Showing Spain») y ofrece «See the whole world». Si no se puede saber el país, abre con el mundo entero. La lista lateral muestra las últimas detecciones de la zona visible. Al consultar, anillos de 25, 50 y 100 km alrededor del lugar y los incendios citados marcados.
   - **Entrada:** en la primera visita, un globo gira con los incendios encendidos y baja hasta el país. Dura unos 6 segundos, se puede saltar y repetir desde «How to use FOCOS», y después empieza el recorrido.
   - **Llamas:** cada incendio activo es una llama animada; los inactivos, un punto gris.
   - **Magnitud:** el tamaño de la llama sigue el número de detecciones (de 3 a 30 o más), la misma escala que usan hoy los círculos. La lista muestra detecciones y potencia máxima en MW. Al elegir un incendio se ven sus detecciones una a una, del amarillo al rojo según la potencia, con la escala actual (0, 15 y 60 MW). La leyenda aclara que no es un nivel oficial de gravedad (ADR-0002).
   - **Se conserva lo que ya hace la web:** capas de la NASA y EUMETSAT, ficha al pasar por un incendio, enlace a información oficial, código para insertar y orden por cercanía. Solo cambia su aspecto.
5. **Recorrido de inicio** de tres pasos, en lugar del mensaje de bienvenida:
   1. Qué son los puntos del mapa: calor detectado por satélite. Suele ser un incendio, pero también puede ser una quema agrícola, un volcán o una antorcha de gas.
   2. Cómo preguntar.
   3. Quién ha hecho qué: los agentes y de dónde salen las cifras, sobre la respuesta a la pregunta que haya hecho la persona.
   Se puede saltar y volver a abrir desde «How to use FOCOS».
6. **Español e inglés** en el mapa, la barra lateral, el panel, el recorrido, «Sobre» y el aviso legal, con selector ES/EN. Incluye títulos y descripciones de las páginas.
7. **Emergencias:** 112 si el país del lugar es de la UE; en el resto, «tu número de emergencias local». Nunca se muestra un número sin comprobar.
8. **`/agentes`** muestra el mismo mapa con el recorrido, para enlazarlo desde Devpost.
9. Se quita «Preguntar al asistente» de la barra lateral.

## Fuera de alcance
- Cambios en los agentes, la red, el proxy, el puente o el proveedor del modelo.
- La ingesta mundial, la API y el listado de lugares: los lleva FOCOS-7.
- Una web de municipio o de demo, y el aviso de permiso. Si FOCOS-3 lo acabara necesitando, se diseña entonces.
- Editar los archivos del runtime.
- `/embed`, que sigue en español.
- Textos de Devpost y vídeo: se actualizan al terminar.

## Cambio respecto a FOCOS-5
Desaparecen de la interfaz la clave propia y los ajustes del modelo. Así las cabeceras no tienen que permitir conexiones a cualquier dominio.

## Diseño
Reglas que se añaden a `DESIGN.md`:
- **Interfaz clara**, que sustituye a la oscura en `/`, `/agentes`, «Sobre» y el aviso legal, también si el sistema está en modo oscuro. `/embed` no cambia.
- Colores: fondo `#ffffff`, texto `#14211d`, texto secundario `#55665f`, líneas `#d3dbd7`, bordes de campos `#6b7a74`, botones y enlaces `#0b4f6c`, fuego en el mapa `#d9380b`, fuego y avisos en texto `#b93208`, agua y tierra del mapa claro, las del estilo actual. Sobre el satélite, anillos y fronteras en blanco.
- La distancia es la protagonista: cifra grande en el panel y anillos en el mapa.
- Paneles unidos a los bordes, separados por líneas. Radio de 4 px. Sin sombras, degradados, burbujas de chat, píldoras, iconos decorativos ni emojis (se quitan los actuales).
- El rojo se reserva para el fuego y los avisos. Los botones y enlaces son azules.
- Textos cortos y concretos. Nada de «IA» ni «inteligente» como reclamo.

## Contratos
- **Interfaz propia sobre el motor:** componentes de React con `Engine` y `TraceBus`, sin `mountApp`. El motor se carga con la primera pregunta escrita.
- **Turno:** `engine.streamTurn(texto)`. La respuesta se pinta como texto, nunca como HTML.
- **Cifras:** la distancia grande y la antigüedad salen del resultado de `check_fires`, no del texto del modelo.
- **Qué hizo cada agente:** solo eventos reales del motor.
- **Permiso:** sin webs asociadas no se pide nunca. `engine.onConsent` devuelve siempre `decline`, para que ninguna llamada externa salga sin preguntar.
- **Datos (FOCOS-7):** el mapa pide siempre `/api/fires?bbox=` con la zona visible, porque sin parámetros la API solo devuelve España. Si llega `truncated`, la interfaz avisa de que se muestran los 1.000 de mayor potencia. La lista ordena por fecha los recibidos.
- **País:** el servidor lee la cabecera `x-vercel-ip-country` de [Vercel](https://vercel.com/docs/headers/request-headers) al generar la portada y pasa solo el código de país. La portada no se guarda en caché compartida. No se guarda, no llega al modelo y no se lee la IP. El mapa se encuadra con `src/data/country-bounds.json`, generado desde el listado de GeoNames sin los territorios lejanos (por ejemplo, Canarias o Alaska). El aviso legal lo explica.
- **País e idioma son independientes:** el país no cambia el idioma.
- **Mapa base:** los dos actuales, satélite de Esri (por defecto) y Positron de CARTO. No se añade proveedor. El globo usa la proyección `globe` de MapLibre, ya instalado en la versión 5.24.
- **Llamas en el mapa:** imagen animada dibujada dentro de MapLibre (`StyleImageInterface`), no un elemento HTML por incendio, para aguantar los 1.000 de FOCOS-7.
- **Lugares (FOCOS-7):** las sugerencias salen de `/api/places`. Al elegir una se pide `near` con un decimal como máximo, y la distancia exacta se calcula en el navegador.
- **País de la posición:** con `near`, `/api/fires` añade `meta.countryCode`, el país del punto ya redondeado (contorno de España y, fuera, la población más cercana). El aviso de emergencias sale de ahí, no del país de la conexión ni del encuadre del mapa. Si no llega, se cita el número local.
- **IP del límite de peticiones:** cada ingesta borra las que llevan más de una hora sin usarse. La ingesta corre cada 3-8 h, así que lo normal es que ninguna pase de 24 h desde su último uso. El aviso legal lo dice así (plazo propuesto, por validar).
- **Sin nombre:** unos 680 incendios no tienen `name`; se muestran como «Unnamed place» con su país.
- **Lugar ambiguo:** si `check_fires` devuelve `ambiguous`, el panel muestra los candidatos para elegir. Si lo resuelve solo, muestra el lugar con su región y país (`resolvedPlace`).
- **Atribución:** «Sobre» y el pie del mapa citan GeoNames (CC BY 4.0).
- **`public/agentes/script.js`** se separa y la lógica queda sin DOM.
- **Aviso al mapa:** lugar, punto de origen e `id` de los incendios. No sale del navegador ni vuelve al modelo.
- **Idioma:** `?lang=`, después la elección guardada y después el navegador (español si empieza por `es`; si no, inglés). Los textos de cada incendio se componen en el cliente; el campo `desc` de la API no cambia.
- **Recorrido:** si se ha visto, se guarda en el navegador. `?tour=1` lo abre siempre.
- **Cabeceras de `/` y `/agentes`:** en la parte 2, solo `worker-src` añade `'self'`; la parte 1 no cambia las cabeceras. Ninguna de las dos se puede enmarcar.

## Criterios de aceptación
1. Dado el mapa a 390, 768 y 1280 px, entonces la barra de pregunta se ve sin desplazarse y no tapa los controles del mapa.
2. Dado un lugar elegido, entonces salen distancia, antigüedad y aviso de emergencias sin ninguna petición a `/api/llm`.
3. Dada una pregunta escrita, entonces el panel muestra qué agentes han actuado y la respuesta.
4. Dada una respuesta con incendios, entonces la distancia es la misma en el panel, el mapa y `check_fires`.
5. Dado un lugar sin incendios activos a menos de 100 km, entonces el panel lo dice, da el más cercano y el recorrido se puede completar.
6. Dado `mi-ubicacion`, entonces ninguna petición contiene las coordenadas exactas.
7. Dado un 429 o 503 del proxy, o un fallo del motor, entonces el panel lo explica y elegir un lugar sigue funcionando.
8. Dado «Perth», escrito en el buscador, entonces las sugerencias distinguen los de Australia, Escocia y Canadá por región y país. Dado un nombre que `check_fires` considera ambiguo, entonces el panel ofrece los candidatos.
9. Dada la primera visita, entonces aparece el recorrido; al saltarlo no vuelve a salir, y se puede reabrir.
10. Dado un lugar de la UE, incluidas las islas, o una ubicación en él, entonces el aviso cita el 112; fuera de la UE, el número de emergencias local. En los territorios con código propio, el 112 solo se cita donde una fuente lo confirma: Åland, Guadalupe, Guayana, Mayotte y Reunión. San Martín anuncia el 18 y el 911, y de Martinica no hay fuente: ahí sale el número local. Con «Usar mi ubicación», el número espera a saber el país.
11. Dado un navegador que no está en español, o `?lang=en`, entonces no queda ningún texto en español en `/`, `/agentes`, «Sobre» y el aviso legal, salvo nombres de lugares, y `lang` del documento es `en`.
12. Dado un navegador en español, entonces no queda ningún texto en inglés del runtime.
13. Dado `/agentes`, entonces se ve el mapa y las direcciones públicas de la red siguen respondiendo.
14. Dado el mapa sin usar los agentes, entonces no se descarga nada de `/agentes/runtime/`.
15. Dado el teclado, entonces se puede hacer el recorrido, preguntar, leer y cerrar. Escape cierra y devuelve el foco. Pasar el ratón por el mapa no lo quita del buscador. Las respuestas se anuncian a los lectores de pantalla.
16. Dado el mapa movido a otro continente, entonces el mapa y la lista muestran los incendios de esa zona, y avisan si hay más de 1.000.
17. Dada una conexión desde España, entonces el mapa abre en España sin pedir la ubicación, y «See the whole world» muestra el mundo. Dado un país desconocido, o un fallo al detectarlo, entonces abre con el mundo.
18. Dado un país sin incendios, entonces la lista lo dice y ofrece ver el mundo.
19. Dado el mapa abierto, entonces la vista es satélite; al pasar a mapa claro se conservan incendios, capas y posición.
20. Dados dos incendios con distinto número de detecciones, entonces la llama del mayor es más grande y la lista muestra detecciones y MW de cada uno. Dado uno elegido, entonces se ven sus detecciones coloreadas por potencia.
21. Dada la primera visita, entonces la entrada se puede saltar con botón, toque o Escape; con `prefers-reduced-motion` no hay entrada ni llamas animadas.
22. Dados 1.000 incendios en pantalla, entonces el mapa se mueve a 30 fotogramas por segundo o más en un portátil normal.
23. Dado el mapa base caído, entonces los incendios, la lista y la búsqueda siguen funcionando.
24. Dado el panel y el recorrido, entonces los botones miden al menos 44 px, el contraste cumple AA y con `prefers-reduced-motion` nada se anima.

25. Dada una IP guardada hace más de una hora, entonces la siguiente ingesta la borra, aunque FIRMS falle; las recientes se conservan.

El criterio 22 se mide en un equipo real, porque el contenedor no tiene tarjeta gráfica.

Se prueban con Playwright y el modelo simulado; la lógica sin DOM, con Vitest. Playwright lo añade el primer ticket que lo necesite.

## Riesgos
- **Volumen mundial.** El mapa y la lista dependen de FOCOS-7. Sin él, este ticket no se puede terminar.
- **Rendimiento de las llamas.** Sin medir en MapLibre con 1.000 incendios. Si no llega, se anima solo el conjunto cercano y el resto queda fijo.
- **País equivocado.** Con VPN o algunas redes móviles la detección falla; por eso la franja lo dice y deja cambiarlo.
- **Cupo del modelo.** Depende del proveedor que sustituya a Groq. Si no basta para el jurado, se revisa quitar la clave propia.
- **Cabeceras de la portada.** Cambian, así que la rama pasa por el verificador `seguridad`.

## Orden
FOCOS-5, FOCOS-7, FOCOS-3 (en revisión) y después este. Si FOCOS-3 no trae Playwright, lo añade este ticket.
