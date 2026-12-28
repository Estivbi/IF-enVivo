#!/usr/bin/env bash
# Funciones comunes de stibios-kit. Se carga con `source`; no se ejecuta.
# Compatible con bash 3.2 (macOS): sin ${var,,} ni arrays asociativos.

# En bash 5.2+ "&" en el reemplazo de ${var//a/b} tendría significado especial.
shopt -u patsub_replacement 2>/dev/null || true

MODULOS_VALIDOS="ui seguridad devops"
# shellcheck disable=SC2034  # lo usan install.sh y doctor.sh
# Núcleo: un solo agente lleva el ticket; el verificador revisa con contexto limpio.
AGENTES_NUCLEO="pr-reviewer"
# Agentes de versiones anteriores que ya no instala el kit (doctor avisa si siguen).
# shellcheck disable=SC2034  # lo usa doctor.sh
AGENTES_RETIRADOS="arquitecto documentacion"

# Rutas en el proyecto. `.agents/` es la carpeta neutra que leen Codex y Antigravity
# (y que Claude Code importa desde CLAUDE.md); `.claude/` solo tiene lo propio de Claude Code.
# shellcheck disable=SC2034  # las usan install.sh y doctor.sh
RUTA_BASE=".agents/rules/stibios-base.md"
# shellcheck disable=SC2034
RUTA_HERRAMIENTAS=".agents/stibios"
# Rutas y comandos de versiones anteriores (<= 0.2.0), para migrar y avisar.
# shellcheck disable=SC2034
RUTA_LEGADO=".claude/stibios"
# shellcheck disable=SC2034
COMANDOS_LEGADO="ticket exportar spec plan tasks test documentar"
# Verificadores que, fuera de Claude Code, se instalan también como skill.
# shellcheck disable=SC2034
VERIFICADORES="pr-reviewer seguridad"

# agentes_de_modulo <módulo>: agente que aporta el módulo. El de seguridad es un
# verificador y se instala siempre con su módulo; frontend y devops son agentes por
# área y solo se instalan con `agentes_por_area: si`.
agentes_de_modulo() {
  case "$1" in
    ui) echo "frontend" ;;
    seguridad) echo "seguridad" ;;
    devops) echo "devops" ;;
  esac
}

es_agente_por_area() { case "$1" in backend|frontend|devops) return 0 ;; esac; return 1; }

