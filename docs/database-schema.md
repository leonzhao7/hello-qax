# 数据库结构说明

本文档描述 `hello-qax` 后端使用的 SQLite 数据库结构。结构定义位于
`backend/db.go` 的 `schema` 常量，数据库默认文件为 `backend/security.db`，也可
通过 `DB_PATH` 指定路径。

## 1. 设计概览

数据库用于保存四类数据：

1. 漏洞资产：漏洞本身，以及组件与漏洞的多对多关系。
2. 组件资产：按供应商、外部标识和版本保存 Java/JavaScript 组件。
3. 应用资产：项目、项目任务、项目组件关系和依赖明细。
4. 供应商配置：外部扫描/资产服务的访问配置。当前应用逻辑只保留一个名为
   `default` 的有效配置。

### 1.1 关系图

```mermaid
erDiagram
    vulnerabilities ||--o{ component_vulnerabilities : "关联"
    components ||--o{ component_vulnerabilities : "包含漏洞"
    projects ||--o{ project_tasks : "执行任务"
    projects ||--o{ project_components : "使用组件"
    components ||--o{ project_components : "被项目使用"
    projects ||--o{ project_component_dependencies : "产生依赖记录"

    vulnerabilities {
        INTEGER id PK
        TEXT external_id
        TEXT provider
        TEXT severity
    }
    components {
        INTEGER id PK
        TEXT external_id
        TEXT provider
        TEXT name
        TEXT ecosystem
        TEXT version
    }
    projects {
        INTEGER id PK
        TEXT external_id
        TEXT provider
        TEXT name
    }
    project_tasks {
        INTEGER id PK
        INTEGER project_id FK
        INTEGER task_id
        INTEGER remote_project_id
    }
    project_components {
        INTEGER project_id PK,FK
        INTEGER component_id PK,FK
    }
    component_vulnerabilities {
        INTEGER component_id PK,FK
        INTEGER vulnerability_id PK,FK
    }
    project_component_dependencies {
        INTEGER id PK
        INTEGER project_id FK
        TEXT purl
        TEXT path
    }
    provider_configs {
        TEXT name PK
        TEXT base_url
        INTEGER enabled
    }
```

### 1.2 通用约定

- `id` 使用 SQLite `INTEGER PRIMARY KEY AUTOINCREMENT`，由本地数据库生成。
- 时间字段以 `TEXT` 保存，写入时通常使用 UTC RFC3339，例如
  `2026-09-09T05:00:00Z`。读取时兼容 RFC3339、`YYYY-MM-DD HH:MM:SS`、
  `YYYY-MM-DD` 等格式。
- 外部服务返回的原始对象保存在 `raw_json`、`headers_json` 或
  `request_body_json` 中，内容为 JSON 字符串。
- SQLite schema 开启 `PRAGMA foreign_keys = ON`；所有外键关系均配置了
  `ON DELETE CASCADE`，删除父记录时会删除对应关系记录。
- `TEXT NOT NULL DEFAULT ''` 表示业务上允许“没有值”，但数据库不使用 SQL
  `NULL` 表示缺省；时间字段和部分可选时间仍允许 `NULL`。

## 2. 表清单

| 表 | 用途 | 主键 | 主要唯一约束 |
| --- | --- | --- | --- |
| `vulnerabilities` | 漏洞资产及供应商原始信息 | `id` | `provider, external_id` |
| `components` | 组件资产及版本信息 | `id` | `provider, external_id, version` |
| `component_vulnerabilities` | 组件与漏洞的多对多关系 | `component_id, vulnerability_id` | 同主键 |
| `projects` | 应用/项目资产 | `id` | `provider, external_id` |
| `project_tasks` | 项目关联的扫描任务和任务历史 | `id` | `project_id, task_id` |
| `project_components` | 项目与组件的多对多关系 | `project_id, component_id` | 同主键 |
| `project_component_dependencies` | 项目依赖树/声明文件中的依赖明细 | `id` | `project_id, purl, path` |
| `provider_configs` | 外部供应商访问配置 | `name` | `name` |

## 3. 表结构

