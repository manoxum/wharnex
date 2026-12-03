const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

/** Claude supplies metadata on stdin. Persist only numeric allowance windows. */
export function claudeQuotaStatusLine() {
  const script = `import json,os,sys,time,tempfile
try:
 data=json.loads(sys.stdin.buffer.read(1048577))
 limits=data.get("rate_limits",{})
 windows={}
 for key in ("five_hour","seven_day"):
  window=limits.get(key,{})
  used=window.get("used_percentage")
  reset=window.get("resets_at")
  if type(used) in (int,float) and 0<=used<=100 and type(reset) in (int,float) and reset>0:
   windows[key]={"used_percentage":used,"resets_at":reset}
 if windows:
  root=os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
  os.makedirs(root,exist_ok=True)
  fd,name=tempfile.mkstemp(prefix=".wharnex-quota-",dir=root)
  with os.fdopen(fd,"w") as out: json.dump({"observedAt":int(time.time()*1000),"windows":windows},out)
  os.replace(name,os.path.join(root,"wharnex-quota.json"))
except Exception:
 pass
`
  return { type: 'command', refreshInterval: 60, command: `python3 -c ${quote(script)}` }
}
