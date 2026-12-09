package dialect

// PostgreSQL's updatable compatibility view hides retired Orchestrator rows on
// reads AND mutations. SQLite writes its base table under the identical filter.
func taskViewGuard(t []string) []string {
	for i := 0; i < len(t); i++ {
		tableAt := -1
		if eq(t[i], "UPDATE") && i+1 < len(t) && eq(t[i+1], "harness_chat_agent_tasks") {
			tableAt = i + 1
		}
		if match(t[i:], "DELETE", "FROM", "harness_chat_agent_tasks") {
			tableAt = i + 2
		}
		if tableAt < 0 {
			continue
		}
		alias := ""
		next := tableAt + 1
		if next < len(t) && eq(t[next], "AS") {
			next++
		}
		if next < len(t) && !eq(t[next], "SET") && !eq(t[next], "WHERE") && !eq(t[next], "RETURNING") && t[next] != ";" {
			alias = t[next] + "."
		}
		where, stop, depth := -1, len(t), 0
		for j := tableAt + 1; j < len(t); j++ {
			if t[j] == "(" {
				depth++
			}
			if t[j] == ")" {
				depth--
			}
			if depth != 0 {
				continue
			}
			if eq(t[j], "WHERE") {
				where = j
			}
			if eq(t[j], "RETURNING") || t[j] == ";" {
				stop = j
				break
			}
		}
		result := append([]string(nil), t[:stop]...)
		if where >= 0 {
			result = append([]string(nil), t[:where+1]...)
			result = append(result, "(")
			result = append(result, t[where+1:stop]...)
			result = append(result, ")", "AND")
		}
		if where < 0 {
			result = append(result, "WHERE")
		}
		result = append(result, alias+"source", "<>", "'orchestrator'")
		return append(result, t[stop:]...)
	}
	return t
}
