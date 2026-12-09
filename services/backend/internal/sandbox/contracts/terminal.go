package contracts

type TerminalOptions struct {
	ID        string
	Reconnect bool
	Cwd       string
	Network   bool
	Cols      uint16
	Rows      uint16
}

type InteractiveTerminal interface {
	Write(data []byte) error
	Resize(cols, rows uint16) error
	Close() error
}

// DetachableTerminal can drop a transport connection without terminating the
// underlying human shell. Durable bridge-backed terminals implement it.
type DetachableTerminal interface {
	Detach() error
}
