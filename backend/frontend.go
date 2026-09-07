package backend

import (
	"embed"
	"io/fs"
	"net/http"
	"path"
	"strings"
)

// frontendAssets is populated by build-release.sh before the server is built.
//
//go:embed all:web/dist
var frontendAssets embed.FS

func frontendHandler() http.Handler {
	dist, err := fs.Sub(frontendAssets, "web/dist")
	if err != nil {
		panic(err)
	}
	return frontendHandlerFromFS(dist)
}

func frontendHandlerFromFS(dist fs.FS) http.Handler {
	index, indexErr := fs.ReadFile(dist, "index.html")
	files := http.FileServer(http.FS(dist))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api" || strings.HasPrefix(r.URL.Path, "/api/") {
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		if indexErr != nil {
			http.Error(w, "frontend is not bundled; run build-release.sh", http.StatusServiceUnavailable)
			return
		}

		name := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")
		if name != "" && name != "index.html" {
			if info, err := fs.Stat(dist, name); err == nil && !info.IsDir() {
				files.ServeHTTP(w, r)
				return
			}
		}

		// Let the React router handle routes which do not map to a static file.
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
		w.WriteHeader(http.StatusOK)
		if r.Method != http.MethodHead {
			_, _ = w.Write(index)
		}
	})
}
