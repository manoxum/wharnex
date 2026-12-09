package sqlitecompat

import (
	"crypto/rand"
	"database/sql/driver"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"modernc.org/sqlite"
	"regexp"
	"strings"
	"time"
)

func registerFunctions(d *sqlite.Driver) {
	d.MustRegisterScalarFunction("now", 0, func(*sqlite.FunctionContext, []driver.Value) (driver.Value, error) {
		return time.Now().UTC().Truncate(time.Microsecond).Format(TimestampFormat), nil
	})
	d.MustRegisterScalarFunction("wharnex_deadline", 1, func(_ *sqlite.FunctionContext, args []driver.Value) (driver.Value, error) {
		seconds, ok := args[0].(int64)
		if !ok {
			return nil, fmt.Errorf("invalid lease duration")
		}
		return time.Now().UTC().Add(time.Duration(seconds) * time.Second).Truncate(time.Microsecond).Format(TimestampFormat), nil
	})
	d.MustRegisterScalarFunction("wharnex_age", 1, func(_ *sqlite.FunctionContext, args []driver.Value) (driver.Value, error) {
		at, err := time.Parse(TimestampFormat, fmt.Sprint(args[0]))
		if err != nil {
			return nil, err
		}
		return time.Since(at).Seconds(), nil
	})
	d.MustRegisterDeterministicScalarFunction("hashtext", 1, func(_ *sqlite.FunctionContext, args []driver.Value) (driver.Value, error) {
		h := fnv.New32a()
		h.Write([]byte(fmt.Sprint(args[0])))
		return int64(h.Sum32()), nil
	})
	d.MustRegisterScalarFunction("gen_random_uuid", 0, func(*sqlite.FunctionContext, []driver.Value) (driver.Value, error) {
		var b [16]byte
		if _, err := rand.Read(b[:]); err != nil {
			return nil, err
		}
		b[6] = b[6]&15 | 64
		b[8] = b[8]&63 | 128
		return fmt.Sprintf("%x-%x-%x-%x-%x", b[:4], b[4:6], b[6:8], b[8:10], b[10:]), nil
	})
	d.MustRegisterDeterministicScalarFunction("wharnex_json_merge", 2, func(_ *sqlite.FunctionContext, args []driver.Value) (driver.Value, error) {
		left, right := map[string]json.RawMessage{}, map[string]json.RawMessage{}
		text := func(v driver.Value) []byte {
			if b, ok := v.([]byte); ok {
				return b
			}
			return []byte(fmt.Sprint(v))
		}
		if err := json.Unmarshal(text(args[0]), &left); err != nil {
			return nil, err
		}
		if err := json.Unmarshal(text(args[1]), &right); err != nil {
			return nil, err
		}
		for key, value := range right {
			left[key] = value
		}
		b, err := json.Marshal(left)
		return string(b), err
	})
	d.MustRegisterDeterministicScalarFunction("wharnex_ilike", 2, func(_ *sqlite.FunctionContext, args []driver.Value) (driver.Value, error) {
		if args[0] == nil || args[1] == nil {
			return nil, nil
		}
		var pattern strings.Builder
		pattern.WriteString("(?is)^")
		escaped := false
		for _, r := range fmt.Sprint(args[1]) {
			if escaped {
				pattern.WriteString(regexp.QuoteMeta(string(r)))
				escaped = false
				continue
			}
			switch r {
			case '\\':
				escaped = true
			case '%':
				pattern.WriteString(".*")
			case '_':
				pattern.WriteByte('.')
			default:
				pattern.WriteString(regexp.QuoteMeta(string(r)))
			}
		}
		if escaped {
			return nil, fmt.Errorf("invalid LIKE escape")
		}
		pattern.WriteByte('$')
		matched, err := regexp.MatchString(pattern.String(), fmt.Sprint(args[0]))
		return matched, err
	})
}
