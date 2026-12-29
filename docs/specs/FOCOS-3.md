# FOCOS-3: municipio de prueba en otro origen

**Estado: aprobada por Carol el 29 dic 2026.** Ajustada el mismo día, a petición suya: inglés para el jurado. El proveedor del modelo está en revisión. Ajustada también para que la consulta de incendios sea mundial (pedido por Carol el 29 dic 2026); los datos y la forma de elegir lugar se definen en otro ticket.

## Contexto
El concurso pide que la red pueda hablar con otras webs agénticas y que otras webs puedan llamarla. Hoy FOCOS no hace ninguna de las dos cosas: no tiene webs asociadas y su puente no se puede cargar desde fuera, porque las cabeceras lo bloquean.

El recorrido que se quiere enseñar: «¿Hay fuego cerca de Villaprueba y qué dice su plan de evacuación?». FOCOS calcula la distancia con datos reales, pide permiso y, si la persona acepta, consulta la web del municipio.

Lo que se entrega al concurso es FOCOS completo. La web del municipio es solo el segundo sitio que FOCOS consulta.

## Alcance
1. **Web del municipio** en `municipio-prueba/`, estática y publicada en otro dominio (ADR 0007). Municipio inventado, Villaprueba, marcado como ficticio en la página y en cada respuesta. Muestra su plan sin necesidad de chat. En inglés por defecto y en español si el navegador está en español, como `/agentes`.
2. **Red del municipio**: un solo agente, `proteccion_civil`, y una acción de lectura, `get_evacuation_plan`. Un agente y no dos, para gastar menos cupo del modelo.
3. **Consulta desde FOCOS**: `guia` puede llamar al municipio, siempre con permiso previo.
4. **Puente de FOCOS**: otras webs pueden usar `check_fires` con los mismos lugares que admita FOCOS en cualquier país, salvo la ubicación de la persona.
5. **Check de partner**: comprobación automática, en las dos direcciones, de que una web puede cargar y usar la red de la otra.

## Fuera de alcance
- Todo lo visual: acceso a los agentes desde la web, diseño de `/agentes` y aspecto del aviso de permiso. Se decide aparte. Aquí el aviso es el que trae el runtime, sin tocar.
- Chat propio en la web del municipio: necesitaría otra clave.
- Municipios reales, avisos oficiales o recomendaciones de evacuar.
- Textos de la entrega y vídeo (se actualizan después).

## Contratos

### Municipio
- Dirección prevista: `https://focos-municipio-prueba.vercel.app` (por confirmar que el nombre está libre). Red: `/evacuacion`.
- `get_evacuation_plan({ section, lang? })`, efecto `read`, disponible por el puente solo para `https://focosif.vercel.app`. `section`: `resumen`, `puntos_encuentro`, `rutas` o `que_llevar`. `lang`: `en` (por defecto) o `es`. No admite otros campos.
- Devuelve `ok`, `municipality`, `fictional: true`, `section`, `items` (textos), `updatedAt` y `notice` (es ficticio; en una emergencia, llamar al número local, 112 en España y el resto de la UE).
- Los datos salen de un archivo del municipio, no del modelo.
- El manifiesto, la red y `links.json` se pueden leer desde otros orígenes (CORS). Solo se puede enmarcar `/bridge/`.

### FOCOS
- `links.json` enlaza `municipio` con la red del municipio. `allowed_peers` contiene solo ese origen y la política sigue cerrada.
- `check_fires` admite también `villaprueba`, con un punto fijo inventado en España. Solo ese lugar está asociado al municipio de prueba: en cualquier otro, `guia` no lo consulta ni ofrece su plan.
- `bridge/bridge-actions.js` publica `check_fires` en modo lectura para cualquier origen, sin `mi-ubicacion`.
- Cabeceras: `/agentes/bridge/*` se puede enmarcar; el resto de `/agentes` sigue sin poderse. `frame-src` de `/agentes` añade solo el origen del municipio.
- Proxy del modelo: acepta además las herramientas `municipio` y `website_get_evacuation_plan`. Sin esto, la red del municipio recibiría un 400, porque se ejecuta con el modelo de FOCOS. El proxy sigue rechazando otros orígenes: una web ajena que llame a FOCOS usa su propio modelo.
- `guia` puede citar el plan del municipio diciendo de quién es y que es ficticio. Sigue sin dar instrucciones propias.

