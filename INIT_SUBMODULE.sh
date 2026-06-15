#!/bin/bash
# Script to initialize sela-mpc as a git submodule
# Usage: ./init-submodule.sh <remote-repo-url>

set -e

REPO_URL="${1:-https://github.com/sela-team/sela-mpc.git}"
SUBMODULE_PATH="sela-mpc"

echo "Initializing $SUBMODULE_PATH as git submodule..."
echo "Repository: $REPO_URL"

# Check if submodule already exists
if [ -f ".gitmodules" ] && grep -q "path = $SUBMODULE_PATH" .gitmodules; then
  echo "Submodule already configured in .gitmodules"
else
  echo "Adding submodule to .gitmodules..."
  git config --file=.gitmodules --add submodule.$SUBMODULE_PATH.path $SUBMODULE_PATH
  git config --file=.gitmodules --add submodule.$SUBMODULE_PATH.url $REPO_URL
fi

echo "Initializing submodule..."
git submodule update --init --recursive $SUBMODULE_PATH

echo "Submodule initialization complete!"
echo ""
echo "To use the submodule:"
echo "  cd $SUBMODULE_PATH"
echo "  npm install"
echo "  npm run dev"