# agentes_esperados: lista de agentes que corresponden a la configuración cargada.
agentes_esperados() {
  local lista="$AGENTES_NUCLEO" m a
  [ "$CFG_AGENTES_AREA" = "si" ] && lista="$lista backend"
  for m in ${CFG_MODULOS//,/ }; do
    a="$(agentes_de_modulo "$m")"
    if es_agente_por_area "$a" && [ "$CFG_AGENTES_AREA" != "si" ]; then continue; fi
    lista="$lista $a"
  done
  printf '%s' "$lista"
}

# cfg_get <archivo> <clave> <defecto>: lee `clave: valor` de un YAML plano.
cfg_get() {
  local archivo="$1" clave="$2" defecto="$3" linea valor
  linea="$(grep -E "^${clave}[[:space:]]*:" "$archivo" 2>/dev/null | head -n1 || true)"
  if [ -z "$linea" ]; then printf '%s' "$defecto"; return; fi
  valor="${linea#*:}"
  valor="$(printf '%s' "$valor" | sed -E 's/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//')"
  case "$valor" in \#*) valor="" ;; esac
  valor="${valor#\"}"; valor="${valor%\"}"; valor="${valor#\'}"; valor="${valor%\'}"
  printf '%s' "$valor"
}

cargar_config() { # <archivo>
  local f="$1"
  CFG_MODULOS="$(cfg_get "$f" modulos "ui,seguridad,devops" | tr -d ' ')"
  CFG_TRACKER="$(cfg_get "$f" tracker none)"
  CFG_PREFIJO="$(cfg_get "$f" prefijo_ticket TCK)"
  CFG_TICKET_INICIAL="$(cfg_get "$f" ticket_inicial 1)"
  CFG_RAMA="$(cfg_get "$f" rama_principal main)"
  CFG_FORMATO_RAMA="$(cfg_get "$f" formato_rama "{ticket}/{descripcion}")"
  CFG_FIRMAS="$(cfg_get "$f" firmas prohibir)"
  CFG_PR="$(cfg_get "$f" quien_abre_pr persona)"
  CFG_AGENTES_AREA="$(cfg_get "$f" agentes_por_area no)"
}

# Imprime un error por línea y devuelve 1 si la configuración cargada no es válida.
validar_config() {
  local errores=0 m
  err() { printf '%s\n' "$1"; errores=$((errores + 1)); }
  for m in ${CFG_MODULOS//,/ }; do
    case " $MODULOS_VALIDOS " in *" $m "*) ;; *) err "modulos: '$m' no existe (válidos: ${MODULOS_VALIDOS})" ;; esac
  done
  case "$CFG_TRACKER" in none|jira|github|linear) ;; *) err "tracker: '$CFG_TRACKER' no válido (none | jira | github | linear)" ;; esac
  printf '%s' "$CFG_PREFIJO" | grep -qE '^[A-Za-z][A-Za-z0-9]*$' || err "prefijo_ticket: '$CFG_PREFIJO' no válido (letras y números, empieza por letra)"
  printf '%s' "$CFG_TICKET_INICIAL" | grep -qE '^[1-9][0-9]*$' || err "ticket_inicial: '$CFG_TICKET_INICIAL' no válido (entero positivo)"
  printf '%s' "$CFG_RAMA" | grep -qE '^[A-Za-z0-9._/-]+$' || err "rama_principal: '$CFG_RAMA' no válida"
  case "$CFG_FORMATO_RAMA" in *"{ticket}"*"{descripcion}"*) ;; *) err "formato_rama: debe contener {ticket} y {descripcion}, en ese orden" ;; esac
  case "$CFG_FIRMAS" in prohibir|permitir) ;; *) err "firmas: '$CFG_FIRMAS' no válido (prohibir | permitir)" ;; esac
  case "$CFG_PR" in persona|agente) ;; *) err "quien_abre_pr: '$CFG_PR' no válido (persona | agente)" ;; esac
  case "$CFG_AGENTES_AREA" in si|no) ;; *) err "agentes_por_area: '$CFG_AGENTES_AREA' no válido (si | no)" ;; esac
  [ "$errores" -eq 0 ]
}

modulo_activo() { case ",$CFG_MODULOS," in *",$1,"*) return 0 ;; esac; return 1; }

# render: sustituye las variables conocidas (stdin → stdout). Las demás {{...}} se dejan.
# Los textos llevan comillas inversas de Markdown a propósito (no se expanden).
# shellcheck disable=SC2016
render() {
  local t ticket_ej ejemplo bloque_pr bloque_firmas bloque_tickets
  t="$(cat)"
  ticket_ej="$(printf '%s' "$CFG_PREFIJO" | tr '[:upper:]' '[:lower:]')-123"
  ejemplo="${CFG_FORMATO_RAMA//\{ticket\}/$ticket_ej}"
  ejemplo="${ejemplo//\{descripcion\}/configurar-subagentes}"

  case "$CFG_PR" in
    agente) bloque_pr='Al terminar un ticket, el agente abre la PR contra `{{RAMA_PRINCIPAL}}` con título y descripción claros. Solo la persona responsable del proyecto la mergea. No se empieza el siguiente ticket hasta que el anterior está mergeado.' ;;
    *) bloque_pr='Las PRs las crea y las mergea la persona responsable del proyecto. Al terminar un ticket, el agente deja la URL de comparación de GitHub, el título y la descripción para pegar. No se empieza el siguiente ticket hasta que el anterior está mergeado.' ;;
  esac
  case "$CFG_FIRMAS" in
    permitir) bloque_firmas='Se permiten firmas o atribuciones de herramienta en commits y PRs (por ejemplo `Co-Authored-By`). El autor principal es la identidad Git configurada en el repo.' ;;
    *) bloque_firmas='Sin firmas ni atribuciones en commits, PRs ni archivos. El autor es la identidad Git configurada en el repo.' ;;
  esac
  case "$CFG_TRACKER" in
    jira) bloque_tickets='Los tickets se gestionan en Jira con el prefijo `{{PREFIJO}}-<n>`. Se redactan antes en `docs/backlog/` (skill `ticket`) y se exportan con la skill `exportar`.' ;;
    github) bloque_tickets='Los tickets se gestionan en GitHub Issues con el identificador local `{{PREFIJO}}-<n>`. Se redactan antes en `docs/backlog/` (skill `ticket`) y se exportan con la skill `exportar`.' ;;
    linear) bloque_tickets='Los tickets se gestionan en Linear con el prefijo `{{PREFIJO}}-<n>`. Se redactan antes en `docs/backlog/` (skill `ticket`) y se exportan con la skill `exportar`.' ;;
    *) bloque_tickets='Los tickets se identifican como `{{PREFIJO}}-<n>` y se redactan en `docs/backlog/` (skill `ticket`).' ;;
  esac

  t="${t//\{\{BLOQUE_PR\}\}/$bloque_pr}"
  t="${t//\{\{BLOQUE_FIRMAS\}\}/$bloque_firmas}"
  t="${t//\{\{BLOQUE_TICKETS\}\}/$bloque_tickets}"
  t="${t//\{\{RAMA_PRINCIPAL\}\}/$CFG_RAMA}"
  t="${t//\{\{FORMATO_RAMA\}\}/$CFG_FORMATO_RAMA}"
  t="${t//\{\{EJEMPLO_RAMA\}\}/$ejemplo}"
  t="${t//\{\{PREFIJO\}\}/$CFG_PREFIJO}"
  t="${t//\{\{PROYECTO\}\}/${PROYECTO:-proyecto}}"
  printf '%s\n' "$t"
}

