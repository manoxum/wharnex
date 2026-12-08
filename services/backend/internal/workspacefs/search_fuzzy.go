package workspacefs

import (
	"strings"
	"unicode/utf8"
)

type fuzzyCandidate struct {
	start int
	score int
}

func fuzzyLineMatch(line, query string, caseSensitive bool) (int, bool) {
	if !caseSensitive {
		line = strings.ToLower(line)
		query = strings.ToLower(query)
	}
	queryTokens := searchTokens(query)
	if len(queryTokens) == 0 {
		return 0, false
	}
	lineTokens := searchTokenRanges(line)
	if len(lineTokens) == 0 {
		return 0, false
	}
	best := fuzzyCandidate{start: -1, score: 1 << 30}
	for _, queryToken := range queryTokens {
		matched := false
		for _, candidate := range lineTokens {
			distance := boundedEditDistance(queryToken, candidate.value, fuzzyThreshold(queryToken))
			if distance < 0 {
				continue
			}
			matched = true
			if distance < best.score {
				best = fuzzyCandidate{start: candidate.start, score: distance}
			}
		}
		if !matched {
			return 0, false
		}
	}
	return best.start, best.start >= 0
}

type tokenRange struct {
	value string
	start int
}

func searchTokens(value string) []string {
	ranges := searchTokenRanges(value)
	tokens := make([]string, 0, len(ranges))
	for _, item := range ranges {
		tokens = append(tokens, item.value)
	}
	return tokens
}

func searchTokenRanges(value string) []tokenRange {
	result := make([]tokenRange, 0, 8)
	start := -1
	for index, r := range value {
		if isWordRune(r) {
			if start < 0 {
				start = index
			}
			continue
		}
		if start >= 0 {
			result = append(result, tokenRange{value: value[start:index], start: start})
			start = -1
		}
	}
	if start >= 0 {
		result = append(result, tokenRange{value: value[start:], start: start})
	}
	return result
}

func fuzzyThreshold(query string) int {
	length := utf8.RuneCountInString(query)
	switch {
	case length <= 3:
		return 0
	case length <= 7:
		return 1
	default:
		return 2
	}
}

func boundedEditDistance(a, b string, limit int) int {
	if limit < 0 {
		return -1
	}
	aRunes := []rune(a)
	bRunes := []rune(b)
	if abs(len(aRunes)-len(bRunes)) > limit {
		return -1
	}
	previous := make([]int, len(bRunes)+1)
	current := make([]int, len(bRunes)+1)
	for j := range previous {
		previous[j] = j
	}
	for i, ar := range aRunes {
		current[0] = i + 1
		rowMin := current[0]
		for j, br := range bRunes {
			cost := 0
			if ar != br {
				cost = 1
			}
			current[j+1] = min(previous[j+1]+1, current[j]+1, previous[j]+cost)
			rowMin = min(rowMin, current[j+1])
		}
		if rowMin > limit {
			return -1
		}
		previous, current = current, previous
	}
	if previous[len(bRunes)] > limit {
		return -1
	}
	return previous[len(bRunes)]
}

func abs(value int) int {
	if value < 0 {
		return -value
	}
	return value
}
