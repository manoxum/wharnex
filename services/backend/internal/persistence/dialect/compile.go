package dialect

import (
	"fmt"
	"strings"
)

// Compile accepts only application SQL. SQLite owns a reserved writer lock for
// every transaction before FOR UPDATE/advisory transaction locks can be adapted.
func Compile(query string, transaction bool) (string, error) {
	t, err := Tokens(query)
	if err != nil {
		return "", err
	}
	if len(t) == 0 {
		return "", nil
	}
	if match(t, "SELECT", "pg_database_size", "(", "current_database", "(", ")", ")") && (len(t) == 7 || len(t) == 8 && t[7] == ";") {
		return "SELECT page_count * page_size FROM pragma_page_count(), pragma_page_size()", nil
	}
	if match(t, "SELECT", "pg_advisory_xact_lock", "(") {
		if !transaction {
			return "", fmt.Errorf("SQLite transaction lock requires an immediate transaction")
		}
		for _, token := range t {
			if strings.HasPrefix(token, "$") {
				return "SELECT " + token, nil
			}
		}
		return "SELECT 1", nil
	}
	t = taskViewGuard(t)
	var out []string
	for i := 0; i < len(t); {
		if replacement, consumed := expression(t[i:]); consumed > 0 {
			out = append(out, replacement)
			i += consumed
			continue
		}
		if t[i] == "::" {
			if i+1 >= len(t) {
				return "", fmt.Errorf("incomplete SQL cast")
			}
			switch strings.ToLower(t[i+1]) {
			case "text", "jsonb", "int", "integer", "bigint", "float8":
			default:
				return "", fmt.Errorf("unsupported application SQL cast")
			}
			i += 2
			if i+1 < len(t) && t[i] == "[" && t[i+1] == "]" {
				i += 2
			}
			continue
		}
		if match(t[i:], "FOR", "UPDATE") {
			if !transaction {
				return "", fmt.Errorf("SQLite row lock requires an immediate transaction")
			}
			i += 2
			if match(t[i:], "SKIP", "LOCKED") {
				i += 2
			}
			continue
		}
		if match(t[i:], "=", "ANY", "(") {
			stop := end(t, i+2)
			if stop < 0 {
				return "", fmt.Errorf("invalid SQL array membership")
			}
			inside, err := Compile(strings.Join(t[i+3:stop], " "), transaction)
			if err != nil {
				return "", err
			}
			out = append(out, "IN ( SELECT value FROM json_each ( "+inside+" ) )")
			i = stop + 1
			continue
		}
		if eq(t[i], "harness_chat_agent_tasks") {
			if len(out) > 0 && eq(out[len(out)-1], "FROM") && !eq(t[0], "DELETE") {
				out = append(out, "( SELECT * FROM harness_tasks WHERE source <> 'orchestrator' )")
			} else {
				out = append(out, "harness_tasks")
			}
			i++
			continue
		}
		// PostgreSQL permits UPDATE table alias; SQLite requires AS.
		if eq(t[i], "UPDATE") && i+3 < len(t) && eq(t[i+3], "SET") && !eq(t[i+2], "AS") {
			table := t[i+1]
			if eq(table, "harness_chat_agent_tasks") {
				table = "harness_tasks"
			}
			out = append(out, "UPDATE", table, "AS", t[i+2])
			i += 3
			continue
		}
		if eq(t[i], "RETURNING") {
			out = append(out, t[i])
			i++
			for i < len(t) {
				if i+2 < len(t) && t[i+1] == "." {
					i += 2
				}
				out = append(out, t[i])
				i++
			}
			break
		}
		names := map[string]string{"greatest": "max", "least": "min", "jsonb_object_agg": "json_group_object"}
		if name, ok := names[strings.ToLower(t[i])]; ok {
			out = append(out, name)
		} else {
			out = append(out, t[i])
		}
		i++
	}
	return strings.Join(out, " "), nil
}
