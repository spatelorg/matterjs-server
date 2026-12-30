#!/usr/bin/env bash
# smoke.sh <matter-server.tgz>: install the package with npm, start it with empty data, check version and extensions.
set -euo pipefail
package=$(realpath "$1")
work=$(mktemp -d)
stop() { [ -z "${pid:-}" ] || { kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null; }; rm -rf "$work" || true; }
trap 'code=$?; stop || true; exit $code' EXIT
npm install --silent --omit=dev --prefix "$work" "matter-server@file:$package"
server=$work/node_modules/matter-server
want=$(node -p "require('$server/package.json').version")
node "$server/dist/esm/MatterServer.js" --storage-path "$work/data" --port 15580 --listen-address 127.0.0.1 > "$work/log" 2>&1 &
pid=$!
for _ in $(seq 60); do
    grep -q "Matter Controller started" "$work/log" && break
    kill -0 "$pid" 2>/dev/null || break
    sleep 1
done
grep -q "Matter Controller started" "$work/log" && grep -qF "matter-server/$want " "$work/log" || { tail -40 "$work/log"; exit 1; }
if grep -E "can no longer be extended|ERROR|FATAL" "$work/log"; then exit 1; fi
cd "$server"
node --input-type=module -e '
    import "@matter-server/custom-clusters";
    import { Matter } from "@matter/main/model";
    for (const name of ["OccupancySensing", "BridgedDeviceBasicInformation"]) {
        const own = Matter.clusters(name).attributes.filter(a => a.id >>> 16 === 0xfff1).length;
        console.log(`${name}: ${own} custom attributes`);
        if (!own) process.exit(1);
    }'
echo "matter-server $want starts"
