package backend

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestFrontendHandler(t *testing.T) {
	dist := fstest.MapFS{
		"index.html":    &fstest.MapFile{Data: []byte("<html><body>app shell</body></html>")},
		"assets/app.js": &fstest.MapFile{Data: []byte("console.log('app')")},
	}
	handler := frontendHandlerFromFS(dist)

	tests := []struct {
		name        string
		method      string
		path        string
		wantStatus  int
		wantContent string
	}{
		{name: "index", method: http.MethodGet, path: "/", wantStatus: http.StatusOK, wantContent: "app shell"},
		{name: "static asset", method: http.MethodGet, path: "/assets/app.js", wantStatus: http.StatusOK, wantContent: "console.log"},
		{name: "SPA route", method: http.MethodGet, path: "/applications/1", wantStatus: http.StatusOK, wantContent: "app shell"},
		{name: "unknown API", method: http.MethodGet, path: "/api/missing", wantStatus: http.StatusNotFound, wantContent: "404 page not found"},
	}

	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			recorder := httptest.NewRecorder()
			handler.ServeHTTP(recorder, httptest.NewRequest(test.method, test.path, nil))
			if recorder.Code != test.wantStatus || !strings.Contains(recorder.Body.String(), test.wantContent) {
				t.Fatalf("response = %d %q", recorder.Code, recorder.Body.String())
			}
		})
	}
}

func TestFrontendHandlerWithoutBundle(t *testing.T) {
	handler := frontendHandlerFromFS(fstest.MapFS{".gitkeep": &fstest.MapFile{}})
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, httptest.NewRequest(http.MethodGet, "/", nil))
	if recorder.Code != http.StatusServiceUnavailable {
		t.Fatalf("response status = %d", recorder.Code)
	}
}
