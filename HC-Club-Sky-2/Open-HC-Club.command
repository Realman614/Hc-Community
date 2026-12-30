#!/bin/zsh
cd "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if command -v node >/dev/null; then
  node tools/open.mjs
elif command -v python3 >/dev/null; then
  cd website || exit 1
  python3 - <<'PY'
import http.server, webbrowser
with http.server.ThreadingHTTPServer(('127.0.0.1',0),http.server.SimpleHTTPRequestHandler) as server:
    url='http://localhost:'+str(server.server_port)
    print('HC Club is running at',url)
    webbrowser.open(url)
    server.serve_forever()
PY
else
  echo "Open the website folder with Live Server, or install Node.js."
  read -r "?Press Return to close."
fi
