package dialect

import (
	"errors"
	"strings"
)

// NativeSQL bounds an explicitly registered local connection to its own database.
// A SQL grant never grants filesystem access or authority to load executable extensions.
func NativeSQL(query string) error {
	tokens, err := Tokens(query)
	if err != nil {
		return err
	}
	if len(tokens) == 0 {
		return nil
	}
	allowed := map[string]bool{"select": true, "with": true, "explain": true, "insert": true, "update": true, "delete": true, "replace": true, "create": true, "alter": true, "drop": true}
	if !allowed[strings.ToLower(tokens[0])] {
		return errors.New("local SQL connection permits database statements only")
	}
	forbidden := map[string]bool{"attach": true, "detach": true, "pragma": true, "vacuum": true, "load_extension": true, "readfile": true, "writefile": true, "fsdir": true, "virtual": true}
	for i, token := range tokens {
		if forbidden[strings.ToLower(token)] {
			return errors.New("local SQL connection cannot access files, attach databases or load extensions")
		}
		if token == ";" && i < len(tokens)-1 {
			return errors.New("local SQL connection accepts one statement")
		}
	}
	return nil
}
