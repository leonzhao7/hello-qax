package backend

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"net/url"
	"strings"
	"time"
)

const DefaultProviderName = "default"

func defaultProviderConfig(name string) ProviderConfig {
	return ProviderConfig{Name: DefaultProviderName, VulnPath: "/api/vulnerabilities", ComponentPath: "/api/components", ProjectPath: "/api/projects", RequestMethod: "GET", TimeoutSeconds: 30, Enabled: true}
}

func (s *Store) GetProvider(name string) (ProviderConfig, error) {
	name = DefaultProviderName
	var c ProviderConfig
	var headers, requestBody string
	var enabled int
	var updated string
	var method string
	var timeout int
	err := s.DB.QueryRow(`SELECT name,base_url,cookie,auth,headers_json,vulnerabilities_path,components_path,projects_path,request_method,request_body_json,timeout_seconds,enabled,updated_at FROM provider_configs WHERE name=?`, name).Scan(&c.Name, &c.BaseURL, &c.Cookie, &c.Auth, &headers, &c.VulnPath, &c.ComponentPath, &c.ProjectPath, &method, &requestBody, &timeout, &enabled, &updated)
	if err == sql.ErrNoRows {
		return defaultProviderConfig(name), nil
	}
	if err != nil {
		return c, err
	}
	c.Enabled = enabled != 0
	c.RequestMethod = method
	if c.RequestMethod == "" {
		c.RequestMethod = "GET"
	}
	c.TimeoutSeconds = timeout
	if c.TimeoutSeconds <= 0 {
		c.TimeoutSeconds = 30
	}
	_ = json.Unmarshal([]byte(requestBody), &c.RequestBody)
	if t := parseTime(updated); t != nil {
		c.UpdatedAt = *t
	}
	if err := json.Unmarshal([]byte(headers), &c.Headers); err != nil {
		c.Headers = map[string]string{}
	}
	return c, nil
}
func (s *Store) SaveProvider(c ProviderConfig) error {
	c.Name = DefaultProviderName
	if err := validateProviderConfig(c); err != nil {
		return err
	}
	parsedURL, _ := url.ParseRequestURI(strings.TrimSpace(c.BaseURL))
	c.BaseURL = strings.TrimRight(parsedURL.String(), "/")
	if c.VulnPath == "" {
		c.VulnPath = "/api/vulnerabilities"
	}
	if c.ComponentPath == "" {
		c.ComponentPath = "/api/components"
	}
	if c.ProjectPath == "" {
		c.ProjectPath = "/api/projects"
	}
	if c.RequestMethod == "" {
		c.RequestMethod = "GET"
	}
	if c.RequestBody == nil {
		c.RequestBody = map[string]any{}
	}
	if c.TimeoutSeconds <= 0 {
		c.TimeoutSeconds = 30
	}
	if c.Headers == nil {
		c.Headers = map[string]string{}
	}
	tx, err := s.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.Exec(`DELETE FROM provider_configs WHERE name <> ?`, DefaultProviderName); err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO provider_configs(name,base_url,cookie,auth,headers_json,vulnerabilities_path,components_path,projects_path,request_method,request_body_json,timeout_seconds,enabled,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(name) DO UPDATE SET base_url=excluded.base_url,cookie=excluded.cookie,auth=excluded.auth,headers_json=excluded.headers_json,vulnerabilities_path=excluded.vulnerabilities_path,components_path=excluded.components_path,projects_path=excluded.projects_path,request_method=excluded.request_method,request_body_json=excluded.request_body_json,timeout_seconds=excluded.timeout_seconds,enabled=excluded.enabled,updated_at=excluded.updated_at`, c.Name, c.BaseURL, c.Cookie, c.Auth, encode(c.Headers), c.VulnPath, c.ComponentPath, c.ProjectPath, strings.ToUpper(c.RequestMethod), encode(c.RequestBody), c.TimeoutSeconds, c.Enabled, time.Now().UTC().Format(time.RFC3339))
	if err != nil {
		return err
	}
	return tx.Commit()
}

func validateProviderConfig(c ProviderConfig) error {
	parsedURL, err := url.ParseRequestURI(strings.TrimSpace(c.BaseURL))
	if err != nil || parsedURL.Host == "" || (parsedURL.Scheme != "http" && parsedURL.Scheme != "https") {
		return fmt.Errorf("base_url must be a valid HTTP or HTTPS URL")
	}
	return nil
}
func (s *Store) ListProviders() ([]ProviderConfig, error) {
	c, err := s.GetProvider(DefaultProviderName)
	if err == sql.ErrNoRows || c.BaseURL == "" {
		return []ProviderConfig{}, nil
	}
	if err != nil {
		return nil, err
	}
	return []ProviderConfig{c}, nil
}
