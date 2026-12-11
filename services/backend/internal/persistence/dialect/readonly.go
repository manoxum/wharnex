package dialect

import (
	"errors"
	"strings"
)

// ReadOnly rejects transaction/connection controls before SQLite's query_only
// guard. A statement cannot turn that guard off or terminate its owning transaction.
func ReadOnly(query string) error {
	tokens, err := Tokens(query)
	if err != nil {
		return err
	}
	if len(tokens) == 0 {
		return nil
	}
	if !eq(tokens[0], "SELECT") && !eq(tokens[0], "WITH") && !eq(tokens[0], "EXPLAIN") {
		return errors.New("read-only SQL permits SELECT, WITH and EXPLAIN only")
	}
	forbidden := map[string]bool{"insert": true, "update": true, "delete": true, "replace": true, "create": true, "drop": true, "alter": true, "attach": true, "detach": true, "pragma": true, "begin": true, "commit": true, "rollback": true, "vacuum": true, "reindex": true}
	for i, token := range tokens {
		if token == ";" && i < len(tokens)-1 {
			return errors.New("read-only SQL accepts one statement")
		}
		if eq(token, "replace") && i+1 < len(tokens) && tokens[i+1] == "(" {
			continue
		}
		if forbidden[strings.ToLower(token)] {
			return errors.New("read-only SQL cannot mutate data or connection state")
		}
	}
	return nil
}
