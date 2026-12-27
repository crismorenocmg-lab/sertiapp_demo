#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "=== Desplegando SERTIAPP Demo en Docker ==="
docker compose up -d --build
echo "=== Estado de los contenedores ==="
docker compose ps
echo ""
echo "SERTIAPP Demo está corriendo en segundo plano."
echo "URL local:  http://192.168.1.14:5174"
echo "URL túnel:  https://hemistichal-songful-gilda.ngrok-free.dev"
