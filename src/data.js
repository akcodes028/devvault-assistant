const sampleData = {
  links: [
    {
      id: "1",
      title: "MongoDB Docs",
      url: "https://www.mongodb.com/docs/",
      tags: "mongodb,database,docs",
    },
    {
      id: "2",
      title: "Vercel Deployment Docs",
      url: "https://vercel.com/docs",
      tags: "vercel,deployment,hosting",
    },
    {
      id: "3",
      title: "Express Routing Guide",
      url: "https://expressjs.com/en/guide/routing.html",
      tags: "express,node,api",
    },
  ],
  notes: [
    {
      id: "1",
      title: "Docker Notes",
      content: "Use compose for local services and keep production env values outside the repo.",
      tags: "docker,deployment,container",
    },
    {
      id: "2",
      title: "JWT Auth Flow",
      content: "Client sends credentials, server signs a JWT, client sends token in Authorization header.",
      tags: "jwt,auth,token,express",
    },
    {
      id: "3",
      title: "React State Reminder",
      content: "Keep derived values out of state when they can be calculated during render.",
      tags: "react,frontend,state",
    },
  ],
  todos: [
    {
      id: "1",
      task: "Deploy portfolio to Vercel",
      status: "pending",
      priority: "high",
      tags: "vercel,deployment,portfolio",
    },
    {
      id: "2",
      task: "Refactor auth middleware",
      status: "pending",
      priority: "medium",
      tags: "jwt,auth,express",
    },
    {
      id: "3",
      task: "Save useful Git commands",
      status: "done",
      priority: "low",
      tags: "git,command,cli",
    },
  ],
  prompts: [
    {
      id: "1",
      title: "Debug Node API Prompt",
      prompt: "Act as a senior Node.js engineer. Find the likely bug and suggest a minimal fix.",
      tags: "node,debug,api",
    },
    {
      id: "2",
      title: "Explain Code Prompt",
      prompt: "Explain this code in simple terms, then list edge cases and possible improvements.",
      tags: "learning,code,review",
    },
    {
      id: "3",
      title: "SQL Query Optimizer Prompt",
      prompt: "Review this SQL query for performance issues and suggest indexed alternatives.",
      tags: "sql,database,performance",
    },
  ],
  snippets: [
    {
      id: "1",
      title: "JWT Middleware",
      code: "function authMiddleware(req, res, next) {\n  const token = req.headers.authorization;\n  if (!token) return res.sendStatus(401);\n  next();\n}",
      language: "javascript",
      tags: "jwt,auth,express,node",
    },
    {
      id: "2",
      title: "Fetch JSON Helper",
      code: "async function getJson(url) {\n  const response = await fetch(url);\n  if (!response.ok) throw new Error('Request failed');\n  return response.json();\n}",
      language: "javascript",
      tags: "fetch,api,javascript",
    },
    {
      id: "3",
      title: "Tailwind Card Layout",
      code: "<article class=\"rounded-lg border border-slate-200 p-4 shadow-sm\">\n  <h2 class=\"font-semibold\">Title</h2>\n</article>",
      language: "html",
      tags: "tailwind,frontend,ui",
    },
  ],
  commands: [
    {
      id: "1",
      command: "docker compose up -d",
      description: "Run containers in detached mode.",
      tags: "docker,deployment,container,cli",
    },
    {
      id: "2",
      command: "git log --oneline --graph --decorate",
      description: "Show a compact visual Git history.",
      tags: "git,history,command,cli",
    },
    {
      id: "3",
      command: "npm run build",
      description: "Create a production build for a JavaScript app.",
      tags: "npm,build,javascript,command",
    },
  ],
};

function normalizeTags(tags) {
  if (Array.isArray(tags)) return tags.map((tag) => String(tag).trim()).filter(Boolean);

  return String(tags || "")
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function normalizeRecord(type, record) {
  const normalizers = {
    link: () => ({
      title: record.title,
      content: record.url,
      description: "Saved developer reference link.",
    }),
    note: () => ({
      title: record.title,
      content: record.content,
      description: "Personal developer note.",
    }),
    todo: () => ({
      title: record.task,
      content: `${record.task} (${record.status}, ${record.priority} priority)`,
      description: `Status: ${record.status} | Priority: ${record.priority}`,
      status: record.status,
      priority: record.priority,
    }),
    prompt: () => ({
      title: record.title,
      content: record.prompt,
      description: "Reusable AI prompt.",
    }),
    snippet: () => ({
      title: record.title,
      content: record.code,
      description: `${record.language || "text"} code snippet.`,
      language: record.language || "text",
    }),
    command: () => ({
      title: record.description,
      content: record.command,
      description: record.description,
    }),
  };

  return {
    id: `${type}-${record.id}`,
    sourceId: record.id,
    type,
    tags: normalizeTags(record.tags),
    raw: record,
    ...normalizers[type](),
  };
}

function normalizeVaultData(data) {
  return [
    ...data.links.map((record) => normalizeRecord("link", record)),
    ...data.notes.map((record) => normalizeRecord("note", record)),
    ...data.todos.map((record) => normalizeRecord("todo", record)),
    ...data.prompts.map((record) => normalizeRecord("prompt", record)),
    ...data.snippets.map((record) => normalizeRecord("snippet", record)),
    ...data.commands.map((record) => normalizeRecord("command", record)),
  ];
}

window.DevVaultData = {
  sampleData,
  allRecords: normalizeVaultData(sampleData),
  normalizeVaultData,
};
