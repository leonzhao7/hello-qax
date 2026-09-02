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
	return Component{ExternalID: str(m, "external_id", "externalId", "id", "purl", "package_id"), Provider: provider, Name: str(m, "name", "component", "package", "artifact"), Group: str(m, "group", "group_id", "groupId", "namespace"), Ecosystem: eco, Version: str(m, "version", "current_version", "installed_version"), LatestVersion: str(m, "latest_version", "latestVersion", "newest_version"), Description: str(m, "description", "summary"), License: str(m, "license"), Raw: m}
}
func parseProject(m map[string]any, provider string) Project {
	p := Project{ExternalID: str(m, "external_id", "externalId", "uuid", "id", "key"), Provider: provider, Name: str(m, "name", "project", "project_name"), Creator: str(m, "creator", "created_by", "createdBy"), Description: str(m, "description", "summary"), Repository: str(m, "repository", "repo", "url"), Raw: m}
	if created := str(m, "createTime", "created_at", "createdAt"); created != "" {
		p.CreatedAt = timeFromString(created)
	}
	return p
}

func timeFromString(value string) time.Time {
	if parsed := parseTime(value); parsed != nil {
		return *parsed
	}
	return time.Time{}
}

const subjectListPath = "/api/subject/list?page=0&size=10&sort=createTime,id,desc"

// SyncSubjects imports the subject/project list exposed by the provider's
// subject API. This endpoint intentionally uses its own request contract
// instead of the configurable generic project endpoint.
func (s *SyncService) SyncSubjects(ctx context.Context, provider string) (int, error) {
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
	var response struct {
		Code    int    `json:"code"`
		Message string `json:"message"`
		Data    struct {
			Content []map[string]any `json:"content"`
		} `json:"data"`
	}
	if err := client.PostJSON(ctx, subjectListPath, map[string]string{"searchMode": "QUICK"}, &response); err != nil {
		return 0, err
	}
	if response.Code != 1 {
		if response.Message == "" {
			response.Message = "unknown provider error"
		}
		return 0, fmt.Errorf("provider subject sync failed: %s", response.Message)
	}

	tx, err := s.Store.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	n := 0
	for _, item := range response.Data.Content {
		project := parseProject(item, provider)
		if project.ExternalID == "" {
			continue
		}
		if project.Name == "" {
			continue
		}
		if _, err := s.Store.UpsertProject(tx, project); err != nil {
			return 0, err
		}
		n++
	}
	if err := tx.Commit(); err != nil {
		return 0, err
	}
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
