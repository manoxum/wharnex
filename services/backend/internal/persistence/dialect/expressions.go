package dialect

import "strings"

func expression(t []string) (string, int) {
	if len(t) >= 10 && match(t, "now", "(", ")", "+", "(") && match(t[6:], "*", "interval", "'1 second'", ")") {
		return "wharnex_deadline ( " + t[5] + " )", 10
	}
	if match(t, "EXTRACT", "(", "EPOCH", "FROM", "(", "now", "(", ")", "-") {
		stop := end(t, 1)
		if stop > 10 {
			return "wharnex_age ( " + strings.Join(t[9:stop-1], " ") + " )", stop + 1
		}
	}
	if len(t) >= 3 && eq(t[0], "payload") && t[1] == "||" && strings.HasPrefix(t[2], "$") {
		return "wharnex_json_merge ( payload , " + t[2] + " )", 3
	}
	if match(t, "payload", "-", "'_request_knowledge'", "-", "'_request_support_artifacts'", "-", "'baseline_file_snapshots'", "#-", "'{context,manifest,files}'") {
		return "json_remove ( payload , '$._request_knowledge' , '$._request_support_artifacts' , '$.baseline_file_snapshots' , '$.context.manifest.files' )", 9
	}
	if len(t) >= 3 && eq(t[1], "ILIKE") {
		return "wharnex_ilike ( " + t[0] + " , " + t[2] + " )", 3
	}
	if match(t, "ON", "CONFLICT", "ON", "CONSTRAINT", "wharnex_ui_test_sessions_target_key") {
		return "ON CONFLICT ( project_path , environment_id , test_id )", 5
	}
	return "", 0
}
