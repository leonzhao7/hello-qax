package backend

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestSyncAndSearch(t *testing.T) {
	var gotCookie, gotAuth string
	serviceHandler := roundTripFunc(func(r *http.Request) (*http.Response, error) {
		gotCookie, gotAuth = r.Header.Get("Cookie"), r.Header.Get("Authorization")
		var payload string
		switch r.URL.Path {
		case "/vulnerabilities":
			payload = `{"data":[{"id":"CVE-2026-1","title":"Example","severity":"high","cvss":8.1}]}`
		case "/components":
			payload = `{"items":[{"id":"pkg-1","name":"demo","ecosystem":"java","version":"1.0.0","vulnerabilities":[{"id":"CVE-2026-1","title":"Example","severity":"high"}]},{"id":"npm-1","name":"demo-js","type":"npm","version":"2.0.0"}]}`
		case "/projects":
			payload = `[{"id":"project-1","name":"orders","components":[{"id":"pkg-1","name":"demo","version":"1.0.0","ecosystem":"java"}]}]`
		default:
			return &http.Response{StatusCode: 404, Status: "404 Not Found", Body: io.NopCloser(bytes.NewBufferString("not found")), Header: make(http.Header)}, nil
		}
		return &http.Response{StatusCode: 200, Status: "200 OK", Body: io.NopCloser(bytes.NewBufferString(payload)), Header: make(http.Header)}, nil
	})
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	err = store.SaveProvider(ProviderConfig{Name: "test", BaseURL: "http://provider", Cookie: "sid=abc", Auth: "Bearer token", VulnPath: "/vulnerabilities", ComponentPath: "/components", ProjectPath: "/projects"})
	if err != nil {
		t.Fatal(err)
	}
	sync := NewSyncService(store)
	sync.NewClient = func(cfg ProviderConfig) *HTTPClient {
		c := NewHTTPClient(cfg)
		c.Client.Transport = serviceHandler
		return c
	}
	result, err := sync.SyncAll(context.Background(), "test")
	if err != nil {
		t.Fatal(err)
	}
	if result.Vulnerabilities != 1 || result.Components != 2 || result.Projects != 1 {
		t.Fatalf("unexpected result: %+v", result)
	}
	if gotCookie != "sid=abc" || gotAuth != "Bearer token" {
		t.Fatalf("auth headers not forwarded: cookie=%q auth=%q", gotCookie, gotAuth)
	}
	components, err := store.SearchComponents(url.Values{"ecosystem": []string{"java"}})
	if err != nil {
		t.Fatal(err)
	}
	if components.Total != 1 || len(components.Items.([]Component)) != 1 {
		t.Fatalf("unexpected components: %+v", components)
	}
	if len(components.Items.([]Component)[0].Vulnerabilities) != 1 {
		t.Fatal("component vulnerability relation missing")
	}
	projects, err := store.SearchProjects(url.Values{"component": []string{"demo"}})
	if err != nil {
		t.Fatal(err)
	}
	if projects.Total != 1 || len(projects.Items.([]Project)[0].Components) != 1 {
		t.Fatal("project component relation missing")
	}
}

func TestSyncSubjects(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	if err := store.SaveProvider(ProviderConfig{Name: "subject-provider", BaseURL: "http://provider"}); err != nil {
		t.Fatal(err)
	}

	sync := NewSyncService(store)
	sync.NewClient = func(cfg ProviderConfig) *HTTPClient {
		client := NewHTTPClient(cfg)
		client.Client.Transport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
			if r.Method != http.MethodPost || r.URL.Path != "/api/subject/list" || r.URL.RawQuery != "page=0&size=10&sort=createTime,id,desc" {
				t.Fatalf("unexpected subject request: %s %s?%s", r.Method, r.URL.Path, r.URL.RawQuery)
			}
			var body map[string]string
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
				t.Fatalf("decode subject request: %v", err)
			}
			if body["searchMode"] != "QUICK" {
				t.Fatalf("unexpected subject request body: %#v", body)
			}
			payload := `{"code":1,"message":"SUCCESS","data":{"pageIndex":0,"pageSize":10,"total":1,"content":[{"id":458,"uuid":"12345678-abde-faeg-qetg-qetgqetgqetg","creator":"admin","name":"test-subject","createTime":"2025-1029 16:01:22"}]}}`
			return &http.Response{StatusCode: http.StatusOK, Status: "200 OK", Body: io.NopCloser(bytes.NewBufferString(payload)), Header: make(http.Header)}, nil
		})
		return client
	}

	count, err := sync.SyncSubjects(context.Background(), "subject-provider")
	if err != nil || count != 1 {
		t.Fatalf("subject sync failed: count=%d err=%v", count, err)
	}
	page, err := store.SearchProjects(url.Values{"limit": []string{"10"}})
	if err != nil {
		t.Fatal(err)
	}
	projects := page.Items.([]Project)
	if page.Total != 1 || len(projects) != 1 {
		t.Fatalf("unexpected subject projects: %+v", page)
	}
	if projects[0].ExternalID != "12345678-abde-faeg-qetg-qetgqetgqetg" || projects[0].Creator != "admin" || projects[0].Name != "test-subject" {
		t.Fatalf("subject fields not persisted: %+v", projects[0])
	}
	if projects[0].CreatedAt.In(time.FixedZone("Asia/Shanghai", 8*60*60)).Format("2006-01-02 15:04:05") != "2025-10-29 16:01:22" {
		t.Fatalf("subject create time not persisted: %s", projects[0].CreatedAt)
	}
}

