#!/bin/sh
node "$(dirname "$0")/logic.js" | python3 -c "
import sys,json
l=sys.stdin.read().strip().split('\n')[-1]
try:
  r=json.loads(l)
  for n,ok in r:print('OK  ' if ok else 'FAIL',n)
  sys.exit(0 if all(ok for _,ok in r) else 1)
except Exception as e:print(l);sys.exit(2)"
