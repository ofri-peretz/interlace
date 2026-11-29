#!/bin/bash
# One headless Claude Code session on one task, in one arm. usage: run.sh ARM TASK REP
#   ARM A: no MCP server.  ARM B: the codegraph server hookset pins (STATIONS, its stations.json).
#   ARM L: the typescript-lsp plugin copy beside this script.
# WORK/A, WORK/B and WORK/L are clean checkouts of the repo; WORK/B has `codegraph init` run in it.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd); WORK=${WORK:?set WORK to the folder holding the A and B checkouts}
ARM=$1; TASK=$(sed -n "${2}p" "$HERE/tasks.txt"); mkdir -p "$WORK/out"
if [ "$ARM" = B ]; then
  node -e 'const s=require(process.argv[1]).claude.mcp[0];console.log(JSON.stringify({mcpServers:{[s.id]:s.server}}))' "${STATIONS:?set STATIONS to the stations.json hookset pins}" > "$WORK/mcp-B.json"
else echo '{"mcpServers":{}}' > "$WORK/mcp-$ARM.json"; fi
EXTRA=(); [ "$ARM" = L ] && EXTRA=(--plugin-dir "$HERE/typescript-lsp-plugin")
cd "$WORK/$ARM" && perl -e 'alarm shift; exec @ARGV' 900 claude -p "$TASK" --model "${MODEL:-claude-sonnet-5-5}" --output-format stream-json --verbose \
  --disallowedTools Agent --strict-mcp-config --mcp-config "$WORK/mcp-$ARM.json" ${EXTRA[@]+"${EXTRA[@]}"} \
  --allowedTools "Read,Grep,Glob,LS,Bash(grep:*),Bash(rg:*),Bash(git grep:*),Bash(find:*),Bash(ls:*),Bash(cat:*),Bash(sed:*),Bash(head:*),mcp__codegraph__codegraph_explore,LSP" \
  > "$WORK/out/out-$ARM-$2-$3.jsonl" 2> "$WORK/out/err-$ARM-$2-$3.txt"
