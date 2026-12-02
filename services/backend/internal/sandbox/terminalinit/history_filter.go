package terminalinit

// Only runtime-owned markers are filtered. Ordinary manually typed CLI commands remain eligible.
const internalHistoryFilter = `
__wharnex_history_internal() {
	local candidate=$1
	case "$candidate" in ': '*':'*';'*) candidate=${candidate#*;};; esac
	case "$candidate" in
		" : WHARNEX_INTERNAL;"*|": WHARNEX_INTERNAL;"*) return 0;;
		'mkdir -p "$HOME/.wharnex/'*) case "$candidate" in *'WHARNEX:idle'*) return 0;; esac;;
	esac
	return 1
}
__wharnex_history_filtered() {
	local line
	[[ -r $1 ]] || return 0
	while IFS= read -r line || [[ -n $line ]]; do
		__wharnex_history_internal "$line" || printf '%s\n' "$line"
	done < "$1"
}
`