func TestHTTPClientJSON(t *testing.T) {
	client := NewHTTPClient(ProviderConfig{BaseURL: "http://provider", Cookie: "sid=1", Auth: "token"})
	client.Client.Transport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
		if r.Method != http.MethodPost || r.Header.Get("Content-Type") != "application/json" || r.Header.Get("Cookie") != "sid=1" || r.Header.Get("Authorization") != "Bearer token" {
			t.Errorf("unexpected request headers: %+v", r.Header)
		}
		var body map[string]string
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
			t.Errorf("request body: %v", err)
		}
		if body["hello"] != "world" {
			t.Errorf("unexpected body: %#v", body)
		}
		return &http.Response{StatusCode: 200, Status: "200 OK", Body: io.NopCloser(bytes.NewBufferString(`{"ok":"yes"}`)), Header: make(http.Header)}, nil
	})
	var out map[string]string
	if err := client.PostJSON(context.Background(), "/", map[string]string{"hello": "world"}, &out); err != nil {
		t.Fatal(err)
	}
	if out["ok"] != "yes" {
		t.Fatalf("unexpected response: %#v", out)
	}
}

func TestProviderConfigRoundTrip(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	want := ProviderConfig{Name: "roundtrip", BaseURL: "http://example", Cookie: "a=b", Auth: "token", Headers: map[string]string{"X-Test": "yes"}, RequestMethod: "post", RequestBody: map[string]any{"page": 1}, TimeoutSeconds: 9}
	if err := store.SaveProvider(want); err != nil {
		t.Fatal(err)
	}
	got, err := store.GetProvider(want.Name)
	if err != nil {
		t.Fatal(err)
	}
	if got.RequestMethod != "POST" || got.TimeoutSeconds != 9 || got.RequestBody["page"] != float64(1) || got.Headers["X-Test"] != "yes" {
		t.Fatalf("roundtrip mismatch: %+v", got)
	}
	if err := store.SaveProvider(ProviderConfig{Name: "another", BaseURL: "http://example-2"}); err != nil {
		t.Fatal(err)
	}
	providers, err := store.ListProviders()
	if err != nil {
		t.Fatal(err)
	}
	if len(providers) != 1 || providers[0].Name != "default" || providers[0].BaseURL != "http://example-2" {
		t.Fatalf("provider list mismatch: %+v", providers)
	}
}

func TestServerRoutes(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	h := NewServer(store).Handler()
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("health status: %d", rec.Code)
	}
	req = httptest.NewRequest(http.MethodPut, "/api/providers/demo", bytes.NewBufferString(`{"base_url":"http://example","cookie":"sid=x"}`))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("provider status: %d body=%s", rec.Code, rec.Body.String())
	}
	req = httptest.NewRequest(http.MethodGet, "/api/providers/demo", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"base_url":"http://example"`) {
		t.Fatalf("provider response: %d %s", rec.Code, rec.Body.String())
	}
	req = httptest.NewRequest(http.MethodPut, "/api/config", bytes.NewBufferString(`{"base_url":"https://scanner.example","headers":{"X-Org":"security"}}`))
	req.Header.Set("Content-Type", "application/json")
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"base_url":"https://scanner.example"`) {
		t.Fatalf("config status: %d body=%s", rec.Code, rec.Body.String())
	}
	req = httptest.NewRequest(http.MethodGet, "/api/config", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"X-Org":"security"`) {
		t.Fatalf("config response: %d %s", rec.Code, rec.Body.String())
	}
	if providers, err := store.ListProviders(); err != nil || len(providers) != 1 {
		t.Fatalf("single provider invariant failed: %+v %v", providers, err)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/components?view=summary", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"items":[]`) {
		t.Fatalf("summary response: %d %s", rec.Code, rec.Body.String())
	}
}
