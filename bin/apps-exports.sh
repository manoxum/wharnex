#!/bin/bash

cd "$(dirname "$(readlink -f "$0")")/.."

source bin/src/env.sh
echo "Current working dir: $(pwd)"


echo "Local backup exports are disabled for this project."
