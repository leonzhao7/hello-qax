import type { Severity, VulnCounts, VulnStatus } from "@/lib/utils"

/* ------------------------------------------------------------------ */
/*  TYPES                                                             */
/* ------------------------------------------------------------------ */

export interface JavaComponent {
  id: string
  name: string
  groupId: string
  version: string
  latestVersion: string
  license: string
  category: string
  description: string
  riskScore: number
  downloads: number
  updatedAt: string
  vulns: VulnCounts
  references: string[]
}

export interface Vulnerability {
  id: string
  title: string
  severity: Severity
  cvss: number
  componentId: string
  componentName: string
  affectedVersions: string
  fixedVersion: string
  publishedAt: string
  status: VulnStatus
  description: string
  cwe: string
  exploitAvailable: boolean
  affectedApps: string[]
  timeline: { label: string; date: string; done: boolean }[]
}

export type AppEnv = "production" | "staging" | "dev"

export interface Application {
  id: string
  name: string
  nameZh: string
  team: string
  creator: string
  createdAt: string
  codeName?: string
  taskBeginTime?: string
  runtime: string
  env: AppEnv
  health: "critical" | "at-risk" | "secure"
  riskScore: number
  componentCount: number
  vulns: VulnCounts
  lastScanAt: string
  repo: string
  dependencies: string[]
}

export interface ActivityItem {
  id: number
  kind: "scan" | "cve" | "patch" | "import" | "ignore"
  title: string
  detail: string
  time: string
}

/* ------------------------------------------------------------------ */
/*  COMPONENTS                                                        */
/* ------------------------------------------------------------------ */

export const CATEGORIES = [
  "全部",
  "Web 框架",
  "序列化",
  "日志",
  "数据访问",
  "网络框架",
  "Web 容器",
  "工具库",
  "RPC 框架",
  "驱动",
]

