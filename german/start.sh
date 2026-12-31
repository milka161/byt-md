#!/bin/sh
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install || exit 1
while :; do node index.js; [ $? -eq 42 ] || break; done
