package backend

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// SyncService synchronizes provider resources into the local store.
type SyncService struct {
	Store     *Store
	NewClient func(ProviderConfig) *HTTPClient
}

func NewSyncService(store *Store) *SyncService {
	return &SyncService{Store: store, NewClient: NewHTTPClient}
}

func listPayload(raw json.RawMessage) ([]map[string]any, error) {
	var v any
	if err := json.Unmarshal(raw, &v); err != nil {
		return nil, err
	}
	if m, ok := v.(map[string]any); ok {
		for _, k := range []string{"data", "items", "results", "vulnerabilities", "components", "projects"} {
			if x, exists := m[k]; exists {
				if a, ok := x.([]any); ok {
					return maps(a), nil
				}
				if mm, ok := x.(map[string]any); ok {
					return []map[string]any{mm}, nil
				}
			}
		}
	}
	if a, ok := v.([]any); ok {
		return maps(a), nil
	}
	return nil, fmt.Errorf("provider response must contain a JSON array (data/items/results)")
}
func maps(a []any) []map[string]any {
	out := make([]map[string]any, 0, len(a))
	for _, x := range a {
		if m, ok := x.(map[string]any); ok {
			out = append(out, m)
		}
	}
	return out
}
func str(m map[string]any, keys ...string) string {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			switch x := v.(type) {
			case string:
				return x
			case float64:
				return strconv.FormatInt(int64(x), 10)
			case json.Number:
				return x.String()
			}
		}
	}
	return ""
}
func num(m map[string]any, keys ...string) float64 {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			switch x := v.(type) {
			case float64:
				return x
			case json.Number:
				f, _ := x.Float64()
				return f
			case string:
				f, _ := strconv.ParseFloat(x, 64)
				return f
			}
		}
	}
	return 0
}
func boolVal(m map[string]any, keys ...string) bool {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			if b, ok := v.(bool); ok {
				return b
			}
			if s, ok := v.(string); ok {
				b, _ := strconv.ParseBool(s)
				return b
			}
		}
	}
	return false
}
func nestedArray(m map[string]any, keys ...string) []map[string]any {
	for _, k := range keys {
		if v, ok := m[k]; ok {
			if a, ok := v.([]any); ok {
				return maps(a)
			}
		}
	}
	return nil
}
func parseReferences(m map[string]any) []string {
	a := nestedArray(m, "references", "refs")
	out := []string{}
	for _, x := range a {
		if u := str(x, "url", "href", "value"); u != "" {
			out = append(out, u)
		}
	}
	if len(out) == 0 {
		if v, ok := m["references"].([]any); ok {
			for _, x := range v {
				if s, ok := x.(string); ok {
					out = append(out, s)
				}
			}
		}
	}
	return out
}
func parseVuln(m map[string]any, provider string) Vulnerability {
	return Vulnerability{ExternalID: str(m, "external_id", "externalId", "id", "cve", "cve_id", "key"), Provider: provider, Title: str(m, "title", "name", "summary"), Description: str(m, "description", "details", "detail"), Severity: strings.ToLower(str(m, "severity", "severity_name", "level")), CVSS: num(m, "cvss", "cvss_score", "score"), References: parseReferences(m), Raw: m}
}
func parseComponent(m map[string]any, provider string) Component {
	eco := strings.ToLower(str(m, "ecosystem", "type", "language", "package_type"))
	if eco == "js" || eco == "node" || eco == "npm" {
		eco = "javascript"
	}
	if eco == "" {
		eco = "java"
	}
	return Component{ExternalID: str(m, "external_id", "externalId", "componentId", "id", "purl", "package_id"), Provider: provider, Name: str(m, "name", "componentName", "component", "package", "artifact"), Group: str(m, "group", "group_id", "groupId", "namespace"), Ecosystem: eco, Version: str(m, "version", "versionNo", "current_version", "installed_version"), LatestVersion: str(m, "latest_version", "latestVersion", "newest_version"), Description: str(m, "description", "summary"), License: str(m, "license"), Raw: m}
}
func parseProject(m map[string]any, provider string) Project {
	p := Project{ExternalID: str(m, "external_id", "externalId", "uuid", "id", "key"), Provider: provider, Name: str(m, "name", "project", "project_name"), Creator: str(m, "creator", "created_by", "createdBy"), Description: str(m, "description", "summary"), Repository: str(m, "repository", "repo", "url"), Raw: m}
	if created := str(m, "createTime", "created_at", "createdAt"); created != "" {
		p.CreatedAt = timeFromString(created)
	}
	return p
}

