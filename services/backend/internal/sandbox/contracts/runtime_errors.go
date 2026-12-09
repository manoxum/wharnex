package contracts

import "errors"

var ErrSandboxToolUnavailable = errors.New("sandbox tool unavailable")
var ErrCommandPreparationTimeout = errors.New("sandbox command preparation timed out")
