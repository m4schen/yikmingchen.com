// Classifies changed files into a CI scope so content-only and docs-only edits
// skip unrelated full-site checks (typecheck, full-repo lint, Playwright e2e).
//
// Usage: node scripts/ci-scope.ts <base-sha> <head-sha>
// Prints shell/GITHUB_OUTPUT lines: scope=docs|posts|full and lint/style/verify file lists.
import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync } from 'node:fs'
import process from 'node:process'

export type CiScope = 'docs' | 'posts' | 'full'

const SAFE_PATH = /^[\w./@-]+$/
const DOCS_ONLY = /^(?:docs\/|[^/]+\.md$)/
const POST_ASSET = /^(?:pages\/posts\/(?!index\.md$)[^/]+\.md|public\/og\/[^/]+\.png|public\/images\/.+)$/
const POST_GENERATED = /^typed-router\.d\.ts$/

export function classifyScope(files: string[]): CiScope {
  if (!files.length || files.some(f => !SAFE_PATH.test(f)))
    return 'full'
  if (files.every(f => DOCS_ONLY.test(f)))
    return 'docs'
  if (files.every(f => DOCS_ONLY.test(f) || POST_ASSET.test(f) || POST_GENERATED.test(f)))
    return 'posts'
  return 'full'
}

function changedFiles(base: string, head: string): string[] {
  if (!base || /^0+$/.test(base))
    return []
  const out = execFileSync('git', ['diff', '--name-only', `${base}...${head}`], { encoding: 'utf-8' })
  return out.split('\n').map(s => s.trim()).filter(Boolean)
}

const [base = '', head = 'HEAD'] = process.argv.slice(2)
const all = changedFiles(base, head)
const scope = classifyScope(all)
const existing = all.filter(f => existsSync(f))
const lintFiles = existing.filter(f => !POST_GENERATED.test(f) && /\.(?:md|ts|js|vue|css|json|ya?ml)$/.test(f))
const styleFiles = existing.filter(f => /^(?:pages\/.+\.md|src\/.+\.(?:vue|css|ts)|index\.html)$/.test(f))
const verifyTargets = existing.filter(f => POST_ASSET.test(f))
// If a post was deleted (no existing post files left), still verify index pages + feed
const verifyArgs = scope === 'posts'
  ? (verifyTargets.length ? verifyTargets : ['/posts', '/notes'])
  : []

const lines = [
  `scope=${scope}`,
  `lint_files=${lintFiles.join(' ')}`,
  `style_files=${styleFiles.join(' ')}`,
  `verify_args=${verifyArgs.join(' ')}`,
]

if (process.env.GITHUB_OUTPUT)
  appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`)
for (const line of lines)
  console.log(line)
