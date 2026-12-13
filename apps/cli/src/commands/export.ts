import fs from 'node:fs/promises'
import path from 'node:path'
import chalk from 'chalk'

interface ExportOptions {
  id: string
  format: string
  output?: string
}

export async function exportCommand(options: ExportOptions) {
  const webUrl = process.env.ENGINEERING_COPILOT_URL ?? 'http://localhost:3000'
  const apiKey = process.env.ENGINEERING_COPILOT_API_KEY

  const formatMap: Record<string, string> = {
    markdown: 'MARKDOWN',
    md: 'MARKDOWN',
    pdf: 'PDF',
    jira: 'JIRA_COMMENT',
    ado: 'ADO_COMMENT',
  }

  const format = formatMap[options.format.toLowerCase()]
  if (!format) {
    console.error(chalk.red(`Unknown format "${options.format}". Choose from: markdown, pdf, jira, ado`))
    process.exit(1)
  }

  console.log(chalk.dim(`  Exporting review ${options.id} as ${format}…`))

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
  }

  const res = await fetch(`${webUrl}/api/export`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ reviewId: options.id, format }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    console.error(chalk.red(`  Export failed: ${JSON.stringify(err)}`))
    process.exit(1)
  }

  if (format === 'PDF') {
    const contentType = res.headers.get('content-type') ?? ''
    if (contentType.includes('application/pdf')) {
      const buf = Buffer.from(await res.arrayBuffer())
      const outPath = options.output ?? `review-${options.id.slice(0, 8)}.pdf`
      await fs.writeFile(path.resolve(outPath), buf)
      console.log(chalk.green(`  ✓ Saved PDF: ${outPath}`))
    } else {
      const { content } = await res.json() as { content: string }
      const outPath = options.output ?? `review-${options.id.slice(0, 8)}.md`
      await fs.writeFile(path.resolve(outPath), content, 'utf-8')
      console.log(chalk.yellow(`  ⚠ PDF not available — saved Markdown: ${outPath}`))
    }
  } else {
    const { content } = await res.json() as { content: string }
    if (options.output) {
      await fs.writeFile(path.resolve(options.output), content, 'utf-8')
      console.log(chalk.green(`  ✓ Saved: ${options.output}`))
    } else {
      console.log(content)
    }
  }
}
