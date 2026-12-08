#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if ! command -v java >/dev/null 2>&1; then
  echo "Error: Java 21+ is required but 'java' was not found in PATH."
  exit 1
fi

JAR_FILE=""
for candidate in ./mockalatte-*.jar ./target/mockalatte-*.jar; do
  if [[ -f "$candidate" ]]; then
    JAR_FILE="$candidate"
    break
  fi
done

if [[ -z "$JAR_FILE" ]]; then
  echo "Error: No mockalatte-*.jar found in current directory or ./target/."
  echo "Build it first with: mvn package -DskipTests"
  exit 1
fi

echo "Starting Mockalatte from $JAR_FILE ..."
exec java ${JAVA_OPTS:-} -jar "$JAR_FILE" "$@"
