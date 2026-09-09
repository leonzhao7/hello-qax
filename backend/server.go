package backend

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type Server struct {
	Store  *Store
	Sync   *SyncService
	Logger *log.Logger
}

func NewServer(store *Store) *Server {
	return &Server{Store: store, Sync: NewSyncService(store), Logger: log.Default()}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/health", s.health)
	mux.HandleFunc("/api/config", s.config)
	mux.HandleFunc("/api/config/test", s.testConfig)
	mux.HandleFunc("/api/providers", s.providers)
	mux.HandleFunc("/api/providers/", s.provider)
	mux.HandleFunc("/api/sync", s.syncAll)
	mux.HandleFunc("/api/sync/", s.syncResource)
	mux.HandleFunc("/api/sync/subjects/logs", s.syncSubjectsLogs)
	mux.HandleFunc("/api/vulnerabilities", s.vulnerabilities)
	mux.HandleFunc("/api/vulnerabilities/", s.vulnerability)
	mux.HandleFunc("/api/components", s.components)
	mux.HandleFunc("/api/components/", s.component)
	mux.HandleFunc("/api/projects", s.projects)
	mux.HandleFunc("/api/projects/", s.projectOrSub)
	mux.Handle("/", frontendHandler())
	return cors(mux)
}

func (s *Server) syncSubjectsLogs(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, http.StatusMethodNotAllowed, errors.New("method not allowed"))
		return
	}
	_ = http.NewResponseController(w).SetWriteDeadline(time.Time{})
	w.Header().Set("Content-Type", "application/x-ndjson; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	encoder := json.NewEncoder(w)
	flush := func() {
		if f, ok := w.(http.Flusher); ok {
			f.Flush()
		}
	}
	writeEvent := func(event SyncLog) {
		_ = encoder.Encode(event)
		flush()
	}
	count, err := s.Sync.SyncSubjectsWithLog(r.Context(), DefaultProviderName, writeEvent)
	if err != nil {
		writeEvent(SyncLog{Kind: "error", Level: "error", Message: err.Error(), Timestamp: time.Now().UTC()})
		return
	}
	writeEvent(SyncLog{Kind: "result", Level: "success", Count: count, Message: "应用同步完成", Timestamp: time.Now().UTC()})
}
func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Cookie")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func writeError(w http.ResponseWriter, status int, err error) {
	writeJSON(w, status, map[string]any{"error": err.Error()})
}
func decodeJSON(r *http.Request, v any) error {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(v)
}
func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	if err := s.Store.DB.PingContext(r.Context()); err != nil {
		writeError(w, 503, err)
		return
	}
	writeJSON(w, 200, map[string]any{"status": "ok", "time": time.Now().UTC()})
}

type configPayload struct {
	BaseURL   string            `json:"base_url"`
	Headers   map[string]string `json:"headers"`
	UpdatedAt *time.Time        `json:"updated_at,omitempty"`
}

func (s *Server) config(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		cfg, err := s.Store.GetProvider(DefaultProviderName)
		if err != nil {
			writeError(w, 500, err)
			return
		}
		var updatedAt *time.Time
		if !cfg.UpdatedAt.IsZero() {
			updatedAt = &cfg.UpdatedAt
		}
		writeJSON(w, 200, configPayload{BaseURL: cfg.BaseURL, Headers: cfg.Headers, UpdatedAt: updatedAt})
	case http.MethodPut, http.MethodPost:
		var payload configPayload
		if err := decodeJSON(r, &payload); err != nil {
			writeError(w, 400, err)
			return
		}
		cfg := defaultProviderConfig(DefaultProviderName)
		cfg.BaseURL, cfg.Headers, cfg.Enabled = payload.BaseURL, payload.Headers, true
		if err := s.Store.SaveProvider(cfg); err != nil {
			writeError(w, 400, err)
			return
		}
		saved, err := s.Store.GetProvider(DefaultProviderName)
		if err != nil {
			writeError(w, 500, err)
			return
		}
		writeJSON(w, 200, configPayload{BaseURL: saved.BaseURL, Headers: saved.Headers, UpdatedAt: &saved.UpdatedAt})
	default:
		writeError(w, 405, errors.New("method not allowed"))
	}
}

func (s *Server) testConfig(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	var payload configPayload
	if err := decodeJSON(r, &payload); err != nil {
		writeError(w, 400, err)
		return
	}
	cfg := defaultProviderConfig(DefaultProviderName)
	cfg.BaseURL, cfg.Headers = payload.BaseURL, payload.Headers
	if err := validateProviderConfig(cfg); err != nil {
		writeError(w, 400, err)
		return
	}
	var raw json.RawMessage
	if err := fetchProviderJSON(r.Context(), NewHTTPClient(cfg), cfg, cfg.VulnPath, &raw); err != nil {
		writeError(w, 502, err)
		return
	}
	writeJSON(w, 200, map[string]any{"status": "ok"})
}