func parseProjectTask(m map[string]any) ProjectTask {
	return ProjectTask{
		ProjectID:     int64(num(m, "projectId", "project_id")),
		TaskID:        int64(num(m, "taskId", "task_id")),
		CodeID:        int64(num(m, "codeId", "code_id")),
		CodeName:      str(m, "codeName", "code_name"),
		TaskBeginTime: parseTime(str(m, "taskBeginTime", "task_begin_time")),
		TaskEndTime:   parseTime(str(m, "taskEndTime", "task_end_time")),
		TaskStatus:    int(num(m, "taskStatus", "task_status")),
		Raw:           m,
	}
}

func timeFromString(value string) time.Time {
	if parsed := parseTime(value); parsed != nil {
		return *parsed
	}
	return time.Time{}
}

const (
	subjectListPath = "/api/subject/list"
	taskListPath    = "/api/project-task-view/list?page=0&size=10&sort=taskEndTime,desc&sort=createTime,desc"
	subjectSize     = 10
	componentSize   = 15
)

type SyncLog struct {
	Kind      string    `json:"kind"`
	Level     string    `json:"level,omitempty"`
	Project   string    `json:"project,omitempty"`
	Message   string    `json:"message,omitempty"`
	Count     int       `json:"count,omitempty"`
	Timestamp time.Time `json:"timestamp"`
}

type SyncLogFunc func(SyncLog)

func emitSyncLog(logFn SyncLogFunc, level, project, message string, count int) {
	if logFn != nil {
		logFn(SyncLog{Kind: "log", Level: level, Project: project, Message: message, Count: count, Timestamp: time.Now().UTC()})
	}
}

type providerPageResponse struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    struct {
		PageIndex int              `json:"pageIndex"`
		PageSize  int              `json:"pageSize"`
		Total     int              `json:"total"`
		Content   []map[string]any `json:"content"`
	} `json:"data"`
}

func providerResponseError(resource string, code int, message string) error {
	if code == 1 {
		return nil
	}
	if message == "" {
		message = "unknown provider error"
	}
	return fmt.Errorf("provider %s sync failed: %s", resource, message)
}

func fetchSubjectTasks(ctx context.Context, client *HTTPClient, subjectID string) ([]ProjectTask, error) {
	var response providerPageResponse
	body := map[string]any{"searchMode": "QUICK", "subjectIds": []string{subjectID}}
	if err := client.PostJSON(ctx, taskListPath, body, &response); err != nil {
		return nil, fmt.Errorf("fetch tasks for subject %s: %w", subjectID, err)
	}
	if err := providerResponseError("task", response.Code, response.Message); err != nil {
		return nil, err
	}
	tasks := make([]ProjectTask, 0, len(response.Data.Content))
	for _, item := range response.Data.Content {
		tasks = append(tasks, parseProjectTask(item))
	}
	return tasks, nil
}

func fetchProjectComponents(ctx context.Context, client *HTTPClient, provider string, projectID int64) ([]Component, error) {
	components := []Component{}
	seen := map[string]struct{}{}
	fetched := 0
	for page := 0; ; page++ {
		path := fmt.Sprintf("/api/component/list/%d?page=%d&size=%d&sort=level,asc", projectID, page, componentSize)
		body := map[string]any{"projectId": projectID, "sort": "level,asc"}
		var response providerPageResponse
		if err := client.PostJSON(ctx, path, body, &response); err != nil {
			return nil, fmt.Errorf("fetch components for project %d: %w", projectID, err)
		}
		if err := providerResponseError("component", response.Code, response.Message); err != nil {
			return nil, err
		}
		fetched += len(response.Data.Content)
		for _, item := range response.Data.Content {
			component := parseComponent(item, provider)
			if component.ExternalID == "" {
				component.ExternalID = component.Name + "@" + component.Version
			}
			if component.Name == "" || component.Version == "" {
				continue
			}
			key := component.ExternalID + "\x00" + component.Version
			if _, exists := seen[key]; exists {
				continue
			}
			seen[key] = struct{}{}
			components = append(components, component)
		}
		if len(response.Data.Content) == 0 || (response.Data.Total > 0 && fetched >= response.Data.Total) || (response.Data.Total <= 0 && len(response.Data.Content) < componentSize) {
			break
		}
	}
	return components, nil
}

