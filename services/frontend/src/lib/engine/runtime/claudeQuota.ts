const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

/**
 * Claude supplies metadata on stdin. Persist only numeric allowance windows. Idle sessions keep re-emitting their
 * cached (possibly pre-upgrade) values, so each session is tracked by a hashed id and the one whose numbers changed
 * most recently supplies the top-level windows the Desktop reads.
 */
export function claudeQuotaStatusLine() {
  const script = `import json,os,sys,time,tempfile,hashlib
KEYS=("five_hour","seven_day")
def num(value):
 return type(value) in (int,float)
try:
 data=json.loads(sys.stdin.buffer.read(1048577))
 limits=data.get("rate_limits",{})
 windows={}
 for key in KEYS:
  window=limits.get(key,{})
  used=window.get("used_percentage")
  reset=window.get("resets_at")
  if num(used) and 0<=used<=100 and num(reset) and reset>0:
   windows[key]={"used_percentage":used,"resets_at":reset}
 if windows:
  root=os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
  os.makedirs(root,exist_ok=True)
  path=os.path.join(root,"wharnex-quota.json")
  now=time.time()
  sessions={}
  try:
   with open(path) as old:
    stored=json.load(old).get("sessions",{})
   for sid,entry in stored.items():
    if num(entry.get("changedAt")) and isinstance(entry.get("windows"),dict) and now*1000-entry["changedAt"]<604800000:
     sessions[str(sid)[:16]]={"changedAt":entry["changedAt"],"windows":entry["windows"]}
  except Exception:
   pass
  sid=hashlib.sha1(str(data.get("session_id","")).encode()).hexdigest()[:12]
  previous=sessions.get(sid,{})
  for key,value in previous.get("windows",{}).items():
   if key in KEYS and key not in windows and isinstance(value,dict) and num(value.get("resets_at")) and value["resets_at"]>now and num(value.get("used_percentage")):
    windows[key]={"used_percentage":value["used_percentage"],"resets_at":value["resets_at"]}
  changed=previous.get("changedAt") if previous.get("windows")==windows else int(now*1000)
  sessions[sid]={"changedAt":changed,"windows":windows}
  for old_sid in sorted(sessions,key=lambda item:sessions[item]["changedAt"])[:-8]:
   del sessions[old_sid]
  best=max(sessions.values(),key=lambda item:item["changedAt"])
  fd,name=tempfile.mkstemp(prefix=".wharnex-quota-",dir=root)
  with os.fdopen(fd,"w") as out: json.dump({"observedAt":int(now*1000),"windows":best["windows"],"sessions":sessions},out)
  os.replace(name,path)
except Exception:
 pass
`
  return { type: 'command', refreshInterval: 60, command: `python3 -c ${quote(script)}` }
}