func (s *Server) providers(w http.ResponseWriter, r *http.Request) {
	switch r.Method {
	case http.MethodGet:
		out, err := s.Store.ListProviders()
		if err != nil {
			writeError(w, 500, err)
			return
		}
		writeJSON(w, 200, out)
	case http.MethodPost, http.MethodPut:
		var c ProviderConfig
		if err := decodeJSON(r, &c); err != nil {
			writeError(w, 400, err)
			return
		}
		c.Name = DefaultProviderName
		if err := s.Store.SaveProvider(c); err != nil {
			writeError(w, 500, err)
			return
		}
		writeJSON(w, 200, c)
	default:
		writeError(w, 405, errors.New("method not allowed"))
	}
}
func (s *Server) provider(w http.ResponseWriter, r *http.Request) {
	name := DefaultProviderName
	if name == "" {
		s.providers(w, r)
		return
	}
	switch r.Method {
	case http.MethodGet:
		c, err := s.Store.GetProvider(name)
		if err != nil {
			writeError(w, 500, err)
			return
		}
		writeJSON(w, 200, c)
	case http.MethodPost, http.MethodPut:
		var c ProviderConfig
		if err := decodeJSON(r, &c); err != nil {
			writeError(w, 400, err)
			return
		}
		c.Name = DefaultProviderName
		if err := s.Store.SaveProvider(c); err != nil {
			writeError(w, 500, err)
			return
		}
		writeJSON(w, 200, c)
	default:
		writeError(w, 405, errors.New("method not allowed"))
	}
}

type syncRequest struct {
	Provider  string   `json:"provider"`
	Resources []string `json:"resources"`
}

func (s *Server) syncAll(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	var req syncRequest
	_ = decodeJSON(r, &req)
	req.Provider = DefaultProviderName
	if len(req.Resources) == 0 {
		req.Resources = []string{"vulnerabilities", "components", "projects"}
	}
	result := SyncResult{Provider: req.Provider}
	for _, resource := range req.Resources {
		var n int
		var err error
		switch strings.ToLower(resource) {
		case "vulnerabilities", "vulnerability", "vulns":
			n, err = s.Sync.SyncVulnerabilities(r.Context(), req.Provider)
			result.Vulnerabilities = n
		case "components", "component":
			n, err = s.Sync.SyncComponents(r.Context(), req.Provider)
			result.Components = n
		case "projects", "project":
			n, err = s.Sync.SyncProjects(r.Context(), req.Provider)
			result.Projects = n
		case "subjects", "subject", "applications", "application":
			n, err = s.Sync.SyncSubjects(r.Context(), req.Provider)
			result.Projects = n
		default:
			writeError(w, 400, errors.New("unknown resource: "+resource))
			return
		}
		if err != nil {
			writeError(w, 502, err)
			return
		}
	}
	writeJSON(w, 200, result)
}
func (s *Server) syncResource(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	resource := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/sync/"), "/")
	provider := DefaultProviderName
	var n int
	var err error
	switch strings.ToLower(resource) {
	case "vulnerabilities", "vulnerability", "vulns":
		n, err = s.Sync.SyncVulnerabilities(r.Context(), provider)
	case "components", "component":
		n, err = s.Sync.SyncComponents(r.Context(), provider)
	case "projects", "project":
		n, err = s.Sync.SyncProjects(r.Context(), provider)
	case "subjects", "subject", "applications", "application":
		n, err = s.Sync.SyncSubjects(r.Context(), provider)
	case "all":
		var result SyncResult
		result, err = s.Sync.SyncAll(r.Context(), provider)
		if err == nil {
			writeJSON(w, 200, result)
			return
		}
	default:
		writeError(w, 400, errors.New("unknown resource: "+resource))
		return
	}
	if err != nil {
		writeError(w, 502, err)
		return
	}
	writeJSON(w, 200, map[string]any{"provider": provider, "resource": resource, "count": n})
}

