import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const rules = [
  ['邮箱', /\b(?!git@github\.com\b)[\w.+-]{1,64}@(?![2-4]x\.png\b|users\.noreply\.github\.com\b|example\.(com|org|net)\b)[\w.-]+\.[a-z]{2,}\b/i],
  ['用户目录', /(?:\/(?:Users|home)\/|[a-z]:\\Users\\)[\w.-]+[/\\]/i],
  ['内网地址', /\b[\w.-]+(?:-inc\.(?:com|net|cn)|\.(?:intranet|corp|internal))\b/i],
  ['私钥', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['访问令牌', /\b(?:gh[pousr]_|github_pat_|glpat-|sk-|xox[baprs]-|LTAI|AKIA)[\w-]{16,}/],
  ['带凭据的地址', /:\/\/[^\s/:@]+:[^\s/@]+@(?!example\.(com|org|net)\b)/],
  ['认证配置', /\b(?:_authToken|access[_-]?token|api[_-]?key|client[_-]?secret|password)\b["']?\s*[:=]\s*["']?[\w+/.-]{12,}/i]
]

// 只返回类别和行号。检测到的正文不得进入错误消息或 CI 输出。
export function inspectText(source) {
  const findings = []
  for (const [index, line] of source.split('\n').entries()) {
    for (const [category, pattern] of rules) {
      if (pattern.test(line)) findings.push({ line: index + 1, category })
    }
    if (/"resolved":\s*"https?:\/\//.test(line) &&
        !/"resolved":\s*"https:\/\/registry\.(npmjs\.org|npmmirror\.com)\//.test(line)) {
      findings.push({ line: index + 1, category: '未识别的依赖来源' })
    }
  }
  return findings
}

export function inspectRepository() {
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  const findings = []
  for (const file of paths) {
    const path = resolve(root, file)
    const stat = lstatSync(path, { throwIfNoEntry: false })
    if (!stat?.isFile()) continue
    if (/(^|\/)(?:\.env(?:\..+)?|\.npmrc|id_(?:rsa|ed25519)|.*\.(?:key|pem|p12|pfx))$/i.test(file) && !file.endsWith('.env.example')) {
      findings.push({ file: '[配置文件]', line: 0, category: '本地配置或密钥文件' })
      continue
    }
    const data = readFileSync(path)
    if (data.includes(0)) continue
    const label = inspectText(file).length ? '[文件名已隐藏]' : file
    for (const finding of inspectText(data.toString('utf8'))) findings.push({ file: label, ...finding })
  }
  return { count: paths.length, findings }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { count, findings } = inspectRepository()
  for (const { file, line, category } of findings) console.error(file, line, category)
  console.log('检查文件', count, '疑似命中', findings.length)
  if (findings.length) process.exitCode = 1
}
