export interface ParsedPurl {
  name: string
  version: string
}

function decodePurlPart(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

export function parsePurl(value?: string): ParsedPurl {
  const purl = value?.trim() || ""
  if (!purl) return { name: "--", version: "--" }

  // Qualifiers and subpaths follow the version in the PURL grammar.
  const withoutMetadata = purl.split(/[?#]/, 1)[0]
  const versionSeparator = withoutMetadata.lastIndexOf("@")
  if (versionSeparator <= 0) {
    const coordinateSeparator = withoutMetadata.lastIndexOf(":")
    if (!withoutMetadata.startsWith("pkg:") && coordinateSeparator > 0) {
      return {
        name: decodePurlPart(withoutMetadata.slice(0, coordinateSeparator)),
        version: decodePurlPart(withoutMetadata.slice(coordinateSeparator + 1)) || "--",
      }
    }
    return { name: decodePurlPart(withoutMetadata.replace(/^pkg:/, "")), version: "--" }
  }

  return {
    name: decodePurlPart(withoutMetadata.slice(0, versionSeparator).replace(/^pkg:/, "")),
    version: decodePurlPart(withoutMetadata.slice(versionSeparator + 1)) || "--",
  }
}