func (s *Server) vulnerabilities(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	p, err := s.Store.SearchVulnerabilities(r.URL.Query())
	if err != nil {
		writeError(w, 500, err)
		return
	}
	writeJSON(w, 200, p)
}
func parseID(path, prefix string) (int64, error) {
	v := strings.Trim(strings.TrimPrefix(path, prefix), "/")
	return strconv.ParseInt(v, 10, 64)
}
func (s *Server) vulnerability(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	id, err := parseID(r.URL.Path, "/api/vulnerabilities/")
	if err != nil {
		writeError(w, 400, errors.New("invalid id"))
		return
	}
	v, err := s.Store.GetVulnerability(id)
	if errors.Is(err, sql.ErrNoRows) {
		writeError(w, 404, errors.New("not found"))
		return
	}
	if err != nil {
		writeError(w, 500, err)
		return
	}
	writeJSON(w, 200, v)
}
func (s *Server) components(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	p, err := s.Store.SearchComponents(r.URL.Query())
	if err != nil {
		writeError(w, 500, err)
		return
	}
	if view := strings.ToLower(r.URL.Query().Get("view")); view == "summary" || view == "compact" {
		if items, ok := p.Items.([]Component); ok {
			summary := make([]map[string]any, 0, len(items))
			for _, c := range items {
				summary = append(summary, map[string]any{"id": c.ID, "external_id": c.ExternalID, "provider": c.Provider, "name": c.Name, "group": c.Group, "ecosystem": c.Ecosystem, "version": c.Version, "latest_version": c.LatestVersion, "description": c.Description, "license": c.License, "project_count": c.ProjectCount, "vulnerability_count": len(c.Vulnerabilities), "updated_at": c.UpdatedAt})
			}
			p.Items = summary
		}
	}
	writeJSON(w, 200, p)
}
func (s *Server) component(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	id, err := parseID(r.URL.Path, "/api/components/")
	if err != nil {
		writeError(w, 400, errors.New("invalid id"))
		return
	}
	c, err := s.Store.GetComponent(id)
	if err != nil {
		if strings.Contains(err.Error(), "not found") {
			writeError(w, 404, err)
		} else {
			writeError(w, 500, err)
		}
		return
	}
	writeJSON(w, 200, c)
}
func (s *Server) projects(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	p, err := s.Store.SearchProjects(r.URL.Query())
	if err != nil {
		writeError(w, 500, err)
		return
	}
	if view := strings.ToLower(r.URL.Query().Get("view")); view == "summary" || view == "compact" {
		if items, ok := p.Items.([]Project); ok {
			summary := make([]map[string]any, 0, len(items))
			for _, project := range items {
				summary = append(summary, map[string]any{
					"id": project.ID, "external_id": project.ExternalID, "provider": project.Provider,
					"name": project.Name, "creator": project.Creator, "created_at": project.CreatedAt,
					"updated_at": project.UpdatedAt, "repository": project.Repository,
					"component_count": project.ComponentCount, "project_id": project.ProjectID,
					"task_id": project.TaskID, "code_id": project.CodeID, "code_name": project.CodeName,
					"task_begin_time": project.TaskBeginTime, "task_end_time": project.TaskEndTime,
					"task_status": project.TaskStatus,
				})
			}
			p.Items = summary
		}
	}
	writeJSON(w, 200, p)
}

// projectOrSub routes /api/projects/{id} and /api/projects/{id}/dependencies.
func (s *Server) projectOrSub(w http.ResponseWriter, r *http.Request) {
	rest := strings.Trim(strings.TrimPrefix(r.URL.Path, "/api/projects/"), "/")
	idStr, sub, ok := strings.Cut(rest, "/")
	if !ok {
		s.project(w, r)
		return
	}
	if strings.ToLower(sub) != "dependencies" {
		writeError(w, 404, errors.New("not found"))
		return
	}
	s.projectDependencies(w, r, idStr)
}

func (s *Server) projectDependencies(w http.ResponseWriter, r *http.Request, idStr string) {
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	id, err := strconv.ParseInt(idStr, 10, 64)
	if err != nil {
		writeError(w, 400, errors.New("invalid id"))
		return
	}
	deps, err := s.Store.ProjectDependencies(id)
	if err != nil {
		writeError(w, 500, err)
		return
	}
	writeJSON(w, 200, deps)
}

func (s *Server) project(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r.URL.Path, "/api/projects/")
	if err != nil {
		writeError(w, 400, errors.New("invalid id"))
		return
	}
	if r.Method == http.MethodDelete {
		deleted, err := s.Store.DeleteProject(id)
		if err != nil {
			writeError(w, 500, err)
			return
		}
		if !deleted {
			writeError(w, 404, errors.New("not found"))
			return
		}
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodGet {
		writeError(w, 405, errors.New("method not allowed"))
		return
	}
	p, err := s.Store.GetProject(id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			writeError(w, 404, errors.New("not found"))
			return
		}
		writeError(w, 500, err)
		return
	}
	writeJSON(w, 200, p)
}
