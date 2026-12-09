import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { claudeQuotaStatusLine } from '../claudeQuota'

it('keeps every window steady while twelve idle sessions repeatedly report stale numbers', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wharnex-quota-'))
  const soon = Math.floor(Date.now() / 1000) + 3600
  const idle = (index: number) => ({ session_id: `idle-${index}`, rate_limits: { seven_day: { used_percentage: 50 + index, resets_at: 9999999999 } } })
  const samples = [...Array.from({ length: 12 }, (_, index) => idle(index)),
    { session_id: 'active', rate_limits: { five_hour: { used_percentage: 11, resets_at: soon }, seven_day: { used_percentage: 74, resets_at: 9999999999 } } },
    ...Array.from({ length: 24 }, (_, index) => idle(index % 12))]
  // Execute the exact generated projection with fresh globals for every stdin
  // message, retaining its real file I/O. A controlled clock avoids timestamp
  // ties; one interpreter avoids measuring 37 Python startups as a UI timeout.
  const harness = `import io,json,os,shlex,sys,time
program=compile(shlex.split(sys.argv[1])[2],"<claude-status>","exec")
samples=json.loads(sys.argv[2])
clock=time.time()
records=[]
for index,sample in enumerate(samples):
 time.time=lambda: clock+index/100
 sys.stdin=io.TextIOWrapper(io.BytesIO(json.dumps(sample).encode()))
 exec(program,{})
 with open(os.path.join(os.environ["CLAUDE_CONFIG_DIR"],"wharnex-quota.json")) as file:
  raw=file.read()
 records.append({"length":len(raw),"windows":json.loads(raw)["windows"]})
print(json.dumps(records))`
  try {
    const records = JSON.parse(execFileSync('python3', ['-c', harness, claudeQuotaStatusLine().command, JSON.stringify(samples)], {
      env: { ...process.env, CLAUDE_CONFIG_DIR: directory }, encoding: 'utf8',
    })) as Array<{ length: number; windows: unknown }>
    expect(records).toHaveLength(37)
    for (const recorded of records.slice(13)) {
      expect(recorded.length).toBeLessThanOrEqual(4096)
      expect(recorded.windows).toEqual({ five_hour: { used_percentage: 11, resets_at: soon }, seven_day: { used_percentage: 74, resets_at: 9999999999 } })
    }
  } finally { rmSync(directory, { recursive: true }) }
})