export const COMPONENTS: JavaComponent[] = [
  {
    id: "spring-core",
    name: "spring-core",
    groupId: "org.springframework",
    version: "6.1.3",
    latestVersion: "6.1.14",
    license: "Apache-2.0",
    category: "Web 框架",
    description: "Spring 框架核心模块，提供 IoC 容器、资源抽象与类型转换体系，几乎所有 Spring 生态应用的底层依赖。",
    riskScore: 46,
    downloads: 48210000,
    updatedAt: "2026-08-12T09:30:00+08:00",
    vulns: { critical: 0, high: 0, medium: 1, low: 2 },
    references: ["order-center", "user-service", "message-hub", "gateway-api", "job-scheduler"],
  },
  {
    id: "spring-beans",
    name: "spring-beans",
    groupId: "org.springframework",
    version: "5.3.17",
    latestVersion: "5.3.41",
    license: "Apache-2.0",
    category: "Web 框架",
    description: "Spring Bean 工厂与装配体系，遗留分支仍在两套应用中承担核心装配职责，历史上受 Spring4Shell 影响。",
    riskScore: 82,
    downloads: 39150000,
    updatedAt: "2026-07-28T14:02:00+08:00",
    vulns: { critical: 1, high: 1, medium: 0, low: 1 },
    references: ["order-center", "payment-gateway"],
  },
  {
    id: "log4j-core",
    name: "log4j-core",
    groupId: "org.apache.logging.log4j",
    version: "2.17.1",
    latestVersion: "2.24.3",
    license: "Apache-2.0",
    category: "日志",
    description: "Log4j 2 实现核心，LogShell 事件后全网格强制升级版本，旧分支仍有配置加载相关缺陷待收敛。",
    riskScore: 74,
    downloads: 62840000,
    updatedAt: "2026-08-02T11:45:00+08:00",
    vulns: { critical: 0, high: 1, medium: 1, low: 0 },
    references: ["order-center", "payment-gateway", "risk-engine", "data-sync"],
  },
  {
    id: "jackson-databind",
    name: "jackson-databind",
    groupId: "com.fasterxml.jackson.core",
    version: "2.15.4",
    latestVersion: "2.18.2",
    license: "Apache-2.0",
    category: "序列化",
    description: "Java 生态事实标准的 JSON 绑定库，多态反序列化历史上多次爆出绕过缺陷，需保持版本收敛。",
    riskScore: 38,
    downloads: 71320000,
    updatedAt: "2026-08-20T16:20:00+08:00",
    vulns: { critical: 0, high: 0, medium: 2, low: 1 },
    references: ["order-center", "user-service", "message-hub", "gateway-api"],
  },
  {
    id: "commons-text",
    name: "commons-text",
    groupId: "org.apache.commons",
    version: "1.11.0",
    latestVersion: "1.12.0",
    license: "Apache-2.0",
    category: "工具库",
    description: "Apache 文本处理工具集，Text4Shell 之后社区已修复字符串插值 RCE 缺陷，当前版本处于安全区间。",
    riskScore: 24,
    downloads: 28760000,
    updatedAt: "2026-08-25T10:10:00+08:00",
    vulns: { critical: 0, high: 0, medium: 0, low: 1 },
    references: ["user-service", "job-scheduler"],
  },
  {
    id: "fastjson2",
    name: "fastjson2",
    groupId: "com.alibaba.fastjson2",
    version: "2.0.43",
    latestVersion: "2.0.56",
    license: "Apache-2.0",
    category: "序列化",
    description: "fastjson 的重构版本，关闭 autoType 后攻击面大幅收敛，历史版本曾存在反序列化 RCE。",
    riskScore: 31,
    downloads: 19840000,
    updatedAt: "2026-08-15T08:55:00+08:00",
    vulns: { critical: 0, high: 0, medium: 1, low: 0 },
    references: ["payment-gateway", "data-sync"],
  },
  {
    id: "snakeyaml",
    name: "snakeyaml",
    groupId: "org.yaml",
    version: "1.33",
    latestVersion: "2.3",
    license: "Apache-2.0",
    category: "序列化",
    description: "YAML 解析事实标准，1.x 默认 Constructor 支持任意类型实例化，CVE-2022-1471 仍未在全部链路收敛。",
    riskScore: 86,
    downloads: 56430000,
    updatedAt: "2026-07-19T13:40:00+08:00",
    vulns: { critical: 1, high: 0, medium: 2, low: 0 },
    references: ["order-center", "message-hub", "gateway-api", "risk-engine"],
  },
  {
    id: "guava",
    name: "guava",
    groupId: "com.google.guava",
    version: "31.1-jre",
    latestVersion: "33.3.1-jre",
    license: "Apache-2.0",
    category: "工具库",
    description: "Google 核心工具库，31.x 受临时目录竞态与受信反序列化缺陷影响，建议升级至 32.x 以上。",
    riskScore: 64,
    downloads: 68910000,
    updatedAt: "2026-06-30T09:15:00+08:00",
    vulns: { critical: 0, high: 1, medium: 1, low: 0 },
    references: ["order-center", "user-service", "risk-engine", "job-scheduler"],
  },
  {
    id: "tomcat-embed-core",
    name: "tomcat-embed-core",
    groupId: "org.apache.tomcat.embed",
    version: "10.1.18",
    latestVersion: "10.1.44",
    license: "Apache-2.0",
    category: "Web 容器",
    description: "内嵌 Tomcat 容器核心，面向公网入口流量，历史上受 HTTP/2 Rapid Reset 与 JSP 竞态条件缺陷影响。",
    riskScore: 71,
    downloads: 44280000,
    updatedAt: "2026-08-06T17:30:00+08:00",
    vulns: { critical: 0, high: 2, medium: 1, low: 0 },
    references: ["gateway-api", "message-hub", "order-center"],
  },
  {
    id: "netty-all",
    name: "netty-all",
    groupId: "io.netty",
    version: "4.1.100",
    latestVersion: "4.1.115",
    license: "Apache-2.0",
    category: "网络框架",
    description: "高性能异步网络框架，Dubbo/gRPC/RPC 中间件的传输底座，历史缺陷集中在 HTTP 多路复用与临时文件处理。",
    riskScore: 52,
    downloads: 37650000,
    updatedAt: "2026-08-18T15:05:00+08:00",
    vulns: { critical: 0, high: 0, medium: 2, low: 1 },
    references: ["gateway-api", "message-hub", "risk-engine"],
  },
  {
    id: "mybatis",
    name: "mybatis",
    groupId: "org.mybatis",
    version: "3.5.13",
    latestVersion: "3.5.16",
    license: "Apache-2.0",
    category: "数据访问",
    description: "轻量 SQL 映射框架，动态 SQL 拼接需在应用层严格约束，框架本体风险收敛良好。",
    riskScore: 18,
    downloads: 31570000,
    updatedAt: "2026-08-28T11:20:00+08:00",
    vulns: { critical: 0, high: 0, medium: 0, low: 1 },
    references: ["order-center", "user-service", "payment-gateway", "data-sync"],
  },
  {
    id: "commons-collections4",
    name: "commons-collections4",
    groupId: "org.apache.commons",
    version: "4.4",
    latestVersion: "4.5.0",
    license: "Apache-2.0",
    category: "工具库",
    description: "集合工具库，其 Transformer 链是 Java 反序列化 gadget 链经典一环，虽 4.4 已移除危险类仍建议纳入监控。",
    riskScore: 44,
    downloads: 25380000,
    updatedAt: "2026-05-22T10:00:00+08:00",
    vulns: { critical: 0, high: 0, medium: 1, low: 0 },
    references: ["risk-engine", "data-sync"],
  },
  {
    id: "hutool-all",
    name: "hutool-all",
    groupId: "cn.hutool",
    version: "5.8.25",
    latestVersion: "5.8.34",
    license: "MPL-2.0",
    category: "工具库",
    description: "国产一站式工具库，聚合能力广泛但攻击面同样广泛，XML/Zip 模块历史上有 XXE 与 ZipSlip 修复记录。",
    riskScore: 35,
    downloads: 17420000,
    updatedAt: "2026-08-22T14:40:00+08:00",
    vulns: { critical: 0, high: 0, medium: 1, low: 1 },
    references: ["user-service", "job-scheduler"],
  },
  {
    id: "dubbo",
    name: "dubbo",
    groupId: "org.apache.dubbo",
    version: "3.2.6",
    latestVersion: "3.2.48",
    license: "Apache-2.0",
    category: "RPC 框架",
    description: "大规模 RPC 服务框架，Hessian 反序列化历史上多次出现高危 CVE，注册中心与协议端口需最小暴露。",
    riskScore: 78,
    downloads: 12360000,
    updatedAt: "2026-07-11T09:00:00+08:00",
    vulns: { critical: 1, high: 0, medium: 1, low: 0 },
    references: ["order-center", "payment-gateway", "user-service"],
  },
  {
    id: "postgresql",
    name: "postgresql",
    groupId: "org.postgresql",
    version: "42.6.0",
    latestVersion: "42.7.4",
    license: "BSD-2-Clause",
    category: "驱动",
    description: "PostgreSQL JDBC 驱动，42.6.0 受 preferQueryMode=simple 场景下 SQL 注入缺陷影响，建议升级。",
    riskScore: 58,
    downloads: 29340000,
    updatedAt: "2026-08-08T16:10:00+08:00",
    vulns: { critical: 0, high: 1, medium: 0, low: 0 },
    references: ["order-center", "user-service", "risk-engine"],
  },
  {
    id: "snappy-java",
    name: "snappy-java",
    groupId: "org.xerial.snappy",
    version: "1.1.10.1",
    latestVersion: "1.1.10.7",
    license: "Apache-2.0",
    category: "工具库",
    description: "Snappy 压缩算法 Java 实现，Kafka/Spark 等大数据组件的传输压缩底座，1.1.10.1 修复了解压内存分配失控缺陷。",
    riskScore: 41,
    downloads: 21450000,
    updatedAt: "2026-07-30T09:50:00+08:00",
    vulns: { critical: 0, high: 1, medium: 0, low: 0 },
    references: ["risk-engine", "data-sync"],
  },
  {
    id: "shardingsphere-jdbc",
    name: "shardingsphere-jdbc",
    groupId: "org.apache.shardingsphere",
    version: "5.4.1",
    latestVersion: "5.5.1",
    license: "Apache-2.0",
    category: "数据访问",
    description: "分布式数据库中间件，SQL 解析引擎复杂度高，历史上存在解析器 DoS 缺陷，建议跟进社区修复版。",
    riskScore: 49,
    downloads: 6850000,
    updatedAt: "2026-07-05T12:30:00+08:00",
    vulns: { critical: 0, high: 0, medium: 2, low: 0 },
    references: ["order-center", "data-sync"],
  },
]

