// Everything that talks to Claude, through the Claude Code CLI signed in on this Mac. No API key is stored here.
import { spawn } from 'node:child_process';
import { FOOD, FOOD_SYSTEM, foodPrompt, COACH, COACH_SYSTEM, coachPrompt, context } from '../src/data/prompts.js';
export { context };

/** One question, one structured answer. `read` allows opening files in `cwd`; nothing else is ever allowed. */
export function ask({ prompt, schema, system, cwd, read = false, model, minutes: max = 2 }) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_AGENT|ANTHROPIC_)/.test(k)));
  const args = ['-p', '--output-format', 'json', '--json-schema', JSON.stringify(schema), '--safe-mode', '--strict-mcp-config', '--no-session-persistence', '--tools', read ? 'Read' : ''];
  if (read) args.push('--allowedTools', 'Read');
  if (system) args.push('--system-prompt', system);
  if (model) args.push('--model', model);
  return new Promise((resolve, reject) => {
    const p = spawn('claude', args, { cwd, env });
    let out = '', err = '';
    const timer = setTimeout(() => { p.kill(); reject(new Error(`Claude took longer than ${max} minutes. Try again.`)); }, max * 60000);
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => { clearTimeout(timer); reject(new Error(e.code === 'ENOENT' ? 'Claude Code is not installed on this Mac, so the AI features do not work yet.' : e.message)); });
    p.on('close', () => {
      clearTimeout(timer);
      try {
        const r = JSON.parse(out);
        if (r.is_error || !r.structured_output) throw new Error(r.result || 'Claude did not give a usable answer. Try again.');
        resolve(r.structured_output);
      } catch (e) { reject(new Error(out ? e.message : err.trim().slice(0, 300) || 'Claude did not answer.')); }
    });
    p.stdin.on('error', () => {}); p.stdin.end(prompt);
  });
}

export const estimateFood = ({ text, file, cwd }) => ask({ schema: FOOD, model: 'sonnet', cwd, read: !!file, system: FOOD_SYSTEM, prompt: foodPrompt(text, file) });
export const askCoach = (s, text, today, cwd) => ask({ schema: COACH, model: 'sonnet', cwd, system: COACH_SYSTEM, prompt: coachPrompt(s, text, today) });
