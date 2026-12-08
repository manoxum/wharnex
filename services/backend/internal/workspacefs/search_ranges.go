package workspacefs

import (
	"sort"
	"strings"
)

func searchFileMatches(file File, matcher lineMatcher, multiline, exact bool, limit int) []SearchMatch {
	content := strings.TrimPrefix(file.Content, "\uFEFF")
	content = strings.ReplaceAll(strings.ReplaceAll(content, "\r\n", "\n"), "\r", "\n")
	lines := strings.Split(content, "\n")
	var matches []SearchMatch
	add := func(line, start, endLine, end int) {
		match := SearchMatch{
			Path: file.Path, Line: line + 1, Column: utf16SearchColumn(lines[line], start),
			Preview: compactSearchPreview(lines[line], start),
		}
		if exact {
			match.EndLine = endLine + 1
			match.EndColumn = utf16SearchColumn(lines[endLine], end)
			match.SHA256 = file.SHA256
		}
		matches = append(matches, match)
	}
	if multiline {
		starts := make([]int, len(lines))
		for index, line := range lines {
			if index+1 < len(lines) {
				starts[index+1] = starts[index] + len(line) + 1
			}
		}
		for _, span := range matcher(content, limit) {
			line := sort.Search(len(starts), func(index int) bool { return starts[index] > span[0] }) - 1
			endLine := sort.Search(len(starts), func(index int) bool { return starts[index] > span[1] }) - 1
			add(line, span[0]-starts[line], endLine, span[1]-starts[endLine])
		}
		return matches
	}

	for index, line := range lines {
		for _, span := range matcher(line, limit-len(matches)) {
			add(index, span[0], index, span[1])
		}
		if len(matches) == limit {
			break
		}
	}
	return matches
}