/* ------------------------------------------------------------------ */
/*  VULNERABILITIES                                                   */
/* ------------------------------------------------------------------ */

const tl = (published: string, analyzed: string, fixed?: string, verified?: string) => {
  const t: { label: string; date: string; done: boolean }[] = [
    { label: "漏洞披露", date: published, done: true },
    { label: "网格分析确认", date: analyzed, done: true },
  ]
  t.push(
    fixed
      ? { label: "补丁发布", date: fixed, done: true }
      : { label: "补丁发布", date: "待跟进", done: false },
  )
  t.push(
    verified
      ? { label: "全网验证关闭", date: verified, done: true }
      : { label: "全网验证关闭", date: "待验证", done: false },
  )
  return t
}

export const VULNERABILITIES: Vulnerability[] = [
  {
    id: "CVE-2021-44228",
    title: "Log4j2 JNDI 远程代码执行（Log4Shell）",
    severity: "critical",
    cvss: 10.0,
    componentId: "log4j-core",
    componentName: "log4j-core",
    affectedVersions: "2.0-beta9 ~ 2.14.1",
    fixedVersion: "2.17.1",
    publishedAt: "2021-12-10T00:00:00+08:00",
    status: "fixing",
    description:
      "Log4j2 的 JNDI Lookup 功能在日志消息中未对 ${jndi:ldap://} 形式输入做限制，攻击者可通过构造日志内容触发远程类加载，最终实现无认证 RCE。该漏洞被广泛武器化，是 Java 供应链安全里程碑事件。",
    cwe: "CWE-502",
    exploitAvailable: true,
    affectedApps: ["payment-gateway", "data-sync"],
    timeline: tl("2021-12-10", "2021-12-10", "2021-12-28", undefined),
  },
  {
    id: "CVE-2022-22965",
    title: "Spring Framework 数据绑定 RCE（Spring4Shell）",
    severity: "critical",
    cvss: 9.8,
    componentId: "spring-beans",
    componentName: "spring-beans",
    affectedVersions: "5.3.0 ~ 5.3.17 / 5.2.0 ~ 5.2.19",
    fixedVersion: "5.3.18",
    publishedAt: "2022-03-31T00:00:00+08:00",
    status: "fixed",
    description:
      "Spring MVC 数据绑定过程中可通过 ClassLoader 属性链修改 Tomcat AccessLogValve 配置，写入 JSP Webshell。在 JDK 9+ 与 WAR 部署形态下可稳定利用。",
    cwe: "CWE-94",
    exploitAvailable: true,
    affectedApps: ["order-center"],
    timeline: tl("2022-03-31", "2022-03-31", "2022-04-06", "2022-05-12"),
  },
  {
    id: "CVE-2022-42889",
    title: "Apache Commons Text 字符串插值 RCE（Text4Shell）",
    severity: "critical",
    cvss: 9.8,
    componentId: "commons-text",
    componentName: "commons-text",
    affectedVersions: "1.5 ~ 1.9",
    fixedVersion: "1.10.0",
    publishedAt: "2022-10-13T00:00:00+08:00",
    status: "fixed",
    description:
      "StringSubstitutor 默认启用 script / dns / url 插值器，将不可信输入传入插值可触发脚本执行或网络访问，官方在 1.10.0 中默认禁用危险插值器。",
    cwe: "CWE-95",
    exploitAvailable: true,
    affectedApps: ["user-service"],
    timeline: tl("2022-10-13", "2022-10-14", "2022-10-20", "2022-11-08"),
  },
  {
    id: "CVE-2023-23638",
    title: "Apache Dubbo Hessian 反序列化 RCE",
    severity: "critical",
    cvss: 9.8,
    componentId: "dubbo",
    componentName: "dubbo",
    affectedVersions: "2.7.x < 2.7.22 / 3.0.x ~ 3.1.4",
    fixedVersion: "3.1.5",
    publishedAt: "2023-02-07T00:00:00+08:00",
    status: "fixing",
    description:
      "Dubbo 通信层在反序列化 Hessian 请求时未充分校验类型，攻击者可向暴露的 Dubbo 端口投递恶意序列化数据，实现无认证远程代码执行。",
    cwe: "CWE-502",
    exploitAvailable: true,
    affectedApps: ["payment-gateway", "order-center", "user-service"],
    timeline: tl("2023-02-07", "2023-02-08", "2023-02-15", undefined),
  },
  {
    id: "CVE-2022-1471",
    title: "SnakeYAML Constructor 任意类型反序列化 RCE",
    severity: "critical",
    cvss: 9.8,
    componentId: "snakeyaml",
    componentName: "snakeyaml",
    affectedVersions: "< 2.0",
    fixedVersion: "2.0",
    publishedAt: "2023-03-02T00:00:00+08:00",
    status: "open",
    description:
      "SnakeYAML 1.x 的 new Constructor() 默认允许 YAML 触发任意 Java 类实例化，结合 javax.script.ScriptEngineManager 等 gadget 可实现 RCE。2.0 起默认使用 SafeConstructor 语义。",
    cwe: "CWE-502",
    exploitAvailable: true,
    affectedApps: ["order-center", "gateway-api", "message-hub"],
    timeline: tl("2023-03-02", "2023-03-03", undefined, undefined),
  },
  {
    id: "CVE-2022-42003",
    title: "Jackson Databind 深层包装数组资源耗尽",
    severity: "high",
    cvss: 7.5,
    componentId: "jackson-databind",
    componentName: "jackson-databind",
    affectedVersions: "2.13.x < 2.13.4.2 / 2.14.x < 2.14.2",
    fixedVersion: "2.13.4.2",
    publishedAt: "2022-10-02T00:00:00+08:00",
    status: "fixed",
    description:
      "UNWRAP_SINGLE_VALUE_ARRAYS 开启时，超深嵌套数组可绕过 StreamReadConstraints 深度限制，导致反序列化期间栈耗尽拒绝服务。",
    cwe: "CWE-502",
    exploitAvailable: false,
    affectedApps: ["message-hub"],
    timeline: tl("2022-10-02", "2022-10-03", "2022-10-12", "2022-11-01"),
  },
  {
    id: "CVE-2023-44487",
    title: "HTTP/2 Rapid Reset 拒绝服务",
    severity: "high",
    cvss: 7.5,
    componentId: "tomcat-embed-core",
    componentName: "tomcat-embed-core",
    affectedVersions: "10.1.0 ~ 10.1.13 / 9.x / 8.5.x",
    fixedVersion: "10.1.14",
    publishedAt: "2023-10-10T00:00:00+08:00",
    status: "fixed",
    description:
      "HTTP/2 协议实现缺陷：客户端可在单连接内高频发起并立即重置流，服务端按未上限状态处理导致 CPU 耗尽。Tomcat 10.1.14 增加并发重置流限制。",
    cwe: "CWE-400",
    exploitAvailable: true,
    affectedApps: ["gateway-api"],
    timeline: tl("2023-10-10", "2023-10-10", "2023-10-16", "2023-11-02"),
  },
  {
    id: "CVE-2023-2976",
    title: "Guava FileBackedOutputStream 临时目录文件竞态",
    severity: "high",
    cvss: 7.1,
    componentId: "guava",
    componentName: "guava",
    affectedVersions: "< 32.0.0",
    fixedVersion: "32.0.0",
    publishedAt: "2023-08-15T00:00:00+08:00",
    status: "open",
    description:
      "FileBackedOutputStream 与 File.createTempFile 使用的临时目录可被本地低权限用户预测并抢占，多用户主机上可造成敏感数据泄露或文件覆盖。",
    cwe: "CWE-552",
    exploitAvailable: false,
    affectedApps: ["risk-engine", "job-scheduler"],
    timeline: tl("2023-08-15", "2023-08-16", "2023-08-22", undefined),
  },
  {
    id: "CVE-2023-34455",
    title: "snappy-java 解压缓冲区分配失控 DoS",
    severity: "high",
    cvss: 7.5,
    componentId: "snappy-java",
    componentName: "snappy-java",
    affectedVersions: "< 1.1.10.1",
    fixedVersion: "1.1.10.1",
    publishedAt: "2023-06-15T00:00:00+08:00",
    status: "fixing",
    description:
      "snappy-java 解压时根据输入头部声明值直接分配内存，攻击者可声明超大块长度触发 OOM。修复版对块大小做了严格上限校验。",
    cwe: "CWE-770",
    exploitAvailable: false,
    affectedApps: ["data-sync", "risk-engine"],
    timeline: tl("2023-06-15", "2023-06-16", "2023-06-27", undefined),
  },
  {
    id: "CVE-2024-1597",
    title: "PostgreSQL JDBC simple 查询模式 SQL 注入",
    severity: "high",
    cvss: 8.7,
    componentId: "postgresql",
    componentName: "postgresql",
    affectedVersions: "42.7.x < 42.7.2 / 42.6.x < 42.6.1",
    fixedVersion: "42.7.2",
    publishedAt: "2024-02-08T00:00:00+08:00",
    status: "open",
    description:
      "当连接参数 preferQueryMode=simple 时，使用 PreparedStatement 传参的语句会改为文本拼接执行，攻击面回到经典 SQL 注入。修复版在 simple 模式下拒绝参数化语句。",
    cwe: "CWE-89",
    exploitAvailable: false,
    affectedApps: ["order-center", "risk-engine"],
    timeline: tl("2024-02-08", "2024-02-09", "2024-02-14", undefined),
  },
  {
    id: "CVE-2024-50379",
    title: "Tomcat JSP 大小写不敏感文件系统竞态 RCE",
    severity: "high",
    cvss: 8.0,
    componentId: "tomcat-embed-core",
    componentName: "tomcat-embed-core",
    affectedVersions: "10.1.0-M1 ~ 10.1.33",
    fixedVersion: "10.1.34",
    publishedAt: "2024-11-30T00:00:00+08:00",
    status: "fixing",
    description:
      "在大小写不敏感文件系统上并发写入 JSP 时，TOCTOU 竞态可将资源路径替换为 JSP 文件并触发编译执行，默认 Servlet 需开启写权限。生产网关存在该暴露面。",
    cwe: "CWE-367",
    exploitAvailable: true,
    affectedApps: ["gateway-api"],
    timeline: tl("2024-11-30", "2024-12-01", "2024-12-04", undefined),
  },
  {
    id: "CVE-2021-21295",
    title: "Netty HTTP/2 请求走私（流校验缺陷）",
    severity: "medium",
    cvss: 5.9,
    componentId: "netty-all",
    componentName: "netty-all",
    affectedVersions: "4.1.x < 4.1.60",
    fixedVersion: "4.1.60",
    publishedAt: "2021-02-24T00:00:00+08:00",
    status: "fixed",
    description:
      "Netty 的 Http2FrameStreamValidator 未完整校验请求头与伪头字段组合，前置代理与后端 Netty 服务对请求边界解析不一致，可造成 HTTP 请求走私。",
    cwe: "CWE-444",
    exploitAvailable: false,
    affectedApps: ["gateway-api"],
    timeline: tl("2021-02-24", "2021-02-25", "2021-03-09", "2021-04-15"),
  },
  {
    id: "CVE-2020-8908",
    title: "Guava Files.createTempDir 权限过宽",
    severity: "medium",
    cvss: 5.5,
    componentId: "guava",
    componentName: "guava",
    affectedVersions: "< 30.0",
    fixedVersion: "30.0",
    publishedAt: "2020-05-18T00:00:00+08:00",
    status: "fixed",
    description:
      "Files.createTempDir 创建的临时目录权限为 drwxrwxr-x，同组用户可读取写入其中的临时文件。30.0 起废弃该 API 并收紧默认权限。",
    cwe: "CWE-276",
    exploitAvailable: false,
    affectedApps: ["job-scheduler"],
    timeline: tl("2020-05-18", "2020-05-19", "2020-06-24", "2020-08-10"),
  },
  {
    id: "CVE-2022-40956",
    title: "ShardingSphere SQL 解析器越权绕过",
    severity: "medium",
    cvss: 6.5,
    componentId: "shardingsphere-jdbc",
    componentName: "shardingsphere-jdbc",
    affectedVersions: "5.x < 5.3.2",
    fixedVersion: "5.3.2",
    publishedAt: "2023-01-18T00:00:00+08:00",
    status: "fixed",
    description:
      "SQL 解析引擎对特定方言结构处理不当，配合注释混淆可绕过行级权限改写规则，导致越权读取数据。5.3.2 重构了改写器校验顺序。",
    cwe: "CWE-863",
    exploitAvailable: false,
    affectedApps: ["order-center", "data-sync"],
    timeline: tl("2023-01-18", "2023-01-19", "2023-02-10", "2023-03-20"),
  },
  {
    id: "CVE-2023-4639",
    title: "Tomcat 会话 Cookie 处理缺陷",
    severity: "low",
    cvss: 3.7,
    componentId: "tomcat-embed-core",
    componentName: "tomcat-embed-core",
    affectedVersions: "10.1.x < 10.1.14（部分配置）",
    fixedVersion: "10.1.14",
    publishedAt: "2023-09-05T00:00:00+08:00",
    status: "ignored",
    description:
      "特定 errorReportValve 配置下，异常页可能回显内部主机名与会话标识片段，信息价值有限。当前网关已关闭异常回显，经评审判定忽略。",
    cwe: "CWE-200",
    exploitAvailable: false,
    affectedApps: ["gateway-api"],
    timeline: tl("2023-09-05", "2023-09-06", "2023-09-12", undefined),
  },
  {
    id: "CVE-2017-18349",
    title: "fastjson autoType 反序列化 RCE",
    severity: "critical",
    cvss: 9.8,
    componentId: "fastjson2",
    componentName: "fastjson (legacy)",
    affectedVersions: "1.2.x < 1.2.25（autoType 开启）",
    fixedVersion: "迁移至 fastjson2",
    publishedAt: "2017-03-15T00:00:00+08:00",
    status: "fixed",
    description:
      "fastjson 1.x 的 autoType 特性允许 JSON 指定任意 @type 类并实例化，配合 JdbcRowSetImpl 等 gadget 形成稳定 RCE 链。网格内已全部迁移 fastjson2 并关闭兼容模式。",
    cwe: "CWE-502",
    exploitAvailable: true,
    affectedApps: ["payment-gateway"],
    timeline: tl("2017-03-15", "2024-06-01", "2024-07-03", "2024-09-15"),
  },
]