## Privacidad
Al municipio solo le llegan las peticiones de sus archivos públicos y los valores de `section` y `lang`. Nunca la ubicación, las coordenadas ni el texto de la conversación. Antes del permiso no recibe nada.

## Criterios de aceptación
1. Dada una consulta que necesita al municipio, cuando aún no hay permiso, entonces no sale ninguna petición hacia su origen.
2. Dado el aviso, cuando la persona acepta, entonces se consulta la red y la respuesta incluye el plan, el nombre del municipio y que es ficticio.
3. Dado el aviso, cuando la persona rechaza, entonces no sale ninguna petición y el asistente responde con los datos de fuego y dice que no ha consultado el plan.
4. Dada una llamada a `get_evacuation_plan` con campos de más o una sección desconocida, entonces se rechaza.
5. Dada una consulta con `mi-ubicacion`, entonces ninguna petición al municipio contiene coordenadas ni texto de la persona.
6. Dado un origen que no es FOCOS, cuando abre el puente del municipio, entonces no se le ofrece ninguna acción.
7. Dada otra web, cuando abre el puente de FOCOS, entonces puede usar `check_fires` con un lugar de España y otro de fuera, y se rechaza `mi-ubicacion`.
8. Dadas las cabeceras, entonces `/agentes/bridge/*` se puede enmarcar, y `/agentes` y `/` no.
9. Dado el proxy, entonces acepta las dos herramientas nuevas y sigue respondiendo 400 a cualquier otra y 403 a otros orígenes.
10. Dado el municipio caído, entonces el asistente responde con los datos de fuego y dice que el plan no está disponible.
11. Dadas las dos redes, entonces `build_network.mjs --check` pasa en ambas y el check de partner pasa en las dos direcciones.
12. Dada la web del municipio, entonces el aviso de que es ficticia se ve sin desplazarse en móvil y el plan se lee sin chat.
13. Dado un navegador que no está en español, entonces la página, el plan, los avisos y las descripciones de la red del municipio están en inglés, sin textos sueltos en español.
14. Dado un lugar distinto de Villaprueba, entonces no se pide permiso ni se contacta con el municipio.
15. Dada una pregunta en inglés, entonces `guia` responde en inglés también con los datos del municipio.

Los criterios 1 a 3, 5 a 7 y 10 a 14 se prueban en navegador con dos orígenes locales y el modelo simulado; el 15, con el modelo real antes de la entrega; el resto, con Vitest. Playwright se añade como dependencia de desarrollo.

## Riesgos
- **Cupo del modelo.** Las cifras son de Groq y cambiarán con el proveedor que se elija. Estimación sin medir: una pregunta con municipio gasta unas 7 peticiones, frente a unas 4 hoy. Con 100 al día serían unas 14 preguntas entre todos, y con 40 por IP, unas 5 por persona. También puede chocar con los 8.000 tokens por minuto. Se mide con la clave real antes de grabar el vídeo.
- **Seguridad.** Se abren el puente y el proxy, así que la rama pasa por el verificador `seguridad`.

## Orden
1. Mergear FOCOS-5 y el ticket de cobertura mundial, que cambia los lugares de `check_fires`. La rama `focos-3/municipio-de-prueba` sale de `main` después, porque este ticket cambia el proxy de FOCOS-5.
2. Tests en rojo, código, documentación y verificación.
3. Carol crea y mergea la PR, y después crea el proyecto de Vercel del municipio (carpeta raíz `municipio-prueba`). Hasta entonces se cumple el criterio 10.
