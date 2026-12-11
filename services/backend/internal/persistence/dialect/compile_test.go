package dialect

import (
	"strings"
	"testing"
)

func TestCompilerPreservesOpaqueLiteralsAndRejectsUnprotectedLocks(t *testing.T) {
	input := `SELECT 'literal ::jsonb FOR UPDATE =ANY($1)' AS value, uid::text FROM wharnex_automation_holds`
	got, err := Compile(input, false)
	if err != nil || !strings.Contains(got, "'literal ::jsonb FOR UPDATE =ANY($1)'") {
		t.Fatalf("literal changed: %s %v", got, err)
	}
	for _, query := range []string{`SELECT * FROM harness_tasks FOR UPDATE`, `SELECT pg_advisory_xact_lock(1)`} {
		if _, err := Compile(query, false); err == nil {
			t.Fatalf("unprotected lock accepted: %s", query)
		}
	}
}
func TestCompilerHandlesLeaseAndPriorityExpressions(t *testing.T) {
	for _, test := range []struct{ query, want string }{
		{`SELECT now()+($2 * interval '1 second')`, `wharnex_deadline ( $2 )`},
		{`SELECT EXTRACT(EPOCH FROM (now()-t.created_at))`, `wharnex_age ( t . created_at )`},
		{`SELECT id FROM harness_tasks WHERE id=ANY($1::text[])`, `IN ( SELECT value FROM json_each ( $1 ) )`},
		{`UPDATE harness_chat_agent_tasks t SET attempt=t.attempt+1 RETURNING t.task_id`, `UPDATE harness_tasks AS t SET attempt = t . attempt + 1 WHERE t.source <> 'orchestrator' RETURNING task_id`},
	} {
		got, err := Compile(test.query, true)
		if err != nil || !strings.Contains(got, test.want) {
			t.Fatalf("compiled %q: %s %v", test.query, got, err)
		}
	}
}
