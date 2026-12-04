import { ClaudeMark, CursorMark, OpenAiMark, VsCodeMark, TerminalMark } from './agentLogos';

/**
 * "Connect Adzzat to your agent": the AI assistants we show setup steps for.
 *
 * The server address comes from VITE_AGENT_MCP_URL. Until it is set the
 * dialog says access opens soon and there is nothing to copy. This file only
 * builds text; it never calls the server.
 */
export const AGENT_MCP_URL = (import.meta.env.VITE_AGENT_MCP_URL || '').trim();
export const AGENT_SERVER_NAME = 'adzzat';
const URL_TOKEN = '<Adzzat server URL>';

export const AGENTS = [
  {
    id: 'claude',
    name: 'Claude',
    Mark: ClaudeMark,
    steps: ['Open Settings → Connectors in Claude.', 'Choose "Add custom connector" and name it Adzzat.', 'Paste the server URL below and save.'],
    snippet: (url) => url,
    lang: 'Server URL',
  },
  {
    id: 'cursor',
    name: 'Cursor',
    Mark: CursorMark,
    steps: ['Open ~/.cursor/mcp.json (create it if it does not exist).', 'Add the Adzzat server below.', 'Restart Cursor and switch the server on under MCP settings.'],
    snippet: (url) => JSON.stringify({ mcpServers: { [AGENT_SERVER_NAME]: { url } } }, null, 2),
    lang: 'mcp.json',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    Mark: OpenAiMark,
    steps: ['Open Settings → Connectors (developer mode).', 'Create a connector named Adzzat.', 'Paste the server URL below and save.'],
    snippet: (url) => url,
    lang: 'Server URL',
  },
  {
    id: 'vscode',
    name: 'VS Code',
    Mark: VsCodeMark,
    steps: ['Create .vscode/mcp.json in your workspace.', 'Add the Adzzat server below.', 'Start it from the MCP view, then use it in Copilot Chat agent mode.'],
    snippet: (url) => JSON.stringify({ servers: { [AGENT_SERVER_NAME]: { type: 'http', url } } }, null, 2),
    lang: '.vscode/mcp.json',
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    Mark: TerminalMark,
    steps: ['Open a terminal in any project.', 'Run the command below.', 'Ask Claude to find AI training roles that fit your skills.'],
    snippet: (url) => `claude mcp add --transport http ${AGENT_SERVER_NAME} ${url}`,
    lang: 'Terminal',
  },
];

/** The text to show and copy for one agent; `ready` is false until the URL is set. */
export function agentSnippet(agent) {
  return {
    ready: Boolean(AGENT_MCP_URL),
    text: agent.snippet(AGENT_MCP_URL || URL_TOKEN),
  };
}
