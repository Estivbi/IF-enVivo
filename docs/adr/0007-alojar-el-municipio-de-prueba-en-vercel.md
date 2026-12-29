# 0007: alojar el municipio de prueba en un segundo proyecto de Vercel

**Estado: aceptada el 29 dic 2026.**

## Contexto
El municipio de prueba tiene que estar en un origen distinto de `focosif.vercel.app`, gratis. Su puente debe poder enmarcarse desde FOCOS y el resto de la web no.

## Opciones
- **Segundo proyecto de Vercel, mismo repositorio.** Dominio propio, cabeceras configurables y una sola PR para los dos lados. El plan Hobby admite 25 proyectos por repositorio (https://vercel.com/docs/limits/overview). Cada subida despliega los dos proyectos y cuenta en el límite de 100 despliegues al día.
- **GitHub Pages en un repositorio nuevo.** Era la propuesta inicial. No permite cabeceras propias (https://github.com/orgs/community/discussions/54257), así que no se puede limitar quién enmarca la web, y obliga a coordinar dos repositorios.
- **Ruta dentro de FOCOS.** Descartada: es el mismo origen y no haría falta permiso.

## Decisión
Segundo proyecto de Vercel, con carpeta raíz `municipio-prueba/`.

## Consecuencias
- Carol crea el proyecto una vez. No necesita variables ni claves.
- El runtime se copia también en `municipio-prueba/`, sin cambios; las dos copias se actualizan a la vez.
- La dirección del municipio queda escrita en `links.json`, el manifiesto y las cabeceras de FOCOS.