type fileTreeNode struct {
	ID            string         `json:"id"`
	Path          string         `json:"path"`
	Name          string         `json:"name"`
	ParentID      string         `json:"parentId"`
	IsLeaf        bool           `json:"isLeaf"`
	Type          string         `json:"type"`
	ChildFileTree []fileTreeNode `json:"childFileTree"`
}

type fileTreeResponse struct {
	Code    int          `json:"code"`
	Message string       `json:"message"`
	Data    fileTreeNode `json:"data"`
}

type componentDependencyItem struct {
	Source      string `json:"source"`
	SourceType  string `json:"sourceType"`
	ModuleName  string `json:"moduleName"`
	VersionNo   string `json:"versionNo"`
	MatchedType string `json:"matchedType"`
	Path        string `json:"path"`
	DeclareLine string `json:"declareLine"`
	DeclareStr  string `json:"declareStr"`
}

type componentDependencyResponse struct {
	Code    int                       `json:"code"`
	Message string                    `json:"message"`
	Data    []componentDependencyItem `json:"data"`
}

func findPomFiles(node fileTreeNode) []fileTreeNode {
	var pomFiles []fileTreeNode
	if node.IsLeaf && node.Type == "file" && strings.HasSuffix(strings.ToLower(node.Name), "pom.xml") {
		pomFiles = append(pomFiles, node)
	}
	for _, child := range node.ChildFileTree {
		pomFiles = append(pomFiles, findPomFiles(child)...)
	}
	return pomFiles
}

func fetchProjectDependencies(ctx context.Context, client *HTTPClient, projectID int64) ([]ComponentDependency, error) {
	fileTreePath := fmt.Sprintf("/api/resultTree/file/%d", projectID)
	var treeResponse fileTreeResponse
	if err := client.GetJSON(ctx, fileTreePath, &treeResponse); err != nil {
		return nil, fmt.Errorf("fetch file tree for project %d: %w", projectID, err)
	}
	if err := providerResponseError("file tree", treeResponse.Code, treeResponse.Message); err != nil {
		return nil, err
	}

	pomFiles := findPomFiles(treeResponse.Data)
	if len(pomFiles) == 0 {
		return []ComponentDependency{}, nil
	}

	var allDependencies []ComponentDependency
	for _, pomFile := range pomFiles {
		depPath := fmt.Sprintf("/api/resultTree/list/file/%d?pathId=%s", projectID, pomFile.ID)
		var depResponse componentDependencyResponse
		if err := client.GetJSON(ctx, depPath, &depResponse); err != nil {
			return nil, fmt.Errorf("fetch dependencies for file %s: %w", pomFile.ID, err)
		}
		if err := providerResponseError("component dependencies", depResponse.Code, depResponse.Message); err != nil {
			return nil, err
		}

		for _, item := range depResponse.Data {
			allDependencies = append(allDependencies, ComponentDependency{
				ProjectID: projectID,
				PURL:      item.Source,
				Source:    item.Path,
				Path:      item.DeclareStr,
			})
		}
	}

	return allDependencies, nil
}

type componentTreeNode struct {
	ID                 string              `json:"id"`
	Path               string              `json:"path"`
	Name               string              `json:"name"`
	ParentID           string              `json:"parentId"`
	IsLeaf             bool                `json:"isLeaf"`
	Type               string              `json:"type"`
	Left               int                 `json:"left"`
	Right              int                 `json:"right"`
	ChildComponentTree []componentTreeNode `json:"childComponentTree"`
}

type dependencyTreeData struct {
	TreeNodes []componentTreeNode
}

// UnmarshalJSON accepts both provider response shapes observed for the
// dependency-tree endpoint: data.treeNodes as an object and data as an array
// of root nodes.
func (d *dependencyTreeData) UnmarshalJSON(data []byte) error {
	trimmed := strings.TrimSpace(string(data))
	if trimmed == "" || trimmed == "null" {
		d.TreeNodes = nil
		return nil
	}

	if strings.HasPrefix(trimmed, "[") {
		var items []json.RawMessage
		if err := json.Unmarshal(data, &items); err != nil {
			return err
		}
		d.TreeNodes = nil
		for _, item := range items {
			var object struct {
				TreeNodes []componentTreeNode `json:"treeNodes"`
			}
			if err := json.Unmarshal(item, &object); err != nil {
				return err
			}
			if object.TreeNodes != nil {
				d.TreeNodes = append(d.TreeNodes, object.TreeNodes...)
				continue
			}

			var node componentTreeNode
			if err := json.Unmarshal(item, &node); err != nil {
				return err
			}
			d.TreeNodes = append(d.TreeNodes, node)
		}
		return nil
	}

	var object struct {
		TreeNodes []componentTreeNode `json:"treeNodes"`
	}
	if err := json.Unmarshal(data, &object); err != nil {
		return err
	}
	d.TreeNodes = object.TreeNodes
	return nil
}

