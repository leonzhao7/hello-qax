import assert from "node:assert/strict"
import test from "node:test"
import { parsePurl } from "./purl.ts"

test("parses a version from a Maven PURL", () => {
  assert.deepEqual(parsePurl("pkg:maven/org.apache.commons/commons-lang3@3.12.0"), {
    name: "maven/org.apache.commons/commons-lang3",
    version: "3.12.0",
  })
})

test("ignores qualifiers and subpaths", () => {
  assert.deepEqual(parsePurl("pkg:npm/%40angular/core@17.3.1?arch=x86#src/lib"), {
    name: "npm/@angular/core",
    version: "17.3.1",
  })
})

test("decodes an encoded version", () => {
  assert.deepEqual(parsePurl("pkg:pypi/django@5.1%2Blocal"), {
    name: "pypi/django",
    version: "5.1+local",
  })
})

test("supports Maven coordinates returned in the PURL field", () => {
  assert.deepEqual(parsePurl("com.example:test-lib:1.0.0"), {
    name: "com.example:test-lib",
    version: "1.0.0",
  })
})

test("falls back cleanly when a version is absent", () => {
  assert.deepEqual(parsePurl("pkg:maven/org.example/demo"), {
    name: "maven/org.example/demo",
    version: "--",
  })
  assert.deepEqual(parsePurl(), { name: "--", version: "--" })
})
