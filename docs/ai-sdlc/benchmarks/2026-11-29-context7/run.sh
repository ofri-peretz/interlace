#!/bin/bash
# One headless session. usage: run.sh ARM(A|C) TASK REP.  Arm A: WebSearch/WebFetch/Read only. Arm C: same + Context7 MCP.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd); ARM=$1; TASK=$(sed -n "${2}p" "$HERE/tasks.txt")
ALLOW="WebSearch,WebFetch,Read"; [ "$ARM" = C ] && ALLOW="$ALLOW,mcp__context7__resolve-library-id,mcp__context7__query-docs"
cd "$HERE/work/$ARM" && perl -e 'alarm shift; exec @ARGV' 600 claude -p "$TASK" --model claude-sonnet-5-5 --output-format stream-json --verbose \
  --max-budget-usd 1.00 --disallowedTools "Agent,Bash" --strict-mcp-config --mcp-config "$HERE/mcp-$ARM.json" --allowedTools "$ALLOW" \
  > "$HERE/out/out-$ARM-$2-$3.jsonl" 2> "$HERE/out/err-$ARM-$2-$3.txt"
