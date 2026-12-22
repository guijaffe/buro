#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  source "$HOME/.nvm/nvm.sh"
fi
if ! command -v node >/dev/null; then
  echo "Для запуска нужен Node.js 20 или новее. https://nodejs.org/"
  read -k 1
  exit 1
fi
exec node scripts/server.js --open
