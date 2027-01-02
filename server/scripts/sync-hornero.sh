#!/bin/sh
# Copia las reglas de Hornero del cliente al server (son el mismo codigo a proposito: el
# cliente adelanta su hornero con las mismas cuentas). Correr despues de tocar
# World.ts, levels.ts o constants.ts en src/games/hornero/game/.
cd "$(dirname "$0")/../.." || exit 1
mkdir -p server/src/games/hornero
for f in constants levels World; do
  { echo "// COPIA de src/games/hornero/game/$f.ts (server/scripts/sync-hornero.sh). No editar aca."
    sed -E 's#from "\./(constants|levels|World)"#from "./\1.js"#' "src/games/hornero/game/$f.ts"; } > "server/src/games/hornero/$f.ts"
done
