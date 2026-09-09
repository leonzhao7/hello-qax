package backend

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS vulnerabilities (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 external_id TEXT NOT NULL,
 provider TEXT NOT NULL,
 title TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 severity TEXT NOT NULL DEFAULT '',
 cvss REAL NOT NULL DEFAULT 0,
 published_at TEXT,
 modified_at TEXT,
 references_json TEXT NOT NULL DEFAULT '[]',
 raw_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(provider, external_id)
);
CREATE TABLE IF NOT EXISTS components (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 external_id TEXT NOT NULL,
 provider TEXT NOT NULL,
 name TEXT NOT NULL,
 group_name TEXT NOT NULL DEFAULT '',
 ecosystem TEXT NOT NULL,
 version TEXT NOT NULL,
 latest_version TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL DEFAULT '',
 license TEXT NOT NULL DEFAULT '',
 raw_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(provider, external_id, version)
);
CREATE TABLE IF NOT EXISTS component_vulnerabilities (
 component_id INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
 vulnerability_id INTEGER NOT NULL REFERENCES vulnerabilities(id) ON DELETE CASCADE,
 PRIMARY KEY(component_id, vulnerability_id)
);
CREATE TABLE IF NOT EXISTS projects (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 external_id TEXT NOT NULL,
 provider TEXT NOT NULL,
 name TEXT NOT NULL,
 creator TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL DEFAULT '',
 repository TEXT NOT NULL DEFAULT '',
 raw_json TEXT NOT NULL DEFAULT '{}',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 UNIQUE(provider, external_id)
);
CREATE TABLE IF NOT EXISTS project_tasks (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 remote_project_id INTEGER NOT NULL DEFAULT 0,
 task_id INTEGER NOT NULL DEFAULT 0,
 code_id INTEGER NOT NULL DEFAULT 0,
 code_name TEXT NOT NULL DEFAULT '',
 task_begin_time TEXT,
 task_end_time TEXT,
 task_status INTEGER NOT NULL DEFAULT 0,
 raw_json TEXT NOT NULL DEFAULT '{}',
 list_order INTEGER NOT NULL DEFAULT 0,
 UNIQUE(project_id, task_id)
);
CREATE TABLE IF NOT EXISTS project_components (
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 component_id INTEGER NOT NULL REFERENCES components(id) ON DELETE CASCADE,
 PRIMARY KEY(project_id, component_id)
);
CREATE TABLE IF NOT EXISTS project_component_dependencies (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 purl TEXT NOT NULL,
 source TEXT NOT NULL DEFAULT '',
 path TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 UNIQUE(project_id, purl, path)
);
CREATE TABLE IF NOT EXISTS provider_configs (
 name TEXT PRIMARY KEY,
 base_url TEXT NOT NULL,
 cookie TEXT NOT NULL DEFAULT '',
 auth TEXT NOT NULL DEFAULT '',
 headers_json TEXT NOT NULL DEFAULT '{}',
 vulnerabilities_path TEXT NOT NULL DEFAULT '/api/vulnerabilities',
 components_path TEXT NOT NULL DEFAULT '/api/components',
 projects_path TEXT NOT NULL DEFAULT '/api/projects',
	request_method TEXT NOT NULL DEFAULT 'GET',
	request_body_json TEXT NOT NULL DEFAULT '{}',
	timeout_seconds INTEGER NOT NULL DEFAULT 30,
 enabled INTEGER NOT NULL DEFAULT 1,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vuln_severity ON vulnerabilities(severity);
CREATE INDEX IF NOT EXISTS idx_component_name ON components(name);
CREATE INDEX IF NOT EXISTS idx_component_ecosystem ON components(ecosystem);
CREATE INDEX IF NOT EXISTS idx_project_name ON projects(name);
CREATE INDEX IF NOT EXISTS idx_project_tasks_project ON project_tasks(project_id, list_order);
`

type Store struct{ DB *sql.DB }

func OpenStore(path string) (*Store, error) {
	if strings.TrimSpace(path) == "" {
		path = "security.db"
	}
	db, err := sql.Open("sqlite3", path)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec(schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("initialize schema: %w", err)
	}
	// Keep existing installations forward-compatible when new provider options
	// are introduced.
	for _, stmt := range []string{
		`ALTER TABLE provider_configs ADD COLUMN request_method TEXT NOT NULL DEFAULT 'GET'`,
		`ALTER TABLE provider_configs ADD COLUMN request_body_json TEXT NOT NULL DEFAULT '{}'`,
		`ALTER TABLE provider_configs ADD COLUMN timeout_seconds INTEGER NOT NULL DEFAULT 30`,
		`ALTER TABLE projects ADD COLUMN creator TEXT NOT NULL DEFAULT ''`,
	} {
		if _, e := db.Exec(stmt); e != nil && !strings.Contains(strings.ToLower(e.Error()), "duplicate column") {
			db.Close()
			return nil, fmt.Errorf("migrate schema: %w", e)
		}
	}
	return &Store{DB: db}, nil
}
func (s *Store) Close() error { return s.DB.Close() }

func encode(v any) string { b, _ := json.Marshal(v); return string(b) }
func parseTime(v string) *time.Time {
	if v == "" {
		return nil
	}
	if t, err := time.Parse(time.RFC3339, v); err == nil {
		return &t
	}
	local := time.FixedZone("Asia/Shanghai", 8*60*60)
	for _, layout := range []string{"2006-01-02 15:04:05", "2006-0102 15:04:05", "2006-01-02"} {
		if t, err := time.ParseInLocation(layout, v, local); err == nil {
			return &t
		}
	}
	return nil
}
func timeValue(v *time.Time) any {
	if v == nil {
		return nil
	}
	return v.UTC().Format(time.RFC3339)
}

func (s *Store) UpsertVulnerability(tx *sql.Tx, v Vulnerability) (int64, error) {
	now := time.Now().UTC()
	if v.CreatedAt.IsZero() {
		v.CreatedAt = now
	}
	if v.UpdatedAt.IsZero() {
		v.UpdatedAt = now
	}
	refs := encode(v.References)
	raw := encode(v.Raw)
	_, err := tx.Exec(`INSERT INTO vulnerabilities(external_id,provider,title,description,severity,cvss,published_at,modified_at,references_json,raw_json,created_at,updated_at)
VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(provider,external_id) DO UPDATE SET title=COALESCE(NULLIF(excluded.title,''),vulnerabilities.title),description=COALESCE(NULLIF(excluded.description,''),vulnerabilities.description),severity=COALESCE(NULLIF(excluded.severity,''),vulnerabilities.severity),cvss=CASE WHEN excluded.cvss>0 THEN excluded.cvss ELSE vulnerabilities.cvss END,published_at=COALESCE(excluded.published_at,vulnerabilities.published_at),modified_at=COALESCE(excluded.modified_at,vulnerabilities.modified_at),references_json=CASE WHEN excluded.references_json<>'[]' THEN excluded.references_json ELSE vulnerabilities.references_json END,raw_json=CASE WHEN excluded.raw_json<>'{}' THEN excluded.raw_json ELSE vulnerabilities.raw_json END,updated_at=excluded.updated_at`, v.ExternalID, v.Provider, v.Title, v.Description, v.Severity, v.CVSS, timeValue(v.PublishedAt), timeValue(v.ModifiedAt), refs, raw, v.CreatedAt.UTC().Format(time.RFC3339), v.UpdatedAt.UTC().Format(time.RFC3339))
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRow(`SELECT id FROM vulnerabilities WHERE provider=? AND external_id=?`, v.Provider, v.ExternalID).Scan(&id)
	return id, err
}

func (s *Store) UpsertComponent(tx *sql.Tx, c Component) (int64, error) {
	now := time.Now().UTC()
	if c.CreatedAt.IsZero() {
		c.CreatedAt = now
	}
	if c.UpdatedAt.IsZero() {
		c.UpdatedAt = now
	}
	_, err := tx.Exec(`INSERT INTO components(external_id,provider,name,group_name,ecosystem,version,latest_version,description,license,raw_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(provider,external_id,version) DO UPDATE SET name=COALESCE(NULLIF(excluded.name,''),components.name),group_name=COALESCE(NULLIF(excluded.group_name,''),components.group_name),ecosystem=COALESCE(NULLIF(excluded.ecosystem,''),components.ecosystem),latest_version=COALESCE(NULLIF(excluded.latest_version,''),components.latest_version),description=COALESCE(NULLIF(excluded.description,''),components.description),license=COALESCE(NULLIF(excluded.license,''),components.license),raw_json=CASE WHEN excluded.raw_json<>'{}' THEN excluded.raw_json ELSE components.raw_json END,updated_at=excluded.updated_at`, c.ExternalID, c.Provider, c.Name, c.Group, c.Ecosystem, c.Version, c.LatestVersion, c.Description, c.License, encode(c.Raw), c.CreatedAt.UTC().Format(time.RFC3339), c.UpdatedAt.UTC().Format(time.RFC3339))
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRow(`SELECT id FROM components WHERE provider=? AND external_id=? AND version=?`, c.Provider, c.ExternalID, c.Version).Scan(&id)
	return id, err
}

func (s *Store) UpsertProject(tx *sql.Tx, p Project) (int64, error) {
	now := time.Now().UTC()
	hasCreatedAt := !p.CreatedAt.IsZero()
	if p.CreatedAt.IsZero() {
		p.CreatedAt = now
	}
	if p.UpdatedAt.IsZero() {
		p.UpdatedAt = now
	}
	_, err := tx.Exec(`INSERT INTO projects(external_id,provider,name,creator,description,repository,raw_json,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(provider,external_id) DO UPDATE SET name=excluded.name,creator=CASE WHEN excluded.creator<>'' THEN excluded.creator ELSE projects.creator END,description=excluded.description,repository=excluded.repository,raw_json=excluded.raw_json,created_at=CASE WHEN ? THEN excluded.created_at ELSE projects.created_at END,updated_at=excluded.updated_at`, p.ExternalID, p.Provider, p.Name, p.Creator, p.Description, p.Repository, encode(p.Raw), p.CreatedAt.UTC().Format(time.RFC3339), p.UpdatedAt.UTC().Format(time.RFC3339), hasCreatedAt)
	if err != nil {
		return 0, err
	}
	var id int64
	err = tx.QueryRow(`SELECT id FROM projects WHERE provider=? AND external_id=?`, p.Provider, p.ExternalID).Scan(&id)
	return id, err
}

func (s *Store) ReplaceProjectTasks(tx *sql.Tx, projectID int64, tasks []ProjectTask) error {
	if _, err := tx.Exec(`DELETE FROM project_tasks WHERE project_id=?`, projectID); err != nil {
		return err
	}
	for i, task := range tasks {
		if _, err := tx.Exec(`INSERT INTO project_tasks(project_id,remote_project_id,task_id,code_id,code_name,task_begin_time,task_end_time,task_status,raw_json,list_order) VALUES(?,?,?,?,?,?,?,?,?,?)`,
			projectID, task.ProjectID, task.TaskID, task.CodeID, task.CodeName, timeValue(task.TaskBeginTime), timeValue(task.TaskEndTime), task.TaskStatus, encode(task.Raw), i); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) ReplaceProjectDependencies(tx *sql.Tx, projectID int64, dependencies []ComponentDependency) error {
	if _, err := tx.Exec(`DELETE FROM project_component_dependencies WHERE project_id=?`, projectID); err != nil {
		return err
	}
	now := time.Now().UTC().Format(time.RFC3339)
	for _, dep := range dependencies {
		// A provider can return the same dependency from both the file list and
		// dependency tree. The table key is intentionally unique, so make the
		// replacement idempotent instead of failing the whole sync.
		if _, err := tx.Exec(`INSERT OR IGNORE INTO project_component_dependencies(project_id,purl,source,path,created_at) VALUES(?,?,?,?,?)`,
			projectID, dep.PURL, dep.Source, dep.Path, now); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) DeleteProject(id int64) (bool, error) {
	result, err := s.DB.Exec(`DELETE FROM projects WHERE id=?`, id)
	if err != nil {
		return false, err
	}
	count, err := result.RowsAffected()
	return count > 0, err
}
