package activation

import (
	"strings"
	"testing"
)

func TestGatewayChangesActivateGatewaySurface(t *testing.T) {
	impacts := FromPatches([]string{`diff --git a/services/gateway/nginx.conf b/services/gateway/nginx.conf
--- a/services/gateway/nginx.conf
+++ b/services/gateway/nginx.conf
@@ -1 +1 @@
-old
+new
`})
	if strings.Join(impacts, ",") != "gateway" {
		t.Fatalf("gateway patch impacts = %#v", impacts)
	}
}

func TestWebappChangesActivateOnlyWebappSurface(t *testing.T) {
	impacts := FromPatches([]string{`diff --git a/services/webapp/src/App.tsx b/services/webapp/src/App.tsx
--- a/services/webapp/src/App.tsx
+++ b/services/webapp/src/App.tsx
@@ -1 +1 @@
-old
+new
`})
	if strings.Join(impacts, ",") != "webapp" {
		t.Fatalf("webapp patch impacts = %#v", impacts)
	}
}
