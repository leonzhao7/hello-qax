package backend

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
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
	linked, err := store.SearchComponents(url.Values{"project_linked": []string{"true"}})
	if err != nil {
		t.Fatal(err)
	}
	linkedItems := linked.Items.([]Component)
	if linked.Total != 1 || len(linkedItems) != 1 || linkedItems[0].ExternalID != "pkg-1" || linkedItems[0].ProjectCount != 1 {
		t.Fatalf("project-linked component filter failed: %+v", linked)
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

	requestCount := 0
	sync := NewSyncService(store)
	sync.NewClient = func(cfg ProviderConfig) *HTTPClient {
		client := NewHTTPClient(cfg)
		client.Client.Transport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
			requestCount++
			var payload []byte
			switch r.URL.Path {
			case "/api/subject/list":
				if r.Method != http.MethodPost {
					t.Fatalf("unexpected method for subject/list: %s", r.Method)
				}
				if r.URL.RawQuery != "page=0&size=10&sort=createTime,id,desc" {
					t.Fatalf("unexpected subject query: %s", r.URL.RawQuery)
				}
				var body map[string]string
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body["searchMode"] != "QUICK" {
					t.Fatalf("unexpected subject request body: %#v err=%v", body, err)
				}
				payload = []byte(`{"code":1,"message":"SUCCESS","data":{"pageIndex":0,"pageSize":10,"total":1,"content":[{"id":458,"uuid":"12345678-abde-faeg-qetg-qetgqetgqetg","creator":"admin","name":"test-subject","createTime":"2025-1029 16:01:22"}]}}`)
			case "/api/project-task-view/list":
				if r.Method != http.MethodPost {
					t.Fatalf("unexpected method for task-view/list: %s", r.Method)
				}
				if r.URL.RawQuery != "page=0&size=10&sort=taskEndTime,desc&sort=createTime,desc" {
					t.Fatalf("unexpected task query: %s", r.URL.RawQuery)
				}
				var body struct {
					SearchMode string   `json:"searchMode"`
					SubjectIDs []string `json:"subjectIds"`
				}
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.SearchMode != "QUICK" || len(body.SubjectIDs) != 1 || body.SubjectIDs[0] != "12345678-abde-faeg-qetg-qetgqetgqetg" {
					t.Fatalf("unexpected task request body: %#v err=%v", body, err)
				}
				payload = []byte(`{"code":1,"message":"SUCCESS","data":{"pageIndex":0,"pageSize":10,"total":2,"content":[{"projectId":830,"taskBeginTime":"2026-09-02 17:41:31","taskEndTime":"2026-09-02 17:42:39","taskStatus":2,"taskId":4881,"codeName":"uat-test-subject","codeId":829},{"projectId":700,"taskBeginTime":"2026-08-01 12:00:00","taskEndTime":"2026-08-01 12:02:00","taskStatus":2,"taskId":4000,"codeName":"old-subject","codeId":699}]}}`)
			case "/api/component/list/830":
				if r.Method != http.MethodPost {
					t.Fatalf("unexpected method for component/list: %s", r.Method)
				}
				page := r.URL.Query().Get("page")
				expectedQuery := "page=" + page + "&size=15&sort=level,asc"
				if (page != "0" && page != "1") || r.URL.RawQuery != expectedQuery {
					t.Fatalf("unexpected component query: %s", r.URL.RawQuery)
				}
				var body struct {
					ProjectID int64  `json:"projectId"`
					Sort      string `json:"sort"`
				}
				if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.ProjectID != 830 || body.Sort != "level,asc" {
					t.Fatalf("unexpected component request body: %#v err=%v", body, err)
				}
				start, end := 0, 15
				pageIndex := 0
				if page == "1" {
					start, end = 15, 16
					pageIndex = 1
				}
				items := make([]map[string]any, 0, end-start)
				for i := start; i < end; i++ {
					items = append(items, map[string]any{"componentName": fmt.Sprintf("component-%02d", i), "componentId": fmt.Sprintf("component-id-%02d", i), "versionNo": "3.2.4"})
				}
				payload, _ = json.Marshal(map[string]any{"code": 1, "message": "SUCCESS", "data": map[string]any{"pageIndex": pageIndex, "pageSize": 15, "total": 16, "content": items}})
			case "/api/resultTree/file/830":
				if r.Method != http.MethodGet {
					t.Fatalf("unexpected method for resultTree/file: %s", r.Method)
				}
				payload = []byte(`{"code":1,"message":"SUCCESS","data":{"id":"root","path":"Source","name":"Source","parentId":"0","isLeaf":false,"type":"dir","childFileTree":[{"id":"pom-file-1","path":"Source/pom.xml","name":"pom.xml","parentId":"root","isLeaf":true,"type":"file"}]}}`)
			case "/api/resultTree/list/file/830":
				if r.Method != http.MethodGet {
					t.Fatalf("unexpected method for resultTree/list/file: %s", r.Method)
				}
				if r.URL.Query().Get("pathId") != "pom-file-1" {
					t.Fatalf("unexpected pathId: %s", r.URL.Query().Get("pathId"))
				}
				payload = []byte(`{"code":1,"message":"SUCCESS","data":[{"source":"com.example:test-lib:1.0.0","sourceType":"直接来源","moduleName":"test-lib","versionNo":"1.0.0","matchedType":"FileDependency","path":"Source/pom.xml","declareLine":"10-15","declareStr":"<dependency>...</dependency>"},{"source":"org.apache:commons-lang3:3.12.0","sourceType":"传递依赖","moduleName":"commons-lang3","versionNo":"3.12.0","matchedType":"FileDependency","path":"Source/pom.xml","declareLine":"16-20","declareStr":"<dependency>...</dependency>"}]}`)
			case "/api/resultTree/dependence/830":
				if r.Method != http.MethodGet {
					t.Fatalf("unexpected method for resultTree/dependence: %s", r.Method)
				}
				payload = []byte(`{"code":1,"message":"SUCCESS","data":{"type":"project","path":"test-subject","name":"test-subject","parentId":"0","isLeaf":false,"treeNodes":[{"id":"comp-1","path":"test-subject > component-00","name":"component-00","parentId":"root","isLeaf":false,"type":"component","childComponentTree":[{"id":"comp-1-1","path":"test-subject > component-00 > sub-dep-a","name":"sub-dep-a","parentId":"comp-1","isLeaf":true,"type":"component","childComponentTree":[]}]},{"id":"comp-2","path":"test-subject > component-01","name":"component-01","parentId":"root","isLeaf":true,"type":"component","childComponentTree":[]}]}}`)
			default:
				t.Fatalf("unexpected request: %s?%s", r.URL.Path, r.URL.RawQuery)
			}
			return &http.Response{StatusCode: http.StatusOK, Status: "200 OK", Body: io.NopCloser(bytes.NewReader(payload)), Header: make(http.Header)}, nil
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
	project := projects[0]
	if requestCount != 7 {
		t.Fatalf("unexpected request count: %d", requestCount)
	}
	if project.ProjectID != 830 || project.TaskID != 4881 || project.CodeID != 829 || project.CodeName != "uat-test-subject" || project.TaskStatus != 2 {
		t.Fatalf("latest task fields not exposed: %+v", project)
	}
	if project.TaskBeginTime == nil || project.TaskBeginTime.In(time.FixedZone("Asia/Shanghai", 8*60*60)).Format("2006-01-02 15:04:05") != "2026-09-02 17:41:31" {
		t.Fatalf("latest task begin time not persisted: %+v", project.TaskBeginTime)
	}
	if len(project.Tasks) != 2 || project.Tasks[1].TaskID != 4000 {
		t.Fatalf("task history not persisted: %+v", project.Tasks)
	}
	if project.ComponentCount != 16 || len(project.Components) != 16 || project.Components[0].Name != "component-00" || project.Components[0].ExternalID != "component-id-00" {
		t.Fatalf("project components not persisted: count=%d components=%+v", project.ComponentCount, project.Components)
	}
	var taskCount int
	if err := store.DB.QueryRow(`SELECT COUNT(*) FROM project_tasks WHERE project_id=?`, project.ID).Scan(&taskCount); err != nil || taskCount != 2 {
		t.Fatalf("task rows not stored: count=%d err=%v", taskCount, err)
	}

	var depCount int
	if err := store.DB.QueryRow(`SELECT COUNT(*) FROM project_component_dependencies WHERE project_id=?`, project.ID).Scan(&depCount); err != nil || depCount != 5 {
		t.Fatalf("dependency rows not stored: count=%d err=%v", depCount, err)
	}
	var deps []ComponentDependency
	rows, err := store.DB.Query(`SELECT purl, source, path FROM project_component_dependencies WHERE project_id=? ORDER BY purl`, project.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	for rows.Next() {
		var dep ComponentDependency
		if err := rows.Scan(&dep.PURL, &dep.Source, &dep.Path); err != nil {
			t.Fatal(err)
		}
		deps = append(deps, dep)
	}
	if len(deps) != 5 {
		t.Fatalf("expected 5 dependencies, got %d: %+v", len(deps), deps)
	}
	// Verify file-based dependencies
	if deps[0].PURL != "com.example:test-lib:1.0.0" || deps[0].Source != "Source/pom.xml" || deps[0].Path != "<dependency>...</dependency>" {
		t.Fatalf("unexpected first dependency: %+v", deps[0])
	}
	// Verify tree-based dependencies
	foundComponent00 := false
	foundComponent01 := false
	foundSubDepA := false
	for _, dep := range deps {
		if dep.PURL == "component-00" && dep.Source == "test-subject" && dep.Path == "test-subject > component-00" {
			foundComponent00 = true
		}
		if dep.PURL == "component-01" && dep.Source == "test-subject" && dep.Path == "test-subject > component-01" {
			foundComponent01 = true
		}
		if dep.PURL == "sub-dep-a" && dep.Source == "component-00" && dep.Path == "test-subject > component-00 > sub-dep-a" {
			foundSubDepA = true
		}
	}
	if !foundComponent00 || !foundComponent01 || !foundSubDepA {
		t.Fatalf("tree dependencies not found: component-00=%v component-01=%v sub-dep-a=%v", foundComponent00, foundComponent01, foundSubDepA)
	}
	if deps[3].PURL != "org.apache:commons-lang3:3.12.0" || deps[3].Source != "Source/pom.xml" {
		t.Fatalf("second file dependency not persisted correctly: %+v", deps[3])
	}

	req := httptest.NewRequest(http.MethodGet, "/api/projects?view=summary&limit=10", nil)
	rec := httptest.NewRecorder()
	NewServer(store).Handler().ServeHTTP(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("project summary status: %d body=%s", rec.Code, rec.Body.String())
	}
	var summary struct {
		Items []struct {
			ComponentCount int    `json:"component_count"`
			ProjectID      int64  `json:"project_id"`
			CodeName       string `json:"code_name"`
			TaskBeginTime  string `json:"task_begin_time"`
		} `json:"items"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &summary); err != nil {
		t.Fatalf("decode project summary: %v", err)
	}
	if len(summary.Items) != 1 || summary.Items[0].ComponentCount != 16 || summary.Items[0].ProjectID != 830 || summary.Items[0].CodeName != "uat-test-subject" || summary.Items[0].TaskBeginTime != "2026-09-02T09:41:31Z" {
		t.Fatalf("unexpected project summary: %#v", summary.Items)
	}
}

func TestReplaceProjectDependenciesIgnoresDuplicates(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()

	tx, err := store.DB.Begin()
	if err != nil {
		t.Fatal(err)
	}
	projectID, err := store.UpsertProject(tx, Project{Provider: "test", ExternalID: "duplicate-project", Name: "duplicate-project"})
	if err != nil {
		t.Fatal(err)
	}
	dependencies := []ComponentDependency{
		{PURL: "pkg:maven/org.example/demo@1.0.0", Source: "pom.xml", Path: "demo"},
		{PURL: "pkg:maven/org.example/demo@1.0.0", Source: "dependency-tree", Path: "demo"},
	}
	if err := store.ReplaceProjectDependencies(tx, projectID, dependencies); err != nil {
		t.Fatal(err)
	}
	if err := tx.Commit(); err != nil {
		t.Fatal(err)
	}

	var count int
	if err := store.DB.QueryRow(`SELECT COUNT(*) FROM project_component_dependencies WHERE project_id=?`, projectID).Scan(&count); err != nil {
		t.Fatal(err)
	}
	if count != 1 {
		t.Fatalf("expected duplicate dependencies to be ignored, got %d", count)
	}
}

func TestCollectDependencyTreeNodesSkipsMavenRoot(t *testing.T) {
	var dependencies []ComponentDependency
	collectDependencyTreeNodes([]componentTreeNode{
		{
			Name: "maven",
			Path: "maven",
			ChildComponentTree: []componentTreeNode{
				{Name: "pkg:maven/org.example/demo@1.0.0", Path: "maven > pkg:maven/org.example/demo@1.0.0"},
			},
		},
	}, &dependencies, 42)

	if len(dependencies) != 1 {
		t.Fatalf("expected only the child component, got %d: %+v", len(dependencies), dependencies)
	}
	if dependencies[0].PURL != "pkg:maven/org.example/demo@1.0.0" {
		t.Fatalf("unexpected child component: %+v", dependencies[0])
	}
}

func TestDependencyTreeResponseAcceptsArrayData(t *testing.T) {
	var response dependencyTreeResponse
	err := json.Unmarshal([]byte(`{"code":1,"message":"SUCCESS","data":[{"name":"maven","path":"maven","childComponentTree":[{"name":"pkg:maven/org.example/demo@1.0.0","path":"maven > pkg:maven/org.example/demo@1.0.0"}]}]}`), &response)
	if err != nil {
		t.Fatalf("decode array dependency tree: %v", err)
	}

	var dependencies []ComponentDependency
	collectDependencyTreeNodes(response.Data.TreeNodes, &dependencies, 741)
	if len(dependencies) != 1 || dependencies[0].PURL != "pkg:maven/org.example/demo@1.0.0" {
		t.Fatalf("unexpected dependencies from array response: %+v", dependencies)
	}
}

func TestDependencyTreeResponseAcceptsArrayOfContainers(t *testing.T) {
	var response dependencyTreeResponse
	err := json.Unmarshal([]byte(`{"code":1,"message":"SUCCESS","data":[{"treeNodes":[{"name":"pkg:maven/org.example/demo@1.0.0","path":"maven > pkg:maven/org.example/demo@1.0.0"}]}]}`), &response)
	if err != nil {
		t.Fatalf("decode dependency tree container array: %v", err)
	}
	if len(response.Data.TreeNodes) != 1 || response.Data.TreeNodes[0].Name != "pkg:maven/org.example/demo@1.0.0" {
		t.Fatalf("unexpected nodes from container array: %+v", response.Data.TreeNodes)
	}

	if err := json.Unmarshal([]byte(`{"code":1,"message":"SUCCESS","data":[]}`), &response); err != nil {
		t.Fatalf("decode empty dependency tree array: %v", err)
	}
	if len(response.Data.TreeNodes) != 0 {
		t.Fatalf("expected no nodes from empty array, got %+v", response.Data.TreeNodes)
	}
}

func TestSyncSubjectsFetchesEveryPageAndLogsEveryProject(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	if err := store.SaveProvider(ProviderConfig{Name: "paged-provider", BaseURL: "http://provider"}); err != nil {
		t.Fatal(err)
	}

	subjectPages := []string{}
	taskRequests := 0
	sync := NewSyncService(store)
	sync.NewClient = func(cfg ProviderConfig) *HTTPClient {
		client := NewHTTPClient(cfg)
		client.Client.Transport = roundTripFunc(func(r *http.Request) (*http.Response, error) {
			var payload string
			switch r.URL.Path {
			case "/api/subject/list":
				page := r.URL.Query().Get("page")
				if r.URL.Query().Get("size") != "10" || r.URL.Query()["sort"][0] != "createTime,id,desc" {
					t.Fatalf("unexpected subject query: %s", r.URL.RawQuery)
				}
				subjectPages = append(subjectPages, page)
				switch page {
				case "0":
					payload = `{"code":1,"data":{"pageIndex":0,"pageSize":1,"total":2,"content":[{"uuid":"subject-1","name":"project-1"}]}}`
				case "1":
					payload = `{"code":1,"data":{"pageIndex":1,"pageSize":1,"total":2,"content":[{"uuid":"subject-2","name":"project-2"}]}}`
				default:
					t.Fatalf("unexpected subject page: %s", page)
				}
			case "/api/project-task-view/list":
				taskRequests++
				payload = `{"code":1,"data":{"pageIndex":0,"pageSize":10,"total":0,"content":[]}}`
			default:
				t.Fatalf("unexpected request: %s?%s", r.URL.Path, r.URL.RawQuery)
			}
			return &http.Response{StatusCode: http.StatusOK, Status: "200 OK", Body: io.NopCloser(strings.NewReader(payload)), Header: make(http.Header)}, nil
		})
		return client
	}

	projectLogs := map[string]int{}
	count, err := sync.SyncSubjectsWithLog(context.Background(), "paged-provider", func(entry SyncLog) {
		if entry.Project != "" {
			projectLogs[entry.Project]++
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	if count != 2 || strings.Join(subjectPages, ",") != "0,1" || taskRequests != 2 {
		t.Fatalf("count=%d pages=%v task requests=%d", count, subjectPages, taskRequests)
	}
	if projectLogs["project-1"] == 0 || projectLogs["project-2"] == 0 {
		t.Fatalf("missing project logs: %#v", projectLogs)
	}
	projects, err := store.SearchProjects(url.Values{"limit": []string{"10"}})
	if err != nil || projects.Total != 2 {
		t.Fatalf("projects=%+v err=%v", projects, err)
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

	tx, err := store.DB.Begin()
	if err != nil {
		t.Fatal(err)
	}
	projectID, err := store.UpsertProject(tx, Project{ExternalID: "summary-project", Provider: "default", Name: "summary-project"})
	if err != nil {
		t.Fatal(err)
	}
	componentID, err := store.UpsertComponent(tx, Component{ExternalID: "summary-component", Provider: "default", Name: "summary-component", Ecosystem: "java", Version: "1.0.0"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(`INSERT INTO project_components(project_id,component_id) VALUES(?,?)`, projectID, componentID); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	req = httptest.NewRequest(http.MethodGet, "/api/components?view=summary&project_linked=true", nil)
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusOK || !strings.Contains(rec.Body.String(), `"project_count":1`) || !strings.Contains(rec.Body.String(), `"name":"summary-component"`) {
		t.Fatalf("linked component summary response: %d %s", rec.Code, rec.Body.String())
	}
}

func TestDeleteProjectCascadesRelations(t *testing.T) {
	store, err := OpenStore(":memory:")
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()

	tx, err := store.DB.Begin()
	if err != nil {
		t.Fatal(err)
	}
	projectID, err := store.UpsertProject(tx, Project{Provider: "default", ExternalID: "delete-project", Name: "delete-project"})
	if err != nil {
		t.Fatal(err)
	}
	componentID, err := store.UpsertComponent(tx, Component{Provider: "default", ExternalID: "delete-component", Name: "delete-component", Ecosystem: "java", Version: "1.0.0"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(`INSERT INTO project_components(project_id,component_id) VALUES(?,?)`, projectID, componentID); err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(`INSERT INTO project_tasks(project_id,task_id) VALUES(?,?)`, projectID, 11); err != nil {
		t.Fatal(err)
	}
	if err = store.ReplaceProjectDependencies(tx, projectID, []ComponentDependency{{PURL: "pkg:maven/org.example/demo@1.0.0", Path: "demo"}}); err != nil {
		t.Fatal(err)
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}

	recorder := httptest.NewRecorder()
	NewServer(store).Handler().ServeHTTP(recorder, httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/projects/%d", projectID), nil))
	if recorder.Code != http.StatusNoContent {
		t.Fatalf("delete project status: %d body=%s", recorder.Code, recorder.Body.String())
	}

	for table, column := range map[string]string{
		"projects":                       "id",
		"project_components":             "project_id",
		"project_tasks":                  "project_id",
		"project_component_dependencies": "project_id",
	} {
		var count int
		if err := store.DB.QueryRow(fmt.Sprintf("SELECT COUNT(*) FROM %s WHERE %s=?", table, column), projectID).Scan(&count); err != nil {
			t.Fatal(err)
		}
		if count != 0 {
			t.Fatalf("expected %s rows to be deleted, got %d", table, count)
		}
	}
	var componentCount int
	if err := store.DB.QueryRow(`SELECT COUNT(*) FROM components WHERE id=?`, componentID).Scan(&componentCount); err != nil {
		t.Fatal(err)
	}
	if componentCount != 1 {
		t.Fatalf("shared component should remain after project deletion, got %d", componentCount)
	}
}
