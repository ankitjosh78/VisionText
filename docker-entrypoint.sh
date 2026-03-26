#!/bin/bash
set -e

echo "Waiting for Qdrant to be ready..."
until nc -z ${QDRANT_HOST:-qdrant} ${QDRANT_PORT:-6333}; do
    echo "Qdrant is unavailable - sleeping"
    sleep 2
done

echo "Qdrant is up - starting application"

exec "$@"