# version_kit <kit>: tag semver si lo hay (v0.1.0, v0.1.0-3-gabc123), si no el hash, si no el archivo VERSION.
version_kit() {
  local kit="$1" v
  if v="$(git -C "$kit" describe --tags --always 2>/dev/null)" && [ -n "$v" ]; then
    printf '%s' "$v"
  elif [ -f "$kit/VERSION" ]; then
    printf 'v%s' "$(tr -d '[:space:]' < "$kit/VERSION")"
  else
    printf 'sin-version'
  fi
}

# componer_base <kit>: núcleo + módulos activos (stdout). Empieza con la cabecera
# que Antigravity necesita para cargar la regla siempre (trigger: always_on).
componer_base() {
  local kit="$1" m
  printf -- '---\ntrigger: always_on\ndescription: Reglas comunes de stibios-kit (flujo SDD/TDD, ramas, commits, seguridad). Generado; no se edita a mano.\n---\n\n'
  render < "$kit/base/core.md"
  for m in ${CFG_MODULOS//,/ }; do
    printf '\n'
    render < "$kit/base/modulos/$m.md"
  done
}

# skill_neutra <origen> <destino>: copia una skill del kit para Codex y Antigravity,
# quitando los campos de la cabecera que solo entiende Claude Code.
skill_neutra() {
  local origen="$1" destino="$2"
  rm -rf "$destino"
  cp -R "$origen" "$destino"
  sed -E '/^(argument-hint|disable-model-invocation|allowed-tools):/d' "$origen/SKILL.md" > "$destino/SKILL.md"
}

# skill_de_verificador <agente.md>: convierte un subagente verificador de Claude Code
# en una skill (stdout) para herramientas sin subagentes de proyecto.
skill_de_verificador() {
  local agente="$1" nombre descripcion
  nombre="$(cfg_get "$agente" name "")"
  descripcion="$(grep -m1 -E '^description:' "$agente" | sed -E 's/^description:[[:space:]]*//')"
  printf -- '---\nname: %s\ndescription: %s\n---\n\n' "$nombre" "$descripcion"
  # shellcheck disable=SC2016  # las comillas inversas son Markdown
  printf '**Hazlo con contexto limpio.** Si tu herramienta permite lanzar un subagente, hazlo ahí; si no, en una conversación nueva. En Claude Code existe como subagente en `.claude/agents/%s.md`.\n\n' "$nombre"
  awk 'BEGIN{n=0} /^---[[:space:]]*$/ && n<2 {n++; next} n>=2 && !t && /^[[:space:]]*$/ {next} n>=2 {t=1; print}' "$agente"
}
