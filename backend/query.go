package backend

import (
	"database/sql"
	"encoding/json"
	"net/url"
	"strconv"
	"strings"
)

type Page struct {
	Items  any `json:"items"`
	Total  int `json:"total"`
	Limit  int `json:"limit"`
	Offset int `json:"offset"`
}

func pageValues(q url.Values) (int, int) {
	limit, _ := strconv.Atoi(q.Get("limit"))
	offset, _ := strconv.Atoi(q.Get("offset"))
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	if offset < 0 {
		offset = 0
	}
	return limit, offset
}

func (s *Store) SearchVulnerabilities(q url.Values) (Page, error) {
	where := []string{"1=1"}
	args := []any{}
	if x := q.Get("q"); x != "" {
		where = append(where, "(v.title LIKE ? OR v.external_id LIKE ? OR v.description LIKE ?)")
		like := "%" + x + "%"
		args = append(args, like, like, like)
	}
	if x := q.Get("severity"); x != "" {
		where = append(where, "v.severity=?")
		args = append(args, strings.ToLower(x))
	}
	if x := q.Get("provider"); x != "" {
		where = append(where, "v.provider=?")
		args = append(args, x)
	}
	return s.queryVulns(strings.Join(where, " AND "), args, q)
}
func (s *Store) queryVulns(where string, args []any, q url.Values) (Page, error) {
	var p Page
	p.Limit, p.Offset = pageValues(q)
	if err := s.DB.QueryRow("SELECT COUNT(*) FROM vulnerabilities v WHERE "+where, args...).Scan(&p.Total); err != nil {
		return p, err
	}
	args = append(args, p.Limit, p.Offset)
	rows, err := s.DB.Query("SELECT v.id,v.external_id,v.provider,v.title,v.description,v.severity,v.cvss,v.published_at,v.modified_at,v.references_json,v.raw_json,v.created_at,v.updated_at FROM vulnerabilities v WHERE "+where+" ORDER BY v.updated_at DESC LIMIT ? OFFSET ?", args...)
	if err != nil {
		return p, err
	}
	defer rows.Close()
	out := []Vulnerability{}
	for rows.Next() {
		var v Vulnerability
		var pub, mod, refs, raw, created, updated sql.NullString
		if err := rows.Scan(&v.ID, &v.ExternalID, &v.Provider, &v.Title, &v.Description, &v.Severity, &v.CVSS, &pub, &mod, &refs, &raw, &created, &updated); err != nil {
			return p, err
		}
		v.PublishedAt = parseTime(pub.String)
		v.ModifiedAt = parseTime(mod.String)
		_ = json.Unmarshal([]byte(refs.String), &v.References)
		_ = json.Unmarshal([]byte(raw.String), &v.Raw)
		v.CreatedAt = *parseTime(created.String)
		v.UpdatedAt = *parseTime(updated.String)
		out = append(out, v)
	}
	p.Items = out
	return p, rows.Err()
}