### 3.1 `vulnerabilities`：漏洞资产

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `INTEGER` | PK, AUTOINCREMENT | 本地漏洞 ID |
| `external_id` | `TEXT` | NOT NULL | 供应商漏洞标识，如 CVE |
| `provider` | `TEXT` | NOT NULL | 数据来源名称 |
| `title` | `TEXT` | NOT NULL | 漏洞标题 |
| `description` | `TEXT` | NOT NULL, `''` | 漏洞描述 |
| `severity` | `TEXT` | NOT NULL, `''` | 严重等级，写入时通常转为小写 |
| `cvss` | `REAL` | NOT NULL, `0` | CVSS 分数 |
| `published_at` | `TEXT` | 可为 NULL | 公开时间 |
| `modified_at` | `TEXT` | 可为 NULL | 修改时间 |
| `references_json` | `TEXT` | NOT NULL, `'[]'` | 参考链接数组 |
| `raw_json` | `TEXT` | NOT NULL, `'{}'` | 供应商原始漏洞对象 |
| `created_at` | `TEXT` | NOT NULL | 本地首次写入时间 |
| `updated_at` | `TEXT` | NOT NULL | 本地最近更新时间 |

唯一约束 `UNIQUE(provider, external_id)` 保证同一供应商的同一漏洞只保存一份。

### 3.2 `components`：组件资产

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `INTEGER` | PK, AUTOINCREMENT | 本地组件 ID |
| `external_id` | `TEXT` | NOT NULL | 供应商组件标识；缺失时由名称和版本拼接 |
| `provider` | `TEXT` | NOT NULL | 数据来源名称 |
| `name` | `TEXT` | NOT NULL | 组件名称 |
| `group_name` | `TEXT` | NOT NULL, `''` | Java Group、命名空间等分组信息 |
| `ecosystem` | `TEXT` | NOT NULL | 生态类型，当前主要为 `java` 或 `javascript` |
| `version` | `TEXT` | NOT NULL | 当前使用版本 |
| `latest_version` | `TEXT` | NOT NULL, `''` | 可用最新版本 |
| `description` | `TEXT` | NOT NULL, `''` | 组件描述 |
| `license` | `TEXT` | NOT NULL, `''` | 许可证信息 |
| `raw_json` | `TEXT` | NOT NULL, `'{}'` | 供应商原始组件对象 |
| `created_at` | `TEXT` | NOT NULL | 本地首次写入时间 |
| `updated_at` | `TEXT` | NOT NULL | 本地最近更新时间 |

唯一约束 `UNIQUE(provider, external_id, version)` 允许同一组件存在多个版本，
但不允许同一供应商下同一外部组件标识重复保存同一版本。

### 3.3 `component_vulnerabilities`：组件漏洞关系

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `component_id` | `INTEGER` | NOT NULL, FK | 引用 `components.id` |
| `vulnerability_id` | `INTEGER` | NOT NULL, FK | 引用 `vulnerabilities.id` |

主键为 `(component_id, vulnerability_id)`。两个外键均为 `ON DELETE CASCADE`，
组件或漏洞删除后，关系记录自动删除。写入使用 `INSERT OR IGNORE`，因此重复
关系不会报错。

### 3.4 `projects`：应用/项目资产

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `INTEGER` | PK, AUTOINCREMENT | 本地项目 ID |
| `external_id` | `TEXT` | NOT NULL | 供应商项目/Subject 标识 |
| `provider` | `TEXT` | NOT NULL | 数据来源名称 |
| `name` | `TEXT` | NOT NULL | 项目名称 |
| `creator` | `TEXT` | NOT NULL, `''` | 创建人 |
| `description` | `TEXT` | NOT NULL, `''` | 项目描述 |
| `repository` | `TEXT` | NOT NULL, `''` | 代码仓库或项目地址 |
| `raw_json` | `TEXT` | NOT NULL, `'{}'` | 供应商原始项目对象 |
| `created_at` | `TEXT` | NOT NULL | 项目创建/本地创建时间 |
| `updated_at` | `TEXT` | NOT NULL | 本地最近更新时间 |

唯一约束 `UNIQUE(provider, external_id)`。项目详情通过关系表额外加载组件、
任务；依赖明细由 `/api/projects/{id}/dependencies` 单独查询。