/* ------------------------------------------------------------------ */
/*  APPLICATIONS                                                      */
/* ------------------------------------------------------------------ */

export const APPLICATIONS: Application[] = [
  {
    id: "payment-gateway",
    name: "payment-gateway",
    nameZh: "支付网关",
    team: "交易平台",
    creator: "王晨",
    createdAt: "2026-02-18T10:20:00+08:00",
    runtime: "Java 17 / Spring Boot 3.2",
    env: "production",
    health: "critical",
    riskScore: 81,
    componentCount: 214,
    vulns: { critical: 2, high: 3, medium: 6, low: 4 },
    lastScanAt: "2026-08-30T22:10:00+08:00",
    repo: "git://internal/fintech/payment-gateway",
    dependencies: ["spring-beans", "log4j-core", "dubbo", "fastjson2", "mybatis", "snakeyaml"],
  },
  {
    id: "gateway-api",
    name: "gateway-api",
    nameZh: "统一接入网关",
    team: "基础架构",
    creator: "李想",
    createdAt: "2025-11-06T15:40:00+08:00",
    runtime: "Java 21 / Spring Cloud Gateway",
    env: "production",
    health: "critical",
    riskScore: 88,
    componentCount: 186,
    vulns: { critical: 1, high: 3, medium: 4, low: 2 },
    lastScanAt: "2026-08-31T01:40:00+08:00",
    repo: "git://internal/infra/gateway-api",
    dependencies: ["tomcat-embed-core", "netty-all", "snakeyaml", "spring-core", "guava"],
  },
  {
    id: "order-center",
    name: "order-center",
    nameZh: "订单中心",
    team: "交易平台",
    creator: "陈默",
    createdAt: "2025-08-21T09:10:00+08:00",
    runtime: "Java 17 / Spring Boot 3.2",
    env: "production",
    health: "at-risk",
    riskScore: 72,
    componentCount: 258,
    vulns: { critical: 1, high: 2, medium: 8, low: 5 },
    lastScanAt: "2026-08-30T21:05:00+08:00",
    repo: "git://internal/trade/order-center",
    dependencies: ["spring-core", "jackson-databind", "snakeyaml", "dubbo", "mybatis", "postgresql", "shardingsphere-jdbc"],
  },
  {
    id: "message-hub",
    name: "message-hub",
    nameZh: "消息推送平台",
    team: "基础架构",
    creator: "赵倩",
    createdAt: "2026-01-12T11:05:00+08:00",
    runtime: "Java 17 / Netty 自研栈",
    env: "production",
    health: "at-risk",
    riskScore: 63,
    componentCount: 142,
    vulns: { critical: 1, high: 1, medium: 5, low: 3 },
    lastScanAt: "2026-08-29T18:30:00+08:00",
    repo: "git://internal/infra/message-hub",
    dependencies: ["snakeyaml", "netty-all", "tomcat-embed-core", "jackson-databind"],
  },
  {
    id: "risk-engine",
    name: "risk-engine",
    nameZh: "风控引擎",
    team: "数据智能",
    creator: "周扬",
    createdAt: "2026-03-09T14:30:00+08:00",
    runtime: "Java 17 / Flink 1.18",
    env: "staging",
    health: "at-risk",
    riskScore: 58,
    componentCount: 196,
    vulns: { critical: 0, high: 3, medium: 4, low: 2 },
    lastScanAt: "2026-08-30T08:15:00+08:00",
    repo: "git://internal/data/risk-engine",
    dependencies: ["log4j-core", "guava", "snappy-java", "commons-collections4", "postgresql", "netty-all"],
  },
  {
    id: "user-service",
    name: "user-service",
    nameZh: "用户中台",
    team: "中台研发",
    creator: "林晓",
    createdAt: "2025-06-17T16:45:00+08:00",
    runtime: "Java 21 / Spring Boot 3.3",
    env: "production",
    health: "secure",
    riskScore: 34,
    componentCount: 168,
    vulns: { critical: 0, high: 0, medium: 3, low: 2 },
    lastScanAt: "2026-08-31T02:20:00+08:00",
    repo: "git://internal/mid/user-service",
    dependencies: ["spring-core", "jackson-databind", "commons-text", "hutool-all", "mybatis", "dubbo", "guava"],
  },
  {
    id: "job-scheduler",
    name: "job-scheduler",
    nameZh: "任务调度中心",
    team: "中台研发",
    creator: "高远",
    createdAt: "2024-12-04T13:25:00+08:00",
    runtime: "Java 17 / Quartz 2.3",
    env: "staging",
    health: "secure",
    riskScore: 29,
    componentCount: 98,
    vulns: { critical: 0, high: 1, medium: 1, low: 1 },
    lastScanAt: "2026-08-28T19:00:00+08:00",
    repo: "git://internal/mid/job-scheduler",
    dependencies: ["spring-core", "hutool-all", "guava", "commons-text"],
  },
  {
    id: "data-sync",
    name: "data-sync",
    nameZh: "数据同步服务",
    team: "数据智能",
    creator: "孙宁",
    createdAt: "2026-04-26T08:50:00+08:00",
    runtime: "Java 17 / Kafka Connect 3.6",
    env: "dev",
    health: "secure",
    riskScore: 22,
    componentCount: 121,
    vulns: { critical: 0, high: 1, medium: 2, low: 1 },
    lastScanAt: "2026-08-27T14:45:00+08:00",
    repo: "git://internal/data/data-sync",
    dependencies: ["log4j-core", "fastjson2", "shardingsphere-jdbc", "snappy-java", "mybatis", "commons-collections4"],
  },
]

