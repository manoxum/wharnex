const quote = (value: string) => `'${value.replaceAll("'", `'\\''`)}'`

/**
 * Claude supplies metadata on stdin. Persist only numeric allowance windows. Every running session re-emits its own
 * last-seen (possibly pre-upgrade) numbers, so sessions are tracked by a hashed id and each window is taken from the
 * session whose reported numbers moved most recently. A window that merely lapsed is not a change, and sessions are
 * retired by when they last reported, so idle ones cannot pass for news. The file stays within the Desktop's read bound.
 */
export function claudeQuotaStatusLine() {
  const script = `import json,os,sys,time,tempfile,hashlib
KEYS=("five_hour","seven_day")
def num(value):
 return type(value) in (int,float)
def live(value,now):
 return isinstance(value,dict) and num(value.get("used_percentage")) and num(value.get("resets_at")) and value["resets_at"]>now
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
  stamp=int(now*1000)
  sessions={}
  try:
   with open(path) as old:
    stored=json.load(old).get("sessions",{})
   for key,entry in stored.items():
    if num(entry.get("changedAt")) and isinstance(entry.get("windows"),dict):
     seen=entry["seenAt"] if num(entry.get("seenAt")) else entry["changedAt"]
     if stamp-seen<604800000:
      sessions[str(key)[:16]]={"changedAt":entry["changedAt"],"seenAt":seen,"windows":entry["windows"]}
  except Exception:
   pass
  sid=hashlib.sha1(str(data.get("session_id","")).encode()).hexdigest()[:12]
  previous=sessions.get(sid)
  known=previous["windows"] if previous else {}
  changed=previous is None or any(known.get(key)!=windows[key] for key in windows)
  for key in KEYS:
   if key not in windows and live(known.get(key),now):
    windows[key]={"used_percentage":known[key]["used_percentage"],"resets_at":known[key]["resets_at"]}
  sessions[sid]={"changedAt":stamp if changed else previous["changedAt"],"seenAt":stamp,"windows":windows}
  def pack():
   top={}
   for key in KEYS:
    holders=[entry for entry in sessions.values() if live(entry["windows"].get(key),now)]
    if holders:
     top[key]=max(holders,key=lambda entry:entry["changedAt"])["windows"][key]
   return json.dumps({"observedAt":stamp,"windows":top,"sessions":sessions},separators=(",",":"))
  body=pack()
  while len(sessions)>1 and (len(sessions)>18 or len(body)>4000):
   del sessions[min((key for key in sessions if key!=sid),key=lambda key:sessions[key]["seenAt"])]
   body=pack()
  fd,name=tempfile.mkstemp(prefix=".wharnex-quota-",dir=root)
  with os.fdopen(fd,"w") as out: out.write(body)
  os.replace(name,path)
except Exception:
 pass
`
  return { type: 'command', refreshInterval: 60, command: `python3 -c ${quote(script)}` }
}
