#!/usr/bin/env bash
# solo-lectura.sh — hook PreToolUse de Claude Code para los verificadores (pr-reviewer,
# seguridad). Lo instala el kit en .claude/hooks/ y lo declaran los propios subagentes
# en su front-matter, así que solo actúa mientras corre un verificador.
#
# Recibe por stdin el JSON de la llamada a Bash. Si el comando escribe en el repo,
# en git o fuera (redirecciones, rm, sed -i, git commit/push, gh pr create...), lo
# bloquea con código 2 y explica el motivo por stderr. Deja pasar tests, linter,
# tipos y lecturas (git diff, git log, grep...).
#
# Es una red de seguridad, no una garantía: un comando retorcido (por ejemplo, un
# script de Python que escriba un archivo) puede escaparse. La regla de no modificar
# archivos sigue estando en el prompt del verificador.
set -u

entrada="$(cat)"

# Extrae tool_input.command; sin jq, analiza el JSON entero (más falsos positivos,
# nunca menos bloqueos).
if command -v jq >/dev/null 2>&1; then
  cmd="$(printf '%s' "$entrada" | jq -r '.tool_input.command // empty' 2>/dev/null)" || cmd="$entrada"
else
  cmd="$entrada"
fi
[ -n "$cmd" ] || exit 0

bloquear() {
  printf 'Bloqueado por el hook de solo lectura: %s.\n' "$1" >&2
  printf 'Eres un verificador: no modificas archivos ni el repositorio. Informa del cambio que harías y lo aplicará el agente principal.\n' >&2
  exit 2
}

# Quita el contenido entre comillas (patrones de grep, mensajes) para no confundirlo
# con operadores, y las redirecciones inofensivas.
limpio="$(printf '%s\n' "$cmd" \
  | sed -E "s/'[^']*'/''/g; s/\"[^\"]*\"/\"\"/g" \
  | sed -E 's#[0-9]*>>?[[:space:]]*/dev/(null|stdout|stderr)##g; s#[0-9]*>&[0-9-]##g; s#&>[[:space:]]*/dev/null##g')"

# Redirección a archivo
if printf '%s\n' "$limpio" | grep -Eq '>'; then
  bloquear "redirige la salida a un archivo"
fi

# Inicio de cada orden: principio de línea, tras ; & | ( ` $( o tras sudo/env/xargs/time
INI='(^|[;&|(`]|\$\()[[:space:]]*((sudo|env|xargs|time|command|nohup)[[:space:]]+([^[:space:]]+[[:space:]]+)*)?'

if printf '%s\n' "$limpio" | grep -Eq "${INI}(rm|rmdir|mv|cp|mkdir|touch|chmod|chown|ln|tee|truncate|dd|install|patch|shred|unlink)([[:space:]]|$)"; then
  bloquear "el comando modifica archivos"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}(sed|perl|ruby)[[:space:]]+([^;&|]*[[:space:]])?-[a-zA-Z]*i"; then
  bloquear "edita archivos en el sitio (-i)"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}git[[:space:]]+(-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?[[:space:]]+)*(commit|push|add|rm|mv|reset|checkout|switch|restore|stash|merge|rebase|cherry-pick|revert|tag|clean|apply|am|pull|init|clone|worktree|update-ref|notes)([[:space:]]|$)"; then
  bloquear "cambia el repositorio git"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}git[[:space:]]+(-[^[:space:]]+([[:space:]]+[^-[:space:]][^[:space:]]*)?[[:space:]]+)*branch[[:space:]]+(-[a-zA-Z]*[dDmMcC]|--delete|--move|--copy)"; then
  bloquear "cambia ramas de git"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}gh[[:space:]]+(pr|issue|release|repo|label|secret|variable|workflow|run)[[:space:]]+(create|merge|close|reopen|edit|comment|review|delete|ready|lock|unlock|transfer|set|enable|disable|rerun|cancel|upload|fork|rename|archive)([[:space:]]|$)"; then
  bloquear "hace cambios en GitHub"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}gh[[:space:]]+api([[:space:]]|$)" \
   && printf '%s\n' "$limpio" | grep -Eq '(-X|--method)[[:space:]]*(POST|PUT|PATCH|DELETE)|[[:space:]](-f|-F|--field|--raw-field|--input)[[:space:]]'; then
  bloquear "hace cambios en GitHub mediante la API"
fi
if printf '%s\n' "$limpio" | grep -Eq "${INI}(npm|pnpm|yarn|bun)[[:space:]]+(install|i|add|remove|uninstall|rm|update|up|upgrade|publish|version)([[:space:]]|$)|${INI}(pip|pip3|uv|poetry)[[:space:]]+(install|uninstall|add|remove|publish)([[:space:]]|$)|${INI}cargo[[:space:]]+(add|remove|install|publish|update|fix)([[:space:]]|$)|${INI}go[[:space:]]+(get|mod[[:space:]]+tidy)([[:space:]]|$)"; then
  bloquear "instala, quita o publica dependencias"
fi

exit 0