/* ------------------------------------------------------------------ */
/*  STATS / CHART DATA                                                */
/* ------------------------------------------------------------------ */

export const TREND_DATA = [
  { month: "09", discovered: 42, patched: 28 },
  { month: "10", discovered: 38, patched: 35 },
  { month: "11", discovered: 51, patched: 33 },
  { month: "12", discovered: 46, patched: 44 },
  { month: "01", discovered: 33, patched: 39 },
  { month: "02", discovered: 29, patched: 31 },
  { month: "03", discovered: 44, patched: 30 },
  { month: "04", discovered: 52, patched: 41 },
  { month: "05", discovered: 47, patched: 49 },
  { month: "06", discovered: 61, patched: 44 },
  { month: "07", discovered: 55, patched: 58 },
  { month: "08", discovered: 48, patched: 62 },
]

export const SEVERITY_DIST: { severity: Severity; count: number }[] = [
  { severity: "critical", count: 6 },
  { severity: "high", count: 15 },
  { severity: "medium", count: 28 },
  { severity: "low", count: 12 },
]

export const SLA_METRICS = [
  { label: "严重漏洞 24h 响应率", value: 92 },
  { label: "高危漏洞 7d 修复率", value: 78 },
  { label: "中危漏洞 30d 修复率", value: 64 },
  { label: "全网补丁覆盖率", value: 86 },
]