### 3.5 `project_tasks`：项目任务历史

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `INTEGER` | PK, AUTOINCREMENT | 本地任务关系 ID |
| `project_id` | `INTEGER` | NOT NULL, FK | 引用 `projects.id` |
| `remote_project_id` | `INTEGER` | NOT NULL, `0` | 供应商扫描项目 ID |
| `task_id` | `INTEGER` | NOT NULL, `0` | 供应商任务 ID |
| `code_id` | `INTEGER` | NOT NULL, `0` | 代码/仓库 ID |
| `code_name` | `TEXT` | NOT NULL, `''` | 代码名称 |
| `task_begin_time` | `TEXT` | 可为 NULL | 任务开始时间 |
| `task_end_time` | `TEXT` | 可为 NULL | 任务结束时间 |
| `task_status` | `INTEGER` | NOT NULL, `0` | 供应商任务状态码 |
| `raw_json` | `TEXT` | NOT NULL, `'{}'` | 任务原始对象；当前同步模型未单独暴露全部字段 |
| `list_order` | `INTEGER` | NOT NULL, `0` | 同步时的任务顺序，详情按该字段排序 |

唯一约束 `UNIQUE(project_id, task_id)`。外键删除规则为 `ON DELETE CASCADE`。

### 3.6 `project_components`：项目组件关系

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `project_id` | `INTEGER` | NOT NULL, FK | 引用 `projects.id` |
| `component_id` | `INTEGER` | NOT NULL, FK | 引用 `components.id` |

主键为 `(project_id, component_id)`，表示一个项目最多关联同一个本地组件一次。
两个外键均为 `ON DELETE CASCADE`。项目同步时会先删除该项目全部关系，再按本次
同步结果重建；插入使用 `INSERT OR IGNORE`。

### 3.7 `project_component_dependencies`：项目依赖明细

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | `INTEGER` | PK, AUTOINCREMENT | 本地依赖记录 ID |
| `project_id` | `INTEGER` | NOT NULL, FK | 引用 `projects.id` |
| `purl` | `TEXT` | NOT NULL | 组件 PURL；部分供应商返回 Maven 坐标格式 |
| `source` | `TEXT` | NOT NULL, `''` | 引入来源，如声明文件或上游组件 |
| `path` | `TEXT` | NOT NULL, `''` | 依赖声明内容或依赖树路径 |
| `created_at` | `TEXT` | NOT NULL | 本次写入时间 |

唯一约束为 `UNIQUE(project_id, purl, path)`。同一项目中同一个组件和同一路径只
保存一条记录；文件依赖和依赖树合并时如果发生重复，写入使用 `INSERT OR IGNORE`。
该表只直接关联项目，不强制关联 `components`，因为供应商返回的依赖 PURL 可能还
没有对应的标准化组件资产记录。

### 3.8 `provider_configs`：供应商配置

| 字段 | SQLite 类型 | 约束/默认值 | 说明 |
| --- | --- | --- | --- |
| `name` | `TEXT` | PK | 配置名；当前固定为 `default` |
| `base_url` | `TEXT` | NOT NULL | 供应商 HTTP/HTTPS 地址 |
| `cookie` | `TEXT` | NOT NULL, `''` | Cookie 认证信息 |
| `auth` | `TEXT` | NOT NULL, `''` | Authorization 认证信息 |
| `headers_json` | `TEXT` | NOT NULL, `'{}'` | 自定义请求头对象 |
| `vulnerabilities_path` | `TEXT` | NOT NULL, `'/api/vulnerabilities'` | 漏洞同步路径 |
| `components_path` | `TEXT` | NOT NULL, `'/api/components'` | 组件同步路径 |
| `projects_path` | `TEXT` | NOT NULL, `'/api/projects'` | 项目同步路径 |
| `request_method` | `TEXT` | NOT NULL, `'GET'` | 通用同步请求方法 |
| `request_body_json` | `TEXT` | NOT NULL, `'{}'` | 非 GET 请求体 |
| `timeout_seconds` | `INTEGER` | NOT NULL, `30` | HTTP 请求超时时间 |
| `enabled` | `INTEGER` | NOT NULL, `1` | SQLite 布尔值，非 0 表示启用 |
| `updated_at` | `TEXT` | NOT NULL | 配置最近更新时间 |

`SaveProvider` 会删除 `name <> 'default'` 的其他配置，再写入或更新
`default`，因此当前业务模型是单供应商配置，而不是多供应商并存。

