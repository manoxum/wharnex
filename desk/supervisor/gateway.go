package main

import (
	"encoding/json"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

var hashedAsset = regexp.MustCompile(`^/assets/[^/]+-[A-Za-z0-9_-]{8}\.[^/]+$`)

func newProxy(r Route, gw Gateway) (http.Handler, error) {
	target, err := url.Parse(r.Target)
	if err != nil {
		return nil, err
	}
	p := &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			in := pr.In
			pr.SetURL(target)
			pr.Out.Host = in.Host // preserva o Host do browser (a origem dos WebSockets é validada contra ele)
			pr.Out.Header["X-Forwarded-For"] = in.Header["X-Forwarded-For"]
			pr.SetXForwarded()
			pr.Out.Header.Set("X-Forwarded-Host", in.Host)
			if gw.ForwardProto == "passthrough" {
				if v := in.Header.Get("X-Forwarded-Proto"); v != "" {
					pr.Out.Header.Set("X-Forwarded-Proto", v)
				} else {
					pr.Out.Header.Del("X-Forwarded-Proto")
				}
			} else if gw.ForwardProto != "" {
				pr.Out.Header.Set("X-Forwarded-Proto", gw.ForwardProto)
			}
			if host, _, err := net.SplitHostPort(in.RemoteAddr); err == nil {
				pr.Out.Header.Set("X-Real-IP", host)
			}
			// Cabeçalhos de confiança nunca vêm do cliente: só o gateway os define.
			for k, v := range r.Headers {
				if v == "" {
					pr.Out.Header.Del(k)
				} else {
					pr.Out.Header.Set(k, v)
				}
			}
		},
		FlushInterval: -1, // streams (SSE/WebSocket/saída de terminal) sem buffering
		Transport: &http.Transport{
			Proxy:                 nil,
			DialContext:           (&net.Dialer{Timeout: 5 * time.Second, KeepAlive: 30 * time.Second}).DialContext,
			MaxIdleConnsPerHost:   32,
			IdleConnTimeout:       90 * time.Second,
			ResponseHeaderTimeout: 0, // execuções síncronas longas (nginx: proxy_read_timeout 24h)
		},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, err error) {
			log.Printf("[gateway] %s: %v", target.Host, err)
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadGateway)
			json.NewEncoder(w).Encode(map[string]string{"error": "upstream_unavailable"})
		},
	}
	return p, nil
}

// staticHandler serve a SPA em dir: ficheiros reais com cache adequada, index.html como fallback.
func staticHandler(dir string) http.Handler {
	files := http.FileServer(http.Dir(dir))
	index := filepath.Join(dir, "index.html")
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := filepath.Join(dir, filepath.FromSlash(filepath.ToSlash(filepath.Clean("/"+r.URL.Path))))
		st, err := os.Stat(p)
		isFile := err == nil && !st.IsDir()
		if strings.HasPrefix(r.URL.Path, "/assets/") && !isFile {
			http.NotFound(w, r)
			return
		}
		if !isFile || r.URL.Path == "/" || r.URL.Path == "/index.html" {
			w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
			http.ServeFile(w, r, index)
			return
		}
		if hashedAsset.MatchString(r.URL.Path) {
			w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
		}
		files.ServeHTTP(w, r)
	})
}

func buildGateway(gw Gateway, expand func(string) string) (*http.Server, error) {
	mux := http.NewServeMux()
	mux.HandleFunc("/gateway-health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})
	for _, r := range gw.Routes {
		r.Target = expand(r.Target)
		h, err := newProxy(r, gw)
		if err != nil {
			return nil, err
		}
		mux.Handle(r.Prefix, h)
	}
	if gw.Static != "" {
		mux.Handle("/", staticHandler(expand(gw.Static)))
	}
	return &http.Server{
		Addr:              expand(gw.Listen),
		Handler:           mux,
		ReadHeaderTimeout: 10 * time.Second,
		// Sem Read/WriteTimeout: uploads de bundles até 350 MiB e streams longos.
	}, nil
}
