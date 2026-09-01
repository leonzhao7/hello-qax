package backend

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// HTTPClient is a provider-agnostic JSON HTTP client. It supports both HTTP
// and HTTPS URLs and applies provider authentication headers to every request.
type HTTPClient struct {
	Client  *http.Client
	BaseURL string
	Cookie  string
	Auth    string
	Headers map[string]string
}

func NewHTTPClient(cfg ProviderConfig) *HTTPClient {
	timeout := 30 * time.Second
	if cfg.TimeoutSeconds > 0 {
		timeout = time.Duration(cfg.TimeoutSeconds) * time.Second
	}
	return &HTTPClient{Client: &http.Client{Timeout: timeout}, BaseURL: strings.TrimRight(cfg.BaseURL, "/"), Cookie: cfg.Cookie, Auth: cfg.Auth, Headers: cfg.Headers}
}

func (c *HTTPClient) url(path string) string {
	if strings.HasPrefix(path, "http://") || strings.HasPrefix(path, "https://") {
		return path
	}
	return strings.TrimRight(c.BaseURL, "/") + "/" + strings.TrimLeft(path, "/")
}

// DoJSON sends a JSON request and decodes a JSON response into out. A nil out
// is allowed when the caller only needs status validation.
func (c *HTTPClient) DoJSON(ctx context.Context, method, path string, body any, out any) error {
	var reader io.Reader
	if body != nil {
		payload, err := json.Marshal(body)
		if err != nil {
			return fmt.Errorf("encode request: %w", err)
		}
		reader = bytes.NewReader(payload)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.url(path), reader)
	if err != nil {
		return fmt.Errorf("create request: %w", err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	req.Header.Set("Accept", "application/json")
	if c.Cookie != "" {
		req.Header.Set("Cookie", c.Cookie)
	}
	if c.Auth != "" {
		if strings.Contains(c.Auth, " ") {
			req.Header.Set("Authorization", c.Auth)
		} else {
			req.Header.Set("Authorization", "Bearer "+c.Auth)
		}
	}
	for k, v := range c.Headers {
		req.Header.Set(k, v)
	}
	resp, err := c.Client.Do(req)
	if err != nil {
		return fmt.Errorf("request %s %s: %w", method, req.URL.String(), err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 20<<20))
	if err != nil {
		return fmt.Errorf("read response: %w", err)
	}
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("provider returned %s: %s", resp.Status, strings.TrimSpace(string(data)))
	}
	if out == nil || len(bytes.TrimSpace(data)) == 0 {
		return nil
	}
	if err := json.Unmarshal(data, out); err != nil {
		return fmt.Errorf("decode JSON response: %w", err)
	}
	return nil
}

func (c *HTTPClient) GetJSON(ctx context.Context, path string, out any) error {
	return c.DoJSON(ctx, http.MethodGet, path, nil, out)
}
func (c *HTTPClient) PostJSON(ctx context.Context, path string, body, out any) error {
	return c.DoJSON(ctx, http.MethodPost, path, body, out)
}
