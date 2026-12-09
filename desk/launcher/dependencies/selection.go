// Package dependencies selects the native distribution's required downloads.
package dependencies

import "sort"

func RequiredNames(names []string, engine string) []string {
	selected := make([]string, 0, len(names))
	for _, name := range names {
		if name != "postgres" || engine == "postgres" {
			selected = append(selected, name)
		}
	}
	sort.Strings(selected)
	return selected
}