type dependencyTreeResponse struct {
	Code    int                `json:"code"`
	Message string             `json:"message"`
	Data    dependencyTreeData `json:"data"`
}

func extractIntroducedBy(path string) string {
	if !strings.Contains(path, ">") {
		return ""
	}
	parts := strings.Split(path, ">")
	if len(parts) < 2 {
		return ""
	}
	// Find the last component before the final one
	return strings.TrimSpace(parts[len(parts)-2])
}

func isMavenRootNode(node componentTreeNode) bool {
	return strings.EqualFold(strings.TrimSpace(node.Name), "maven") && strings.EqualFold(strings.TrimSpace(node.Path), "maven")
}

func collectComponentDependencies(node componentTreeNode, dependencies *[]ComponentDependency, projectID int64) {
	if node.Name != "" {
		introducedBy := extractIntroducedBy(node.Path)
		*dependencies = append(*dependencies, ComponentDependency{
			ProjectID: projectID,
			PURL:      node.Name,
			Source:    introducedBy,
			Path:      node.Path,
		})
	}
	for _, child := range node.ChildComponentTree {
		collectComponentDependencies(child, dependencies, projectID)
	}
}

func collectDependencyTreeNodes(nodes []componentTreeNode, dependencies *[]ComponentDependency, projectID int64) {
	for index, node := range nodes {
		if index == 0 && isMavenRootNode(node) {
			// The provider wraps Java dependencies in a synthetic first node.
			for _, child := range node.ChildComponentTree {
				collectComponentDependencies(child, dependencies, projectID)
			}
			continue
		}
		collectComponentDependencies(node, dependencies, projectID)
	}
}

func fetchProjectDependencyTree(ctx context.Context, client *HTTPClient, projectID int64) ([]ComponentDependency, error) {
	treePath := fmt.Sprintf("/api/resultTree/dependence/%d", projectID)
	var treeResponse dependencyTreeResponse
	if err := client.GetJSON(ctx, treePath, &treeResponse); err != nil {
		return nil, fmt.Errorf("fetch dependency tree for project %d: %w", projectID, err)
	}
	if err := providerResponseError("dependency tree", treeResponse.Code, treeResponse.Message); err != nil {
		return nil, err
	}

	var allDependencies []ComponentDependency
	collectDependencyTreeNodes(treeResponse.Data.TreeNodes, &allDependencies, projectID)

	return allDependencies, nil
}

// SyncSubjects imports the subject/project list exposed by the provider's
// subject API. This endpoint intentionally uses its own request contract
// instead of the configurable generic project endpoint.
func (s *SyncService) SyncSubjects(ctx context.Context, provider string) (int, error) {
	return s.syncSubjects(ctx, provider, nil)
}

func (s *SyncService) SyncSubjectsWithLog(ctx context.Context, provider string, logFn SyncLogFunc) (int, error) {
	return s.syncSubjects(ctx, provider, logFn)
}

