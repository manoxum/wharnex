// Package dialect adapts the application's fixed PostgreSQL SQL vocabulary to SQLite.
package dialect

import (
	"fmt"
	"strings"
	"unicode"
)

// Tokens keeps quoted literals and identifiers opaque. Bound values never enter this lexer.
func Tokens(s string) ([]string, error) {
	var out []string
	for i := 0; i < len(s); {
		if unicode.IsSpace(rune(s[i])) {
			i++
			continue
		}
		if strings.HasPrefix(s[i:], "--") {
			if n := strings.IndexByte(s[i:], '\n'); n >= 0 {
				i += n + 1
				continue
			}
			break
		}
		if strings.HasPrefix(s[i:], "/*") {
			n := strings.Index(s[i+2:], "*/")
			if n < 0 {
				return nil, fmt.Errorf("unterminated SQL comment")
			}
			i += n + 4
			continue
		}
		start := i
		if s[i] == '\'' || s[i] == '"' {
			quote := s[i]
			i++
			closed := false
			for i < len(s) {
				if s[i] == quote {
					i++
					if i < len(s) && s[i] == quote {
						i++
						continue
					}
					closed = true
					break
				}
				i++
			}
			if !closed {
				return nil, fmt.Errorf("unterminated SQL quote")
			}
		} else if unicode.IsLetter(rune(s[i])) || s[i] == '_' || s[i] == '$' || s[i] >= '0' && s[i] <= '9' {
			i++
			for i < len(s) && (unicode.IsLetter(rune(s[i])) || s[i] == '_' || s[i] == '$' || s[i] >= '0' && s[i] <= '9') {
				i++
			}
		} else {
			i++
			for _, op := range []string{"->>", "::", "||", "#-", "->", "<=", ">=", "<>", "!="} {
				if strings.HasPrefix(s[start:], op) {
					i = start + len(op)
					break
				}
			}
		}
		out = append(out, s[start:i])
	}
	return out, nil
}

func eq(a, b string) bool { return strings.EqualFold(a, b) }
func match(tokens []string, words ...string) bool {
	if len(tokens) < len(words) {
		return false
	}
	for i, w := range words {
		if !eq(tokens[i], w) {
			return false
		}
	}
	return true
}
func end(tokens []string, start int) int {
	depth := 0
	for i := start; i < len(tokens); i++ {
		if tokens[i] == "(" {
			depth++
		}
		if tokens[i] == ")" {
			depth--
			if depth == 0 {
				return i
			}
		}
	}
	return -1
}