func (s *Store) SearchComponents(q url.Values) (Page, error) {
	where := []string{"1=1"}
	args := []any{}
	if x := q.Get("q"); x != "" {
		where = append(where, "(c.name LIKE ? OR c.group_name LIKE ? OR c.external_id LIKE ?)")
		like := "%" + x + "%"
		args = append(args, like, like, like)
	}
	if x := q.Get("name"); x != "" {
		where = append(where, "c.name LIKE ?")
		args = append(args, "%"+x+"%")
	}
	if x := q.Get("ecosystem"); x != "" {
		where = append(where, "c.ecosystem=?")
		args = append(args, strings.ToLower(x))
	}
	if x := q.Get("type"); x != "" {
		where = append(where, "c.ecosystem=?")
		args = append(args, strings.ToLower(x))
	}
	if x := q.Get("version"); x != "" {
		where = append(where, "c.version=?")
		args = append(args, x)
	}
	if x := q.Get("provider"); x != "" {
		where = append(where, "c.provider=?")
		args = append(args, x)
	}
	if x := strings.ToLower(q.Get("project_linked")); x == "true" || x == "1" {
		where = append(where, "EXISTS (SELECT 1 FROM project_components pc WHERE pc.component_id=c.id)")
	}
	if x := q.Get("vulnerability_id"); x != "" {
		where = append(where, "EXISTS (SELECT 1 FROM component_vulnerabilities cv WHERE cv.component_id=c.id AND cv.vulnerability_id=?)")
		args = append(args, x)
	}
	var p Page
	p.Limit, p.Offset = pageValues(q)
	if err := s.DB.QueryRow("SELECT COUNT(*) FROM components c WHERE "+strings.Join(where, " AND "), args...).Scan(&p.Total); err != nil {
		return p, err
	}
	a := append(args, p.Limit, p.Offset)
	rows, err := s.DB.Query("SELECT c.id,c.external_id,c.provider,c.name,c.group_name,c.ecosystem,c.version,c.latest_version,c.description,c.license,c.raw_json,c.created_at,c.updated_at FROM components c WHERE "+strings.Join(where, " AND ")+" ORDER BY c.name,c.version LIMIT ? OFFSET ?", a...)
	if err != nil {
		return p, err
	}
	out := []Component{}
	for rows.Next() {
		var c Component
		var raw, created, updated string
		if err := rows.Scan(&c.ID, &c.ExternalID, &c.Provider, &c.Name, &c.Group, &c.Ecosystem, &c.Version, &c.LatestVersion, &c.Description, &c.License, &raw, &created, &updated); err != nil {
			return p, err
		}
		_ = json.Unmarshal([]byte(raw), &c.Raw)
		if t := parseTime(created); t != nil {
			c.CreatedAt = *t
		}
		if t := parseTime(updated); t != nil {
			c.UpdatedAt = *t
		}
		out = append(out, c)
	}
	if err := rows.Close(); err != nil {
		return p, err
	}
	for i := range out {
		vulns, err := s.componentVulnerabilities(out[i].ID)
		if err != nil {
			return p, err
		}
		out[i].Vulnerabilities = vulns
		if err := s.DB.QueryRow(`SELECT COUNT(*) FROM project_components WHERE component_id=?`, out[i].ID).Scan(&out[i].ProjectCount); err != nil {
			return p, err
		}
	}
	p.Items = out
	return p, nil
}
func (s *Store) componentVulnerabilities(id int64) ([]Vulnerability, error) {
	rows, err := s.DB.Query(`SELECT v.id,v.external_id,v.provider,v.title,v.description,v.severity,v.cvss,v.published_at,v.modified_at,v.references_json,v.raw_json,v.created_at,v.updated_at FROM vulnerabilities v JOIN component_vulnerabilities cv ON cv.vulnerability_id=v.id WHERE cv.component_id=? ORDER BY v.severity,v.external_id`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Vulnerability{}
	for rows.Next() {
		var v Vulnerability
		var pub, mod, refs, raw, created, updated sql.NullString
		if err := rows.Scan(&v.ID, &v.ExternalID, &v.Provider, &v.Title, &v.Description, &v.Severity, &v.CVSS, &pub, &mod, &refs, &raw, &created, &updated); err != nil {
			return nil, err
		}
		v.PublishedAt = parseTime(pub.String)
		v.ModifiedAt = parseTime(mod.String)
		_ = json.Unmarshal([]byte(refs.String), &v.References)
		_ = json.Unmarshal([]byte(raw.String), &v.Raw)
		if t := parseTime(created.String); t != nil {
			v.CreatedAt = *t
		}
		if t := parseTime(updated.String); t != nil {
			v.UpdatedAt = *t
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *Store) SearchProjects(q url.Values) (Page, error) {
	where := []string{"1=1"}
	args := []any{}
	if x := q.Get("q"); x != "" {
		where = append(where, "(p.name LIKE ? OR p.external_id LIKE ? OR p.description LIKE ?)")
		like := "%" + x + "%"
		args = append(args, like, like, like)
	}
	if x := q.Get("name"); x != "" {
		where = append(where, "p.name LIKE ?")
		args = append(args, "%"+x+"%")
	}
	if x := q.Get("provider"); x != "" {
		where = append(where, "p.provider=?")
		args = append(args, x)
	}
	if x := q.Get("component"); x != "" {
		where = append(where, "EXISTS (SELECT 1 FROM project_components pc JOIN components c ON c.id=pc.component_id WHERE pc.project_id=p.id AND (c.name LIKE ? OR c.external_id LIKE ?))")
		like := "%" + x + "%"
		args = append(args, like, like)
	}
	var p Page
	p.Limit, p.Offset = pageValues(q)
	base := "SELECT COUNT(*) FROM projects p WHERE " + strings.Join(where, " AND ")
	if err := s.DB.QueryRow(base, args...).Scan(&p.Total); err != nil {
		return p, err
	}
	a := append(args, p.Limit, p.Offset)
	rows, err := s.DB.Query("SELECT p.id,p.external_id,p.provider,p.name,p.creator,p.description,p.repository,p.raw_json,p.created_at,p.updated_at FROM projects p WHERE "+strings.Join(where, " AND ")+" ORDER BY p.created_at DESC,p.id DESC LIMIT ? OFFSET ?", a...)
	if err != nil {
		return p, err
	}
	out := []Project{}
	for rows.Next() {
		var pjt Project
		var raw, created, updated string
		if err := rows.Scan(&pjt.ID, &pjt.ExternalID, &pjt.Provider, &pjt.Name, &pjt.Creator, &pjt.Description, &pjt.Repository, &raw, &created, &updated); err != nil {
			return p, err
		}
		_ = json.Unmarshal([]byte(raw), &pjt.Raw)
		if t := parseTime(created); t != nil {
			pjt.CreatedAt = *t
		}
		if t := parseTime(updated); t != nil {
			pjt.UpdatedAt = *t
		}
		out = append(out, pjt)
	}
	if err := rows.Close(); err != nil {
		return p, err
	}
	for i := range out {
		comps, err := s.projectComponents(out[i].ID)
		if err != nil {
			return p, err
		}
		out[i].Components = comps
		out[i].ComponentCount = len(comps)
		tasks, err := s.projectTasks(out[i].ID)
		if err != nil {
			return p, err
		}
		setProjectTasks(&out[i], tasks)
	}
	p.Items = out
	return p, nil
}
func (s *Store) projectComponents(id int64) ([]Component, error) {
	rows, err := s.DB.Query(`SELECT c.id,c.external_id,c.provider,c.name,c.group_name,c.ecosystem,c.version,c.latest_version,c.description,c.license,c.raw_json,c.created_at,c.updated_at FROM components c JOIN project_components pc ON pc.component_id=c.id WHERE pc.project_id=? ORDER BY c.name,c.version`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []Component{}
	for rows.Next() {
		var c Component
		var raw, created, updated string
		if err := rows.Scan(&c.ID, &c.ExternalID, &c.Provider, &c.Name, &c.Group, &c.Ecosystem, &c.Version, &c.LatestVersion, &c.Description, &c.License, &raw, &created, &updated); err != nil {
			return nil, err
		}
		_ = json.Unmarshal([]byte(raw), &c.Raw)
		if t := parseTime(created); t != nil {
			c.CreatedAt = *t
		}
		if t := parseTime(updated); t != nil {
			c.UpdatedAt = *t
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

func (s *Store) projectTasks(id int64) ([]ProjectTask, error) {
	rows, err := s.DB.Query(`SELECT id,remote_project_id,task_id,code_id,code_name,task_begin_time,task_end_time,task_status,raw_json FROM project_tasks WHERE project_id=? ORDER BY list_order,id`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ProjectTask{}
	for rows.Next() {
		var task ProjectTask
		var begin, end sql.NullString
		var raw string
		if err := rows.Scan(&task.ID, &task.ProjectID, &task.TaskID, &task.CodeID, &task.CodeName, &begin, &end, &task.TaskStatus, &raw); err != nil {
			return nil, err
		}
		task.TaskBeginTime = parseTime(begin.String)
		task.TaskEndTime = parseTime(end.String)
		_ = json.Unmarshal([]byte(raw), &task.Raw)
		out = append(out, task)
	}
	return out, rows.Err()
}

func (s *Store) ProjectDependencies(id int64) ([]ComponentDependency, error) {
	rows, err := s.DB.Query(`SELECT id,project_id,purl,source,path,created_at FROM project_component_dependencies WHERE project_id=? ORDER BY path,purl,id`, id)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ComponentDependency{}
	for rows.Next() {
		var dep ComponentDependency
		var source, path, created sql.NullString
		if err := rows.Scan(&dep.ID, &dep.ProjectID, &dep.PURL, &source, &path, &created); err != nil {
			return nil, err
		}
		dep.Source = source.String
		dep.Path = path.String
		if t := parseTime(created.String); t != nil {
			dep.CreatedAt = *t
		}
		out = append(out, dep)
	}
	return out, rows.Err()
}

func setProjectTasks(project *Project, tasks []ProjectTask) {
	project.Tasks = tasks
	if len(tasks) == 0 {
		return
	}
	latest := tasks[0]
	project.ProjectID = latest.ProjectID
	project.TaskID = latest.TaskID
	project.CodeID = latest.CodeID
	project.CodeName = latest.CodeName
	project.TaskBeginTime = latest.TaskBeginTime
	project.TaskEndTime = latest.TaskEndTime
	project.TaskStatus = latest.TaskStatus
}

func (s *Store) GetVulnerability(id int64) (Vulnerability, error) {
	var v Vulnerability
	var pub, mod, refs, raw, created, updated sql.NullString
	err := s.DB.QueryRow(`SELECT id,external_id,provider,title,description,severity,cvss,published_at,modified_at,references_json,raw_json,created_at,updated_at FROM vulnerabilities WHERE id=?`, id).Scan(&v.ID, &v.ExternalID, &v.Provider, &v.Title, &v.Description, &v.Severity, &v.CVSS, &pub, &mod, &refs, &raw, &created, &updated)
	if err != nil {
		return v, err
	}
	v.PublishedAt = parseTime(pub.String)
	v.ModifiedAt = parseTime(mod.String)
	_ = json.Unmarshal([]byte(refs.String), &v.References)
	_ = json.Unmarshal([]byte(raw.String), &v.Raw)
	if t := parseTime(created.String); t != nil {
		v.CreatedAt = *t
	}
	if t := parseTime(updated.String); t != nil {
		v.UpdatedAt = *t
	}
	return v, nil
}
func (s *Store) GetComponent(id int64) (Component, error) {
	var c Component
	var raw, created, updated string
	err := s.DB.QueryRow(`SELECT id,external_id,provider,name,group_name,ecosystem,version,latest_version,description,license,raw_json,created_at,updated_at FROM components WHERE id=?`, id).Scan(&c.ID, &c.ExternalID, &c.Provider, &c.Name, &c.Group, &c.Ecosystem, &c.Version, &c.LatestVersion, &c.Description, &c.License, &raw, &created, &updated)
	if err != nil {
		return c, err
	}
	_ = json.Unmarshal([]byte(raw), &c.Raw)
	if t := parseTime(created); t != nil {
		c.CreatedAt = *t
	}
	if t := parseTime(updated); t != nil {
		c.UpdatedAt = *t
	}
	c.Vulnerabilities, err = s.componentVulnerabilities(id)
	if err != nil {
		return c, err
	}
	err = s.DB.QueryRow(`SELECT COUNT(*) FROM project_components WHERE component_id=?`, id).Scan(&c.ProjectCount)
	return c, err
}

func (s *Store) GetProject(id int64) (Project, error) {
	var p Project
	var raw, created, updated string
	err := s.DB.QueryRow(`SELECT id,external_id,provider,name,creator,description,repository,raw_json,created_at,updated_at FROM projects WHERE id=?`, id).Scan(&p.ID, &p.ExternalID, &p.Provider, &p.Name, &p.Creator, &p.Description, &p.Repository, &raw, &created, &updated)
	if err != nil {
		return p, err
	}
	_ = json.Unmarshal([]byte(raw), &p.Raw)
	if t := parseTime(created); t != nil {
		p.CreatedAt = *t
	}
	if t := parseTime(updated); t != nil {
		p.UpdatedAt = *t
	}
	p.Components, err = s.projectComponents(id)
	if err != nil {
		return p, err
	}
	p.ComponentCount = len(p.Components)
	tasks, err := s.projectTasks(id)
	if err != nil {
		return p, err
	}
	setProjectTasks(&p, tasks)
	return p, nil
}
