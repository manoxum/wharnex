package hostverification

import (
	"regexp"
	"strings"
)

var prismaEngineRequestFailure = regexp.MustCompile(`(?m)^Error: request to https://binaries\.prisma\.sh/all_commits/[0-9a-f]{40}/[a-z0-9._-]+/(?:schema-engine|query-engine|libquery_engine\.so\.node)\.gz(?:\.sha256)? failed, reason:[^\r\n]*\r?$`)

// PrismaEngineFetchFailed identifies a failure in Prisma's downloader. Some
// versions omit the underlying network error after "reason:".
func PrismaEngineFetchFailed(stdout, stderr string) bool {
	prismaStarted := strings.Contains(stderr, "Loaded Prisma config from ") ||
		strings.Contains(stdout, "node_modules/prisma/build/index.js generate ")
	return prismaStarted && prismaEngineRequestFailure.MatchString(stderr)
}