func (s *SyncService) syncSubjects(ctx context.Context, provider string, logFn SyncLogFunc) (int, error) {
	cfg, err := s.Store.GetProvider(provider)
	if err != nil {
		return 0, err
	}
	if cfg.BaseURL == "" {
		return 0, fmt.Errorf("provider %q has no base_url", provider)
	}
	factory := s.NewClient
	if factory == nil {
		factory = NewHTTPClient
	}
	client := factory(cfg)
	allSubjects := make([]map[string]any, 0)
	page := 0
	for {
		listPath := fmt.Sprintf("%s?page=%d&size=%d&sort=createTime,id,desc", subjectListPath, page, subjectSize)
		var response providerPageResponse
		if err := client.PostJSON(ctx, listPath, map[string]string{"searchMode": "QUICK"}, &response); err != nil {
			return 0, err
		}
		if err := providerResponseError("subject", response.Code, response.Message); err != nil {
			return 0, err
		}
		allSubjects = append(allSubjects, response.Data.Content...)
		emitSyncLog(logFn, "info", "", fmt.Sprintf("已获取项目列表第 %d 页，累计 %d/%d 个项目", response.Data.PageIndex+1, len(allSubjects), response.Data.Total), len(response.Data.Content))
		pageSize := response.Data.PageSize
		if pageSize <= 0 {
			pageSize = subjectSize
		}
		if len(response.Data.Content) == 0 ||
			(response.Data.Total > 0 && len(allSubjects) >= response.Data.Total) ||
			(response.Data.Total <= 0 && len(response.Data.Content) < pageSize) {
			break
		}
		nextPage := response.Data.PageIndex + 1
		if nextPage <= page {
			nextPage = page + 1
		}
		page = nextPage
	}

	type subjectRecord struct {
		project      Project
		tasks        []ProjectTask
		components   []Component
		dependencies []ComponentDependency
	}
	records := make([]subjectRecord, 0, len(allSubjects))
	for _, item := range allSubjects {
		project := parseProject(item, provider)
		if project.ExternalID == "" || project.Name == "" {
			emitSyncLog(logFn, "warn", "", "跳过缺少标识或名称的项目", 0)
			continue
		}
		emitSyncLog(logFn, "info", project.Name, "开始同步项目", 0)
		tasks, err := fetchSubjectTasks(ctx, client, project.ExternalID)
		if err != nil {
			emitSyncLog(logFn, "error", project.Name, "获取项目任务失败: "+err.Error(), 0)
			return 0, err
		}
		var components []Component
		var dependencies []ComponentDependency
		for _, task := range tasks {
			if task.ProjectID == 0 {
				continue
			}
			components, err = fetchProjectComponents(ctx, client, provider, task.ProjectID)
			if err != nil {
				emitSyncLog(logFn, "error", project.Name, "获取项目组件失败: "+err.Error(), 0)
				return 0, err
			}
			dependencies, err = fetchProjectDependencies(ctx, client, task.ProjectID)
			if err != nil {
				emitSyncLog(logFn, "warn", project.Name, "获取组件依赖信息失败: "+err.Error(), 0)
				// Continue even if dependency fetch fails
			} else {
				emitSyncLog(logFn, "info", project.Name, fmt.Sprintf("获取到 %d 条组件依赖信息", len(dependencies)), 0)
			}
			treeDeps, err := fetchProjectDependencyTree(ctx, client, task.ProjectID)
			if err != nil {
				emitSyncLog(logFn, "warn", project.Name, "获取组件依赖树失败: "+err.Error(), 0)
				// Continue even if dependency tree fetch fails
			} else {
				emitSyncLog(logFn, "info", project.Name, fmt.Sprintf("获取到 %d 条组件依赖树信息", len(treeDeps)), 0)
				dependencies = append(dependencies, treeDeps...)
			}
			break
		}
		records = append(records, subjectRecord{project: project, tasks: tasks, components: components, dependencies: dependencies})
		emitSyncLog(logFn, "success", project.Name, fmt.Sprintf("项目数据获取完成，共 %d 个组件", len(components)), len(components))
	}

	tx, err := s.Store.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	n := 0
	for _, record := range records {
		projectID, err := s.Store.UpsertProject(tx, record.project)
		if err != nil {
			return 0, err
		}
		if err := s.Store.ReplaceProjectTasks(tx, projectID, record.tasks); err != nil {
			return 0, err
		}
		if _, err := tx.Exec(`DELETE FROM project_components WHERE project_id=?`, projectID); err != nil {
			return 0, err
		}
		for _, component := range record.components {
			componentID, err := s.Store.UpsertComponent(tx, component)
			if err != nil {
				return 0, err
			}
			if _, err := tx.Exec(`INSERT OR IGNORE INTO project_components(project_id,component_id) VALUES(?,?)`, projectID, componentID); err != nil {
				return 0, err
			}
		}
		if len(record.dependencies) > 0 {
			if err := s.Store.ReplaceProjectDependencies(tx, projectID, record.dependencies); err != nil {
				return 0, err
			}
		}
		n++
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	emitSyncLog(logFn, "success", "", "应用同步完成", n)
	return n, nil
}

func (s *SyncService) client(ctx context.Context, provider string) (*HTTPClient, ProviderConfig, error) {
	cfg, err := s.Store.GetProvider(provider)
	if err != nil {
		return nil, cfg, err
	}
	if cfg.BaseURL == "" {
		return nil, cfg, fmt.Errorf("provider %q has no base_url", provider)
	}
	factory := s.NewClient
	if factory == nil {
		factory = NewHTTPClient
	}
	return factory(cfg), cfg, nil
}

func fetchProviderJSON(ctx context.Context, c *HTTPClient, cfg ProviderConfig, path string, out any) error {
	method := strings.ToUpper(cfg.RequestMethod)
	if method == "" || method == "GET" {
		return c.GetJSON(ctx, path, out)
	}
	return c.DoJSON(ctx, method, path, cfg.RequestBody, out)
}

func (s *SyncService) SyncVulnerabilities(ctx context.Context, provider string) (int, error) {
	c, cfg, err := s.client(ctx, provider)
	if err != nil {
		return 0, err
	}
	var raw json.RawMessage
	if err := fetchProviderJSON(ctx, c, cfg, cfg.VulnPath, &raw); err != nil {
		return 0, err
	}
	items, err := listPayload(raw)
	if err != nil {
		return 0, err
	}
	tx, err := s.Store.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	n := 0
	for _, m := range items {
		v := parseVuln(m, provider)
		if v.ExternalID == "" {
			continue
		}
		if _, err := s.Store.UpsertVulnerability(tx, v); err != nil {
			return 0, err
		}
		n++
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return n, nil
}

func (s *SyncService) SyncComponents(ctx context.Context, provider string) (int, error) {
	c, cfg, err := s.client(ctx, provider)
	if err != nil {
		return 0, err
	}
	var raw json.RawMessage
	if err := fetchProviderJSON(ctx, c, cfg, cfg.ComponentPath, &raw); err != nil {
		return 0, err
	}
	items, err := listPayload(raw)
	if err != nil {
		return 0, err
	}
	tx, err := s.Store.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	n := 0
	for _, m := range items {
		comp := parseComponent(m, provider)
		if comp.ExternalID == "" {
			comp.ExternalID = comp.Name + "@" + comp.Version
		}
		if comp.Name == "" || comp.Version == "" {
			continue
		}
		id, err := s.Store.UpsertComponent(tx, comp)
		if err != nil {
			return 0, err
		}
		for _, vm := range nestedArray(m, "vulnerabilities", "vulns", "issues") {
			v := parseVuln(vm, provider)
			if v.ExternalID == "" {
				continue
			}
			vid, err := s.Store.UpsertVulnerability(tx, v)
			if err != nil {
				return 0, err
			}
			if _, err = tx.Exec(`INSERT OR IGNORE INTO component_vulnerabilities(component_id,vulnerability_id) VALUES(?,?)`, id, vid); err != nil {
				return 0, err
			}
		}
		n++
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return n, nil
}

func (s *SyncService) SyncProjects(ctx context.Context, provider string) (int, error) {
	c, cfg, err := s.client(ctx, provider)
	if err != nil {
		return 0, err
	}
	var raw json.RawMessage
	if err := fetchProviderJSON(ctx, c, cfg, cfg.ProjectPath, &raw); err != nil {
		return 0, err
	}
	items, err := listPayload(raw)
	if err != nil {
		return 0, err
	}
	tx, err := s.Store.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	n := 0
	for _, m := range items {
		p := parseProject(m, provider)
		if p.ExternalID == "" {
			p.ExternalID = p.Name
		}
		if p.Name == "" {
			continue
		}
		pid, err := s.Store.UpsertProject(tx, p)
		if err != nil {
			return 0, err
		}
		if _, err = tx.Exec(`DELETE FROM project_components WHERE project_id=?`, pid); err != nil {
			return 0, err
		}
		for _, cm := range nestedArray(m, "components", "dependencies", "packages") {
			comp := parseComponent(cm, provider)
			if comp.ExternalID == "" {
				comp.ExternalID = comp.Name + "@" + comp.Version
			}
			if comp.Name == "" || comp.Version == "" {
				continue
			}
			cid, err := s.Store.UpsertComponent(tx, comp)
			if err != nil {
				return 0, err
			}
			if _, err = tx.Exec(`INSERT OR IGNORE INTO project_components(project_id,component_id) VALUES(?,?)`, pid, cid); err != nil {
				return 0, err
			}
		}
		n++
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
	return n, nil
}

func (s *SyncService) SyncAll(ctx context.Context, provider string) (SyncResult, error) {
	r := SyncResult{Provider: provider}
	var err error
	if r.Vulnerabilities, err = s.SyncVulnerabilities(ctx, provider); err != nil {
		return r, err
	}
	if r.Components, err = s.SyncComponents(ctx, provider); err != nil {
		return r, err
	}
	if r.Projects, err = s.SyncProjects(ctx, provider); err != nil {
		return r, err
	}
	return r, nil
}
