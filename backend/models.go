package backend

import "time"

// Vulnerability is a vulnerability record synchronized from a provider.
type Vulnerability struct {
	ID          int64      `json:"id"`
	ExternalID  string     `json:"external_id"`
	Provider    string     `json:"provider"`
	Title       string     `json:"title"`
	Description string     `json:"description,omitempty"`
	Severity    string     `json:"severity,omitempty"`
	CVSS        float64    `json:"cvss,omitempty"`
	PublishedAt *time.Time `json:"published_at,omitempty"`
	ModifiedAt  *time.Time `json:"modified_at,omitempty"`
	References  []string   `json:"references,omitempty"`
	Raw         any        `json:"raw,omitempty"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
}

// Component is a Java or JavaScript dependency and its available version.
type Component struct {
	ID              int64           `json:"id"`
	ExternalID      string          `json:"external_id"`
	Provider        string          `json:"provider"`
	Name            string          `json:"name"`
	Group           string          `json:"group,omitempty"`
	Ecosystem       string          `json:"ecosystem"` // java or javascript
	Version         string          `json:"version"`
	LatestVersion   string          `json:"latest_version,omitempty"`
	Description     string          `json:"description,omitempty"`
	License         string          `json:"license,omitempty"`
	Raw             any             `json:"raw,omitempty"`
	Vulnerabilities []Vulnerability `json:"vulnerabilities,omitempty"`
	ProjectCount    int             `json:"project_count"`
	CreatedAt       time.Time       `json:"created_at"`
	UpdatedAt       time.Time       `json:"updated_at"`
}

// ProjectTask is a provider task associated with a synchronized subject.
// ProjectID is the provider's projectId, while the local project relation is
// maintained by the project_tasks table.
type ProjectTask struct {
	ID            int64      `json:"id"`
	ProjectID     int64      `json:"project_id"`
	TaskID        int64      `json:"task_id"`
	CodeID        int64      `json:"code_id"`
	CodeName      string     `json:"code_name"`
	TaskBeginTime *time.Time `json:"task_begin_time,omitempty"`
	TaskEndTime   *time.Time `json:"task_end_time,omitempty"`
	TaskStatus    int        `json:"task_status"`
	Raw           any        `json:"raw,omitempty"`
}

// ComponentDependency records how a project references a component: the
// component purl, the source that introduced it, and the dependency path.
type ComponentDependency struct {
	ID        int64     `json:"id"`
	ProjectID int64     `json:"project_id"`
	PURL      string    `json:"purl"`
	Source    string    `json:"source,omitempty"`
	Path      string    `json:"path,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

// Project is an application/project and the components it uses.
type Project struct {
	ID             int64         `json:"id"`
	ExternalID     string        `json:"external_id"`
	Provider       string        `json:"provider"`
	Name           string        `json:"name"`
	Creator        string        `json:"creator,omitempty"`
	Description    string        `json:"description,omitempty"`
	Repository     string        `json:"repository,omitempty"`
	Raw            any           `json:"raw,omitempty"`
	Components     []Component   `json:"components,omitempty"`
	ComponentCount int           `json:"component_count"`
	Tasks          []ProjectTask `json:"tasks,omitempty"`
	ProjectID      int64         `json:"project_id,omitempty"`
	TaskID         int64         `json:"task_id,omitempty"`
	CodeID         int64         `json:"code_id,omitempty"`
	CodeName       string        `json:"code_name,omitempty"`
	TaskBeginTime  *time.Time    `json:"task_begin_time,omitempty"`
	TaskEndTime    *time.Time    `json:"task_end_time,omitempty"`
	TaskStatus     int           `json:"task_status,omitempty"`
	CreatedAt      time.Time     `json:"created_at"`
	UpdatedAt      time.Time     `json:"updated_at"`
}

type ProviderConfig struct {
	Name           string            `json:"name"`
	BaseURL        string            `json:"base_url"`
	Cookie         string            `json:"cookie,omitempty"`
	Auth           string            `json:"auth,omitempty"`
	Headers        map[string]string `json:"headers,omitempty"`
	VulnPath       string            `json:"vulnerabilities_path,omitempty"`
	ComponentPath  string            `json:"components_path,omitempty"`
	ProjectPath    string            `json:"projects_path,omitempty"`
	RequestMethod  string            `json:"request_method,omitempty"`
	RequestBody    map[string]any    `json:"request_body,omitempty"`
	TimeoutSeconds int               `json:"timeout_seconds,omitempty"`
	Enabled        bool              `json:"enabled"`
	UpdatedAt      time.Time         `json:"updated_at"`
}

type SyncResult struct {
	Provider        string `json:"provider"`
	Vulnerabilities int    `json:"vulnerabilities"`
	Components      int    `json:"components"`
	Projects        int    `json:"projects"`
}
