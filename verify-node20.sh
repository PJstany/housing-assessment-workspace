echo "=== Node & NVM Version Check ==="
echo "node: $(node -v)"
echo "npm:  $(npm -v)"
echo "npx:  $(npx --version)"
echo "nvm:  $(nvm --version)"
echo "nvm current: $(nvm current)"
echo
echo "=== Executable Paths ==="
which node
which npm
which npx
echo
echo "=== Vitest Check ==="
npx vitest --version || echo "Vitest not installed globally — will run from project"
