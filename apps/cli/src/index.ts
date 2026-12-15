#!/usr/bin/env node

import { Command } from 'commander'
import { analyzeCommand } from './commands/analyze.js'
import { exportCommand } from './commands/export.js'

const program = new Command()

program
  .name('engineering-copilot')
  .description('CLI for Engineering Copilot — 10-phase pre-coding analysis for staff engineers')
  .version('0.0.1')

program
  .command('analyze')
  .description('Run a 10-phase engineering analysis on a ticket')
  .argument('[ticket]', 'Ticket text or Jira URL (or omit to read from stdin)')
  .option('-f, --file <path>', 'Read ticket content from a file')
  .option('-u, --url <url>', 'Jira or ADO ticket URL')
  .option('-r, --repo-context <path>', 'File containing repo context (file paths, schemas, diffs)')
  .option('-p, --provider <name>', 'AI provider: anthropic, openai, google, ollama', 'anthropic')
  .option('-m, --model <name>', 'AI model (default depends on provider)')
  .option('-o, --output <path>', 'Save output as Markdown to this file')
  .action(analyzeCommand)

program
  .command('export')
  .description('Export a completed review (requires review ID from web app)')
  .requiredOption('-i, --id <reviewId>', 'Review ID from the web app')
  .requiredOption('-f, --format <format>', 'Export format: markdown, pdf, jira, ado')
  .option('-o, --output <path>', 'Save to file (default: stdout or download)')
  .action(exportCommand)

program.parse()