export const ACTIVITY: ActivityItem[] = [
  {
    id: 1,
    kind: "scan",
    title: "gateway-api 完成第 412 次全量扫描",
    detail: "SBOM 共 186 个组件，新增 2 个待确认项",
    time: "1 小时前",
  },
  {
    id: 2,
    kind: "cve",
    title: "NVD 同步 CVE-2024-50379 状态更新",
    detail: "tomcat-embed-core 竞态条件 RCE， exploitation 状态变为 KNOWN",
    time: "3 小时前",
  },
  {
    id: 3,
    kind: "patch",
    title: "order-center 升级 jackson-databind 至 2.15.4",
    detail: "流水线验证通过，等待发布窗口",
    time: "5 小时前",
  },
  {
    id: 4,
    kind: "import",
    title: "私有源同步 org.postgresql 42.7.4",
    detail: "驱动升级工单已关联 risk-engine",
    time: "8 小时前",
  },
  {
    id: 5,
    kind: "ignore",
    title: "安全委员会裁定忽略 CVE-2023-4639",
    detail: "网关已关闭异常回显，风险不可达",
    time: "昨天",
  },
  {
    id: 6,
    kind: "scan",
    title: "user-service 连续 30 天风险评分低于 40",
    detail: "获得 SECURE 稳定徽章",
    time: "昨天",
  },
]

/* ------------------------------------------------------------------ */
/*  DERIVED HELPERS                                                   */
/* ------------------------------------------------------------------ */

export function vulnsOf(componentId: string) {
  return VULNERABILITIES.filter((v) => v.componentId === componentId)
}

export function componentById(id: string) {
  return COMPONENTS.find((c) => c.id === id)
}

export const OVERVIEW = {
  components: 1284,
  openVulns: SEVERITY_DIST.reduce((s, d) => s + d.count, 0),
  criticalExposed: SEVERITY_DIST[0].count,
  securityScore: 87.4,
}