## 4. 索引和隐式索引

代码显式创建以下普通索引：

| 索引 | 表 | 字段 | 用途 |
| --- | --- | --- | --- |
| `idx_vuln_severity` | `vulnerabilities` | `severity` | 按严重等级筛选 |
| `idx_component_name` | `components` | `name` | 按组件名搜索 |
| `idx_component_ecosystem` | `components` | `ecosystem` | 按生态筛选 |
| `idx_project_name` | `projects` | `name` | 按项目名搜索 |
| `idx_project_tasks_project` | `project_tasks` | `project_id, list_order` | 查询项目任务并保持同步顺序 |

主键和 `UNIQUE` 约束会由 SQLite 建立对应的内部索引；外键约束本身不会自动创建
索引。当前没有为 `project_component_dependencies(project_id)` 单独创建普通索引；
该表按项目查询时主要依赖复合唯一索引的前缀。

## 5. 同步与数据生命周期

### 5.1 通用资源同步

`POST /api/sync` 按以下顺序同步：

1. 漏洞写入 `vulnerabilities`，按 `(provider, external_id)` upsert。
2. 组件写入 `components`，按 `(provider, external_id, version)` upsert；组件返回
   的漏洞写入 `vulnerabilities` 并建立 `component_vulnerabilities` 关系。
3. 项目写入 `projects`，先清理该项目的 `project_components`，再按当前结果重建
   项目组件关系。

通用项目同步不写入 `project_tasks` 和 `project_component_dependencies`；这两类
数据由应用/Subject 专项同步流程维护。

### 5.2 应用/Subject 专项同步

应用同步会为项目抓取任务、组件、声明文件依赖和依赖树：

- `project_tasks`：先删除项目旧任务，再按本次任务列表插入。
- `project_components`：先删除项目旧关系，再按本次组件列表插入。
- `project_component_dependencies`：成功拿到非空依赖结果时，先删除项目旧依赖，
  再合并文件依赖和依赖树记录；遇到相同 `(project_id, purl, path)` 时忽略重复记录。
  如果依赖接口失败或返回空结果，当前流程保留已有依赖记录。
- 依赖树首个 `name=\"maven\"` 且 `path=\"maven\"` 的节点是供应商包装节点，不作为
  Java 组件写入，但会继续处理其子节点。

任务和项目组件关系表的“删除后重建”行为意味着它们代表供应商最近一次完整快照，
而不是历史累积日志。依赖明细在成功获得非空结果时也采用该策略；接口失败或空结果
时不会主动清空已有记录。

## 6. 数据访问和删除规则

- 删除 `projects` 会级联删除该项目的任务、项目组件关系和依赖明细；不会删除被
  其他项目使用的 `components`。
- 删除 `components` 会级联删除组件漏洞关系和项目组件关系；不会删除
  `vulnerabilities` 本身。
- 删除 `vulnerabilities` 会级联删除组件漏洞关系。
- `provider_configs` 不参与其他表的外键关系，删除或更新配置不会删除资产数据。
- 项目详情查询通过 `projects`、`project_components`、`components`、`project_tasks`
  组合返回；依赖明细通过 `project_component_dependencies` 单独返回。

## 7. 迁移和兼容性

数据库启动时会先执行完整 `CREATE TABLE IF NOT EXISTS` schema，然后尝试以下增量
字段迁移，以兼容早期数据库文件：

- `provider_configs.request_method`
- `provider_configs.request_body_json`
- `provider_configs.timeout_seconds`
- `projects.creator`

如果字段已经存在，重复列错误会被忽略；其他迁移错误会阻止数据库初始化。新增表、
字段或索引时，应同时更新 `backend/db.go` 的 schema、兼容迁移列表和本文档。

## 8. 维护建议

- 不要直接修改 `raw_json`、`headers_json` 等 JSON 字段的结构而不更新对应模型和
  解析逻辑。
- 修改唯一约束前，需要确认同步流程中的 upsert、关系重建和 `INSERT OR IGNORE`
  行为是否仍然符合数据语义。
- 对生产数据库执行结构变更前，先备份 SQLite 文件，并在包含历史数据的数据库上
  运行后端测试和一次完整同步。
