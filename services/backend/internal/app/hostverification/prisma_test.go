package hostverification

import (
	"strings"
	"testing"
)

func TestPrismaEngineFetchFailed(t *testing.T) {
	const startup = "Loaded Prisma config from prisma.config.ts.\n\n"
	const failure = "Error: request to https://binaries.prisma.sh/all_commits/3c6e192761c0362d496ed980de936e2f3cebcd3a/linux-musl-openssl-3.0.x/schema-engine.gz.sha256 failed, reason: \n"
	for _, tc := range []struct {
		name, stderr string
		want         bool
	}{
		{"empty error reason", startup + failure, true},
		{"DNS error", startup + strings.Replace(failure, "reason: ", "reason: getaddrinfo ENOTFOUND binaries.prisma.sh", 1), true},
		{"unknown source", startup + strings.Replace(failure, "binaries.prisma.sh/", "binaries.prisma.sh.example.com/", 1), false},
		{"unrelated artefact", startup + strings.Replace(failure, "schema-engine.gz.sha256", "source.zip", 1), false},
		{"Prisma startup absent", failure, false},
		{"project network failure", startup + "Error: request to https://example.com/api failed, reason: ECONNRESET", false},
		{"Prisma validation failure", startup + "Error: Prisma schema validation - Error code: P1012", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := PrismaEngineFetchFailed("", tc.stderr); got != tc.want {
				t.Fatalf("PrismaEngineFetchFailed() = %t, want %t", got, tc.want)
			}
		})
	}
}
