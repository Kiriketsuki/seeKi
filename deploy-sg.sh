#!/usr/bin/env bash
set -euo pipefail

REMOTE="sg-server"
REMOTE_DIR="/home/sg-server-user/.seeki"
BINARY="seeki"
TARGET="x86_64-unknown-linux-musl"

# Label for the deploy messages and the backup file names. It is the nearest
# calver release tag that HEAD contains, the same value that build.rs bakes
# into the binary. Prerelease tags such as v26.5.1.0n260424gf676446 do not
# count. Without git or a tag, the label is "untagged".
release_label() {
  local tag
  tag=$(git describe --tags --abbrev=0 --match 'v[0-9]*' --exclude 'v*[a-z]*[0-9]*' 2>/dev/null) || tag=""
  if [ -n "$tag" ]; then
    printf '%s\n' "${tag#v}"
  else
    printf 'untagged\n'
  fi
}

usage() {
  echo "Usage: $0 {deploy|rollback|status}"
  echo ""
  echo "  deploy    Build, upload, and deploy (keeps timestamped backup)"
  echo "  rollback  Restore the previous binary"
  echo "  status    Show service status and available backups"
  exit 1
}

cmd_deploy() {
  # The old check compared VERSION with Cargo.toml. The retrofit deleted
  # VERSION, and no tool keeps the Cargo.toml version in step with the
  # release tags, so that check is gone.
  VERSION=$(release_label)
  echo "==> Deploying seeki v${VERSION}"
  echo "==> Building frontend..."
  (cd frontend && npm run build --silent)

  echo "==> Building release binary (musl)..."
  cargo build --release --target "$TARGET" 2>&1 | grep -E 'Compiling seeki|Finished|error'

  LOCAL_BIN="target/${TARGET}/release/${BINARY}"
  if [ ! -f "$LOCAL_BIN" ]; then
    echo "FATAL: binary not found at $LOCAL_BIN"
    exit 1
  fi

  echo "==> Uploading to ${REMOTE}..."
  scp -q "$LOCAL_BIN" "${REMOTE}:/tmp/${BINARY}-deploy"

  echo "==> Deploying on ${REMOTE} (sudo will prompt for password)..."
  ssh -t "$REMOTE" "
    set -e
    STAMP=\$(date +%Y%m%d-%H%M%S)
    if [ -f ${REMOTE_DIR}/${BINARY} ]; then
      cp ${REMOTE_DIR}/${BINARY} ${REMOTE_DIR}/${BINARY}.v${VERSION}.\${STAMP}.bak
      ln -sf ${REMOTE_DIR}/${BINARY}.v${VERSION}.\${STAMP}.bak ${REMOTE_DIR}/${BINARY}.prev
    fi
    sudo systemctl stop seeki.service
    mv /tmp/${BINARY}-deploy ${REMOTE_DIR}/${BINARY}
    chmod +x ${REMOTE_DIR}/${BINARY}
    sudo systemctl start seeki.service
    sleep 2
    if systemctl is-active --quiet seeki.service; then
      echo \"==> seeki v${VERSION} is running (backup: ${BINARY}.v${VERSION}.\${STAMP}.bak)\"
    else
      echo 'FATAL: seeki.service failed to start — rolling back'
      cp ${REMOTE_DIR}/${BINARY}.prev ${REMOTE_DIR}/${BINARY}
      sudo systemctl start seeki.service
      exit 1
    fi
  "
  echo "==> Done."
}

cmd_rollback() {
  echo "==> Rolling back on ${REMOTE}..."
  ssh -t "$REMOTE" "
    set -e
    if [ ! -e ${REMOTE_DIR}/${BINARY}.prev ]; then
      echo 'FATAL: no previous backup found'
      exit 1
    fi
    PREV=\$(readlink -f ${REMOTE_DIR}/${BINARY}.prev)
    echo \"Restoring: \${PREV}\"
    sudo systemctl stop seeki.service
    cp \"\${PREV}\" ${REMOTE_DIR}/${BINARY}
    chmod +x ${REMOTE_DIR}/${BINARY}
    sudo systemctl start seeki.service
    sleep 2
    if systemctl is-active --quiet seeki.service; then
      echo '==> seeki.service is running (rolled back)'
    else
      echo 'FATAL: seeki.service failed to start after rollback'
      exit 1
    fi
  "
  echo "==> Done."
}

cmd_status() {
  ssh "$REMOTE" "
    echo '--- Service ---'
    systemctl is-active seeki.service && echo 'Running' || echo 'Stopped'
    echo ''
    echo '--- Backups ---'
    ls -lht ${REMOTE_DIR}/${BINARY}*.bak 2>/dev/null || echo 'No backups found'
    echo ''
    echo '--- Current symlink ---'
    ls -l ${REMOTE_DIR}/${BINARY}.prev 2>/dev/null || echo 'No .prev symlink'
  "
}

case "${1:-}" in
  deploy)  cmd_deploy ;;
  rollback) cmd_rollback ;;
  status)  cmd_status ;;
  *)       usage ;;
esac
