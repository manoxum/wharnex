package migration

import (
	"bytes"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"
)

func normalize(value any, kind string) (any, error) {
	if value == nil {
		return nil, nil
	}
	if at, ok := value.(time.Time); ok {
		return at.UTC().Format("2006-01-02T15:04:05.000000000Z"), nil
	}
	if strings.Contains(kind, "bool") {
		switch v := value.(type) {
		case bool:
			return v, nil
		case int64:
			if v == 0 || v == 1 {
				return v == 1, nil
			}
			return nil, fmt.Errorf("invalid boolean value")
		}
	}
	if strings.Contains(kind, "json") {
		raw, ok := value.([]byte)
		if !ok {
			raw = []byte(fmt.Sprint(value))
		}
		var decoded any
		decoder := json.NewDecoder(bytes.NewReader(raw))
		decoder.UseNumber()
		if err := decoder.Decode(&decoded); err != nil {
			return nil, err
		}
		return decoded, nil
	}
	if b, ok := value.([]byte); ok {
		return string(b), nil
	}
	return value, nil
}
func scan(rows *sql.Rows, count int) ([]any, error) {
	values := make([]any, count)
	dest := make([]any, count)
	for i := range values {
		dest[i] = &values[i]
	}
	if err := rows.Scan(dest...); err != nil {
		return nil, err
	}
	return values, nil
}
func rowHash(values []any, item table) ([32]byte, error) {
	canonical := make(map[string]any, len(values))
	for i, value := range values {
		v, err := normalize(value, item.types[i])
		if err != nil {
			return [32]byte{}, err
		}
		canonical[item.columns[i]] = v
	}
	b, err := json.Marshal(canonical)
	if err != nil {
		return [32]byte{}, err
	}
	return sha256.Sum256(b), nil
}
func digest(hashes [][32]byte) string {
	sort.Slice(hashes, func(i, j int) bool { return bytes.Compare(hashes[i][:], hashes[j][:]) < 0 })
	h := sha256.New()
	for _, sum := range hashes {
		h.Write(sum[:])
	}
	return hex.EncodeToString(h.Sum(nil))
}
