#!/usr/bin/env node
// UserPromptSubmit hook: if the prompt is long or contains several tasks,
// tell the agent to call EnterPlanMode. Claude Code then shows the user a
// yes/no dialog: "yes" switches to plan mode, "no" continues in the current mode.

const WORD_LIMIT = 150; // prompts longer than this count as "long"
const TASK_LIMIT = 2; // more than this many list items count as "several tasks"

const readStdin = async () => {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
};

const input = JSON.parse((await readStdin()) || '{}');
const prompt = String(input.prompt ?? '').trim();

// TEMP debug: record every run so we can see whether Claude Code calls the hook at all.
import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const logFile = join(dirname(fileURLToPath(import.meta.url)), '..', 'tmp', 'suggest-plan-mode.log');
mkdirSync(dirname(logFile), { recursive: true });
appendFileSync(logFile, `${new Date().toISOString()} mode=${input.permission_mode} words=${prompt.split(/\s+/).filter(Boolean).length} prompt=${JSON.stringify(prompt.slice(0, 60))}\n`);

// Nothing to do: already planning, empty prompt, or a slash command.
if (input.permission_mode === 'plan' || !prompt || prompt.startsWith('/')) process.exit(0);

const words = prompt.split(/\s+/).filter(Boolean).length;
const tasks = prompt.split('\n').filter((line) => /^\s*(\d+[.)]|[-*•])\s+\S/.test(line)).length;

const isLong = words > WORD_LIMIT;
const isMultiTask = tasks > TASK_LIMIT;
if (!isLong && !isMultiTask) process.exit(0);

const reasons = [
  isLong && `${words} words (limit ${WORD_LIMIT})`,
  isMultiTask && `${tasks} tasks (limit ${TASK_LIMIT})`,
].filter(Boolean).join(', ');

const additionalContext = [
  `[plan-mode hook] This prompt is big: ${reasons}.`,
  'Before reading or editing anything, your FIRST action must be to load and call the EnterPlanMode tool',
  '(ToolSearch "select:EnterPlanMode", then EnterPlanMode). The user will confirm or decline in a dialog.',
  'If the user declines, continue the task in the current mode without asking again.',
].join(' ');

process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext },
}));
