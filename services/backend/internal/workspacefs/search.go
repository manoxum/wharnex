package workspacefs

import (
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

const DefaultSearchLimit = 250
const MaxSearchLimit = 1000

type SearchOptions struct {
	Query         string
	CaseSensitive bool
	Regex         bool
	WholeWord     bool
	Fuzzy         bool
	Limit         int
}

type SearchMatch struct {
	Path      string `json:"path"`
	Line      int    `json:"line"`
	Column    int    `json:"column"`
	Preview   string `json:"preview"`
	EndLine   int    `json:"end_line,omitempty"`
	EndColumn int    `json:"end_column,omitempty"`
	SHA256    string `json:"sha256,omitempty"`
}

type SearchResult struct {
	Matches   []SearchMatch `json:"matches"`
	Truncated bool          `json:"truncated"`
}

func Search(root string, options SearchOptions) (SearchResult, error) {
	query := strings.ReplaceAll(options.Query, "\r\n", "\n")
	if query == "" {
		return SearchResult{Matches: []SearchMatch{}}, nil
	}
	limit := options.Limit
	if limit <= 0 {
		limit = DefaultSearchLimit
	}
	if limit > MaxSearchLimit {
		limit = MaxSearchLimit
	}

	matcher, err := newSearchMatcher(query, options)
	if err != nil {
		return SearchResult{}, err
	}
	entries, err := List(root)
	if err != nil {
		return SearchResult{}, err
	}
	result := SearchResult{Matches: make([]SearchMatch, 0, min(limit, 64))}
	for _, entry := range entries {
		if entry.Kind != "file" || entry.Size > MaxEditableBytes {
			continue
		}
		file, readErr := Read(root, entry.Path)
		if readErr != nil {
			continue
		}
		remaining := limit - len(result.Matches)
		matches := searchFileMatches(file, matcher, strings.Contains(query, "\n") && !options.Fuzzy, !options.Fuzzy || options.Regex, remaining+1)
		if len(matches) > remaining {
			result.Matches = append(result.Matches, matches[:remaining]...)
			result.Truncated = true
			return result, nil
		}
		result.Matches = append(result.Matches, matches...)
	}
	return result, nil
}

type lineMatcher func(string, int) [][]int

func newSearchMatcher(query string, options SearchOptions) (lineMatcher, error) {
	if options.Fuzzy && !options.Regex {
		return func(line string, _ int) [][]int {
			if column, ok := fuzzyLineMatch(line, query, options.CaseSensitive); ok {
				return [][]int{{column, column}}
			}
			return nil
		}, nil
	}

	pattern := query
	if !options.Regex {
		pattern = regexp.QuoteMeta(query)
	} else if options.WholeWord {
		pattern = `\b(?:` + pattern + `)\b`
	}
	if !options.CaseSensitive {
		pattern = "(?i)" + pattern
	}
	expression, err := regexp.Compile(pattern)
	if err != nil {
		return nil, err
	}
	return func(line string, limit int) [][]int {
		if !options.WholeWord || options.Regex {
			return expression.FindAllStringIndex(line, limit)
		}
		matches := make([][]int, 0)
		for _, span := range expression.FindAllStringIndex(line, -1) {
			if hasWordBoundaries(line, span[0], span[1]) {
				matches = append(matches, span)
				if len(matches) == limit {
					break
				}
			}
		}
		return matches
	}, nil
}

func hasWordBoundaries(value string, start, end int) bool {
	leftOK := start == 0 || !isWordRune(lastRune(value[:start]))
	rightOK := end >= len(value) || !isWordRune(firstRune(value[end:]))
	return leftOK && rightOK
}

func firstRune(value string) rune {
	r, _ := utf8.DecodeRuneInString(value)
	return r
}

func lastRune(value string) rune {
	r, _ := utf8.DecodeLastRuneInString(value)
	return r
}

func isWordRune(value rune) bool {
	return value == '_' || unicode.IsLetter(value) || unicode.IsDigit(value)
}

func utf16SearchColumn(line string, byteColumn int) int {
	byteColumn = min(max(byteColumn, 0), len(line))
	units := 0
	for _, r := range line[:byteColumn] {
		units++
		if r > 0xffff {
			units++
		}
	}
	return units + 1
}

func compactSearchPreview(line string, byteColumn int) string {
	const maxRunes = 180
	trimmed := strings.TrimSpace(line)
	if utf8.RuneCountInString(trimmed) <= maxRunes {
		return trimmed
	}
	byteColumn = min(max(byteColumn, 0), len(line))
	matchRune := utf8.RuneCountInString(line[:byteColumn])
	runes := []rune(line)
	start := max(0, matchRune-60)
	end := min(len(runes), start+maxRunes)
	preview := strings.TrimSpace(string(runes[start:end]))
	prefix := ""
	suffix := ""
	if start > 0 {
		prefix = "…"
	}
	if end < len(runes) {
		suffix = "…"
	}
	return prefix + preview + suffix
}
