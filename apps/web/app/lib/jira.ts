/**
 * Jira REST API client for fetching ticket details.
 * Supports:
 * - Jira Cloud (atlassian.net)
 * - Jira Server (self-hosted)
 *
 * Configure in .env.local:
 * JIRA_EMAIL=your-email@company.com
 * JIRA_API_TOKEN=your-api-token (from https://id.atlassian.com/manage-profile/security/api-tokens)
 * JIRA_BASE_URL=https://your-org.atlassian.net (for Cloud) or https://jira.yourcompany.com (for Server)
 */

export interface JiraIssue {
  key: string
  summary: string
  description: string
  issueType: string
  status: string
  priority: string
  assignee?: string
  reporter?: string
  created: string
  updated: string
}

/**
 * Extracts Jira ticket ID from various URL formats:
 * - https://your-org.atlassian.net/browse/PROJ-123
 * - https://jira.yourcompany.com/browse/PROJ-123
 * - PROJ-123 (plain key)
 */
export function extractJiraKey(urlOrKey: string): string | null {
  // If it's a plain key (PROJ-123), return it
  if (/^[A-Z]+-\d+$/i.test(urlOrKey.trim())) {
    return urlOrKey.trim()
  }

  // Extract from URL: /browse/PROJ-123 or /jira/browse/PROJ-123
  const match = urlOrKey.match(/\/browse\/([A-Z]+-\d+)/i)
  return match ? (match[1] ?? null) : null
}

/**
 * Fetches a Jira ticket via REST API.
 * Requires JIRA_EMAIL, JIRA_API_TOKEN, and JIRA_BASE_URL env vars.
 */
export async function fetchJiraIssue(keyOrUrl: string): Promise<JiraIssue> {
  const key = extractJiraKey(keyOrUrl)
  if (!key) {
    throw new Error(`Invalid Jira URL or key: ${keyOrUrl}`)
  }

  const baseUrl = process.env.JIRA_BASE_URL?.replace(/\/$/, '')
  const email = process.env.JIRA_EMAIL
  const token = process.env.JIRA_API_TOKEN

  if (!baseUrl || !email || !token) {
    throw new Error(
      'Jira integration not configured. Set JIRA_BASE_URL, JIRA_EMAIL, and JIRA_API_TOKEN in .env.local'
    )
  }

  const auth = Buffer.from(`${email}:${token}`).toString('base64')
  const url = `${baseUrl}/rest/api/3/issue/${key}?fields=summary,description,issuetype,status,priority,assignee,reporter,created,updated`

  const res = await fetch(url, {
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: 'application/json',
    },
  })

  if (!res.ok) {
    if (res.status === 401) throw new Error('Jira authentication failed — check JIRA_EMAIL and JIRA_API_TOKEN')
    if (res.status === 404) throw new Error(`Jira ticket ${key} not found`)
    throw new Error(`Jira API error: ${res.status} ${res.statusText}`)
  }

  const data = await res.json()

  // Extract plain text from ADF (Atlassian Document Format)
  const description = extractTextFromAdf(data.fields.description) || '(No description)'

  return {
    key: data.key,
    summary: data.fields.summary || '',
    description,
    issueType: data.fields.issuetype?.name || 'Unknown',
    status: data.fields.status?.name || 'Unknown',
    priority: data.fields.priority?.name || 'None',
    assignee: data.fields.assignee?.displayName,
    reporter: data.fields.reporter?.displayName,
    created: data.fields.created,
    updated: data.fields.updated,
  }
}

/**
 * Converts Jira's ADF (Atlassian Document Format) to plain text.
 * ADF is a JSON structure — we walk it and extract text nodes.
 */
function extractTextFromAdf(adf: any): string {
  if (!adf) return ''
  if (typeof adf === 'string') return adf

  let text = ''

  function walk(node: any) {
    if (!node) return
    if (typeof node === 'string') {
      text += node
      return
    }
    if (node.type === 'text') {
      text += node.text || ''
    }
    if (node.content && Array.isArray(node.content)) {
      node.content.forEach(walk)
    }
    // Add spacing after paragraphs, headings
    if (node.type === 'paragraph' || node.type === 'heading') {
      text += '\n\n'
    }
  }

  walk(adf)
  return text.trim()
}

/**
 * Formats a JiraIssue into plain text for the AI prompt.
 */
export function formatJiraIssueForPrompt(issue: JiraIssue): string {
  return `# ${issue.key}: ${issue.summary}

**Issue Type:** ${issue.issueType}  
**Status:** ${issue.status}  
**Priority:** ${issue.priority}  
${issue.assignee ? `**Assignee:** ${issue.assignee}\n` : ''}${issue.reporter ? `**Reporter:** ${issue.reporter}\n` : ''}**Created:** ${new Date(issue.created).toLocaleString()}  
**Updated:** ${new Date(issue.updated).toLocaleString()}

## Description

${issue.description}
`
}
