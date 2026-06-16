const intentKeywords = {
  command: ["command", "commands", "terminal", "cli", "shell", "bash"],
  snippet: ["snippet", "snippets", "code", "example", "function", "component"],
  prompt: ["prompt", "prompts", "chatgpt", "ai"],
  todo: ["todo", "todos", "task", "tasks", "pending", "done"],
  link: ["link", "links", "docs", "documentation", "website", "url"],
  note: ["note", "notes", "explain", "summary", "remember"],
};

const synonyms = {
  jwt: ["auth", "authentication", "token", "middleware"],
  auth: ["jwt", "authentication", "login", "token"],
  docker: ["container", "compose", "deployment", "deploy"],
  deploy: ["deployment", "hosting", "vercel", "docker"],
  deployment: ["deploy", "hosting", "vercel", "docker"],
  express: ["node", "api", "server", "route"],
  node: ["backend", "express", "api", "server"],
  react: ["frontend", "component", "jsx", "state"],
  database: ["mongodb", "sql", "data", "query"],
  docs: ["documentation", "link", "reference", "guide"],
  build: ["production", "npm", "compile", "bundle"],
  git: ["history", "commit", "branch", "version"],
};

function createDevVaultSearch(records) {
  const fuse = new Fuse(records, {
    keys: [
      { name: "title", weight: 0.38 },
      { name: "tags", weight: 0.28 },
      { name: "content", weight: 0.22 },
      { name: "description", weight: 0.12 },
    ],
    threshold: 0.42,
    includeScore: true,
    ignoreLocation: true,
    minMatchCharLength: 2,
  });

  function search(query) {
    const normalizedQuery = normalizeText(query);
    const queryTokens = tokenize(normalizedQuery);
    const intent = detectIntent(queryTokens);
    const expandedQuery = expandQuery(queryTokens);
    const fuseMatches = fuse.search(expandedQuery);

    return fuseMatches
      .map((match) => ({
        item: match.item,
        fuseScore: match.score ?? 1,
        score: rankRecord(match.item, {
          normalizedQuery,
          queryTokens,
          intent,
          fuseScore: match.score ?? 1,
        }),
        intent,
      }))
      .sort((a, b) => b.score - a.score);
  }

  function getRelated(item, limit = 3) {
    return records
      .filter((candidate) => candidate.id !== item.id)
      .map((candidate) => ({
        item: candidate,
        score: getTagOverlapScore(item.tags, candidate.tags) + (candidate.type !== item.type ? 3 : 0),
      }))
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((candidate) => candidate.item);
  }

  return {
    search,
    getRelated,
    detectIntent: (query) => detectIntent(tokenize(normalizeText(query))),
    expandQuery: (query) => expandQuery(tokenize(normalizeText(query))),
  };
}

function rankRecord(item, context) {
  const searchableText = normalizeText([item.title, item.content, item.description, item.tags.join(" ")].join(" "));
  const title = normalizeText(item.title);
  const content = normalizeText(item.content);
  const tags = item.tags.map((tag) => normalizeText(tag));
  const fusePoints = Math.max(0, 45 - context.fuseScore * 45);

  let score = fusePoints;

  if (title === context.normalizedQuery) score += 30;
  if (title.includes(context.normalizedQuery)) score += 18;
  if (context.intent === item.type) score += 15;

  context.queryTokens.forEach((token) => {
    if (tags.includes(token)) score += 20;
    if (title.includes(token)) score += 12;
    if (content.includes(token)) score += 8;
    if (searchableText.includes(token)) score += 5;
  });

  return Math.round(score);
}

function detectIntent(tokens) {
  const scores = Object.entries(intentKeywords).map(([type, words]) => ({
    type,
    score: tokens.filter((token) => words.includes(token)).length,
  }));
  const best = scores.sort((a, b) => b.score - a.score)[0];

  return best && best.score > 0 ? best.type : null;
}

function expandQuery(tokens) {
  const expanded = new Set(tokens);

  tokens.forEach((token) => {
    (synonyms[token] || []).forEach((synonym) => expanded.add(synonym));
  });

  return Array.from(expanded).join(" ");
}

function getTagOverlapScore(tagsA, tagsB) {
  const tagSet = new Set(tagsA);
  return tagsB.filter((tag) => tagSet.has(tag)).length * 10;
}

function tokenize(value) {
  return normalizeText(value).split(" ").filter(Boolean);
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ")
    .trim();
}

window.DevVaultSearch = {
  createDevVaultSearch,
};
