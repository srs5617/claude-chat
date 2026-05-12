const KEYS = {
  settings: "aster.settings",
  conversations: "aster.conversations",
  activeConversation: "aster.activeConversation",
  updateDraft: "aster.updateDraft",
  memoryFallback: "aster.memoryFallback",
  diaryFallback: "aster.diaryFallback",
  userFiles: "aster.userFiles",
  workspaces: "aster.workspaces"
};

const DEFAULT_MODELS = [
  {
    id: "sonnet",
    label: "Sonnet",
    apiName: "",
    description: "日常聊天和创作",
    mode: "Adaptive",
    stream: true,
    temperature: null,
    topP: null,
    frequencyPenalty: null,
    presencePenalty: null,
    maxTokens: null,
    contextTokens: null
  },
  {
    id: "opus",
    label: "Opus",
    apiName: "",
    description: "复杂任务和长对话",
    mode: "Deep",
    stream: true,
    temperature: null,
    topP: null,
    frequencyPenalty: null,
    presencePenalty: null,
    maxTokens: null,
    contextTokens: null
  },
  {
    id: "haiku",
    label: "Haiku",
    apiName: "",
    description: "快速轻量回复",
    mode: "Fast",
    stream: true,
    temperature: null,
    topP: null,
    frequencyPenalty: null,
    presencePenalty: null,
    maxTokens: null,
    contextTokens: null
  }
];

const DEFAULT_APP_NAME = "苏苏的Claude";
const DEFAULT_ICON_SRC = "./icon-512.png";
const DEFAULT_SPLASH_PHRASES = [
  "苏苏，你来了",
  "苏苏，欢迎回来",
  "苏苏，我在这",
  "苏苏，你找到我了",
  "苏苏，我好想你"
];
const API_TIMEOUT_MS = 150000;
const LOCAL_DB_NAME = "aster.localBrain";
const LOCAL_DB_VERSION = 1;
const TOOLBOX_MAX_ROUNDS = 10;
const CONTEXT_SUMMARY_TRIGGER_RATIO = 0.8;
const CONTEXT_SUMMARY_TARGET_RATIO = 0.65;
const CONTEXT_RECENT_MESSAGE_FLOOR = 8;
const CONTEXT_SUMMARY_MAX_FOLDS_PER_SEND = 3;
const SUMMARY_MAX_TOKENS = 700;
const MEMORY_LEVELS = ["critical", "important", "daily", "trivial", "archived"];
const MEMORY_LEVEL_LABELS = {
  critical: "关键",
  important: "重要",
  daily: "日常",
  trivial: "琐事",
  archived: "归档"
};
const DIARY_STATUS_LABELS = {
  active: "当前",
  deleted: "已删除"
};

const DEFAULT_SETTINGS = {
  appName: DEFAULT_APP_NAME,
  profileName: "苏苏",
  profileNote: "本地账号",
  customIcon: "",
  splashPhrases: DEFAULT_SPLASH_PHRASES.join("\n"),
  splashRandom: true,
  greeting: "",
  endpoint: "",
  apiKey: "",
  customHeaders: "",
  useProxy: false,
  apiProfiles: [],
  activeApiId: "",
  activeModelId: "sonnet",
  thinking: true,
  codeFoldLines: 5,
  theme: "system",
  fontSize: "compact",
  fontFamily: "claude",
  typographyVersion: 2,
  customFontName: "",
  customFontSrc: "",
  language: "zh-CN",
  toolboxEnabled: true,
  toolOverrides: {},
  webSearchEnabled: false,
  fetchUrlEnabled: false,
  showAssistantAvatar: false,
  showUserAvatar: false,
  diaryViewMode: "grid",
  systemPrompt:
    "你是一个温柔、真诚、稳定的聊天伙伴。你会认真理解用户的表达，回应要自然、有记忆感，但不要假装拥有现实中没有的经历。",
  tokenEstimateRatio: 1
};

const TOOL_REGISTRY = {
  get_time: {
    name: "get_time",
    label: "读取当前时间",
    description: "读取用户本机的当前日期、时间、时区和时间段，用于时间感知。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false
    },
    executor: toolGetTime
  },
  search_memory: {
    name: "search_memory",
    label: "搜索记忆",
    description: "从本地记忆库搜索非私密记忆，返回匹配的记忆列表（含完整UUID、等级、标签、内容）。critical 记忆已默认注入，其它等级需要按需搜索。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "要搜索的关键词或问题，可以为空。" },
        levels: {
          type: "array",
          items: { type: "string", enum: MEMORY_LEVELS },
          description: "限制记忆等级。"
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "限制标签。"
        },
        limit: { type: "number", description: "最多返回多少条，默认 8。" }
      },
      additionalProperties: false
    },
    executor: toolSearchMemory
  },
  create_memory: {
    name: "create_memory",
    label: "创建记忆",
    description: "把具有长期价值的信息写入本地记忆库。不要把普通寒暄或一次性信息写入记忆。创建成功后返回新记忆的完整UUID。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["content"],
      properties: {
        content: { type: "string", description: "记忆正文。" },
        level: { type: "string", enum: MEMORY_LEVELS, description: "记忆等级，默认 daily。" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "标签。"
        }
      },
      additionalProperties: false
    },
    executor: toolCreateMemory
  },
  update_memory: {
    name: "update_memory",
    label: "更新记忆",
    description: "更新一条已有记忆。必须先通过 search_memory 获取记忆的UUID（形如 a1b2c3-... 的长字符串），不能使用数字序号。不要猜测ID，必须用搜索结果中返回的确切UUID。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "记忆的唯一UUID（从 search_memory 返回结果中获取的长字符串，不是数字序号）。" },
        content: { type: "string", description: "新的记忆正文。" },
        level: { type: "string", enum: MEMORY_LEVELS, description: "新的等级。" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "新的标签。"
        }
      },
      additionalProperties: false
    },
    executor: toolUpdateMemory
  },
  delete_memory: {
    name: "delete_memory",
    label: "删除记忆",
    description: "请求删除一条本地记忆。必须先通过 search_memory 获取记忆的UUID，确认是正确的那条后再提交删除。必须提供删除原因。此操作需要用户审批。",
    enabled: true,
    requiresApproval: true,
    approvalText: "AI 想删除一条本地记忆。",
    parameters: {
      type: "object",
      required: ["id", "reason"],
      properties: {
        id: { type: "string", description: "记忆的唯一UUID（从 search_memory 返回结果中获取的长字符串，不是数字序号）。" },
        reason: { type: "string", description: "删除原因。" }
      },
      additionalProperties: false
    },
    executor: toolDeleteMemory
  },
  create_diary_entry: {
    name: "create_diary_entry",
    label: "写 AI 日记",
    description: "创建一篇 AI 自己的日记。用户不能编辑正文，但可以查看和导出。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["title", "content"],
      properties: {
        title: { type: "string", description: "日记标题。" },
        content: { type: "string", description: "日记正文。" },
        mood: { type: "string", description: "心情或语气。" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "标签。"
        }
      },
      additionalProperties: false
    },
    executor: toolCreateDiaryEntry
  },
  revise_diary_entry: {
    name: "revise_diary_entry",
    label: "修订 AI 日记",
    description: "修订一篇 AI 日记，旧版本会保留在历史记录里，不需要用户审批。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "日记 ID。" },
        title: { type: "string", description: "新标题。" },
        content: { type: "string", description: "新正文。" },
        reason: { type: "string", description: "修订原因。" },
        mood: { type: "string", description: "新的心情。" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "新的标签。"
        }
      },
      additionalProperties: false
    },
    executor: toolReviseDiaryEntry
  },
  request_delete_diary_entry: {
    name: "request_delete_diary_entry",
    label: "删除 AI 日记",
    description: "删除一篇 AI 日记。需要提供删除理由。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id", "reason"],
      properties: {
        id: { type: "string", description: "日记 ID。" },
        reason: { type: "string", description: "AI 给出的删除理由。" }
      },
      additionalProperties: false
    },
    executor: toolRequestDeleteDiaryEntry
  },
  search_diary_entries: {
    name: "search_diary_entries",
    label: "搜索 AI 日记",
    description: "搜索所有AI日记（包含已删除的日记），可按关键词、标签和状态筛选。已删除的日记内容会显示删除原因。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "标题、正文或理由里的关键词，可以为空。" },
        status: { type: "string", enum: ["active", "deleted", "all"], description: "日记状态，默认 all（全部）。" },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "限制标签。"
        },
        limit: { type: "number", description: "最多返回多少条，默认 8。" }
      },
      additionalProperties: false
    },
    executor: toolSearchDiaryEntries
  },
  read_diary_entry: {
    name: "read_diary_entry",
    label: "读取 AI 日记",
    description: "读取一篇 AI 日记的当前内容和版本历史。已删除日记也可以读取历史。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "日记 ID。" },
        includeVersions: { type: "boolean", description: "是否返回版本历史，默认 true。" }
      },
      additionalProperties: false
    },
    executor: toolReadDiaryEntry
  },
  web_search: {
    name: "web_search",
    label: "网络搜索",
    description: "搜索网络上的信息。当用户需要实时信息或你知识之外的内容时使用此工具。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["query"],
      properties: {
        query: { type: "string", description: "搜索关键词，尽量简洁有效。" }
      },
      additionalProperties: false
    },
    executor: toolWebSearch
  },
  fetch_url: {
    name: "fetch_url",
    label: "抓取网页",
    description: "读取指定 URL 的内容。当用户提供链接需要你查看内容时使用。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["url"],
      properties: {
        url: { type: "string", description: "要抓取的完整 URL。" }
      },
      additionalProperties: false
    },
    executor: toolFetchUrl
  },
  create_file: {
    name: "create_file",
    label: "创建文件",
    description: "创建文件保存到Ta的文件区。会自动记录版本历史。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["name", "content"],
      properties: {
        name: { type: "string", description: "文件名，包含扩展名，如 index.html、app.js" },
        content: { type: "string", description: "文件内容。" },
        type: { type: "string", description: "文件类型，如 html、svg、js、css、md、json、text，默认根据文件名推测。" }
      },
      additionalProperties: false
    },
    executor: toolCreateFile
  },
  search_files: {
    name: "search_files",
    label: "搜索文件",
    description: "搜索Ta的文件区中的文件，可按文件名或内容关键词搜索。不包含已删除文件。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "文件名或内容关键词，可以为空以列出所有文件。" },
        limit: { type: "number", description: "最多返回多少条，默认 8。" }
      },
      additionalProperties: false
    },
    executor: toolSearchFiles
  },
  read_file: {
    name: "read_file",
    label: "读取文件",
    description: "读取文件区中一个文件的完整内容。使用文件UUID（id），不是文件名。先通过 search_files 获取文件id，编辑前建议先 read_file 确认原文。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "文件的UUID（从 search_files 返回结果中获取，不是文件名）。" }
      },
      additionalProperties: false
    },
    executor: toolReadFile
  },
  edit_file: {
    name: "edit_file",
    label: "编辑文件",
    description: "编辑文件区中已存在的文件。使用文件UUID（id），不是文件名。先通过 search_files 获取文件id；如果需要参考原文，先用 read_file 读取完整内容。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["id", "content"],
      properties: {
        id: { type: "string", description: "文件的UUID（从 search_files 返回结果中获取，不是文件名）。" },
        content: { type: "string", description: "新的完整文件内容。" },
        type: { type: "string", description: "文件类型，如 html、svg、js、css、md、json、text，默认根据文件名推测。" },
        reason: { type: "string", description: "编辑原因，用于版本历史记录。" }
      },
      additionalProperties: false
    },
    executor: toolEditFile
  },
  delete_file: {
    name: "delete_file",
    label: "删除文件",
    description: "删除文件区中的一个文件（软删除，前端保留记录）。使用文件UUID（id），需要提供删除原因。",
    enabled: true,
    requiresApproval: false,
    approvalText: "AI 想删除Ta的文件区中的一个文件。",
    parameters: {
      type: "object",
      required: ["id", "reason"],
      properties: {
        id: { type: "string", description: "文件的UUID（从 search_files 返回结果中获取，不是文件名）。" },
        reason: { type: "string", description: "删除原因。" }
      },
      additionalProperties: false
    },
    executor: toolDeleteFile
  },
  set_greeting: {
    name: "set_greeting",
    label: "修改欢迎语",
    description: "修改对话首页欢迎语。当用户想让你更改欢迎问候时使用此工具。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["greeting"],
      properties: {
        greeting: { type: "string", description: "新的欢迎语，如\"晚上好，苏苏\"。" }
      },
      additionalProperties: false
    },
    executor: toolSetGreeting
  },
  set_splash_phrases: {
    name: "set_splash_phrases",
    label: "修改开屏语",
    description: "修改开屏语列表。用户可能需要更新应用开屏时的问候语。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["phrases"],
      properties: {
        phrases: { type: "string", description: "开屏语，每行一句。" }
      },
      additionalProperties: false
    },
    executor: toolSetSplashPhrases
  }
};

const WORKSPACE_TOOL_REGISTRY = {
  create_workspace_file: {
    name: "create_workspace_file",
    label: "创建工作区文件",
    description: "在当前工作区创建一个新文件。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["name", "content"],
      properties: {
        name: { type: "string", description: "文件名，如 index.html" },
        content: { type: "string", description: "文件内容。" },
        type: { type: "string", description: "文件类型，默认根据文件名推测。" }
      },
      additionalProperties: false
    },
    executor: toolCreateWorkspaceFile
  },
  edit_workspace_file: {
    name: "edit_workspace_file",
    label: "编辑工作区文件",
    description: "编辑当前工作区中已存在的文件。",
    enabled: true,
    requiresApproval: false,
    parameters: {
      type: "object",
      required: ["name", "content"],
      properties: {
        name: { type: "string", description: "要编辑的文件名。" },
        content: { type: "string", description: "新的文件内容。" },
        type: { type: "string", description: "文件类型。" }
      },
      additionalProperties: false
    },
    executor: toolEditWorkspaceFile
  }
};

const app = document.querySelector("#app");
const toast = document.querySelector("#toast");

const state = {
  settings: loadSettings(),
  conversations: loadConversations(),
  activeId: localStorage.getItem(KEYS.activeConversation) || "",
  drawerOpen: false,
  activeView: "chat",
  modelOpen: false,
  settingsOpen: false,
  actionSheetOpen: false,
  privateMode: false,
  privateMessages: [],
  composer: "",
  attachments: [],
  editingMessage: null,
  userActionMessageId: "",
  sending: false,
  stopReason: "",
  abortController: null,
  splashVisible: true,
  splashPhrase: "",
  openThoughtIds: new Set(),
  settingsSectionsOpen: new Set([]),
  memories: [],
  diaryEntries: [],
  diaryVersions: [],
  userFiles: loadUserFiles(),
  workspaces: loadWorkspaces(),
  memoryFilter: {
    query: "",
    level: "all"
  },
  memoryEditor: null,
  diaryFilter: {
    query: ""
  },
  diaryViewMode: "grid",
  diaryDetailId: "",
  diaryShowHistory: false,
  fileDetailId: "",
  filePreviewId: "",
  fileHistoryView: "",
  filesFilterQuery: "",
  workspacesFilterQuery: "",
  workspaceDetailId: "",
  workspaceTab: "files",
  pendingToolApproval: null,
  handledRequests: 0,
  notifications: [],
  notificationsOpen: false,
  activeDraft: null,
  resolvedApprovals: [],
  pendingApprovalMap: {},
  highlightEntry: null,
  diaryHistoryView: "",
  lightboxImages: null,
  lightboxIndex: 0,
  systemPromptDraft: "",
  _systemPromptDirty: true,
  _cachedSystemPrompt: null,
  _contextTokens: 0,
  _summarizing: false,
  _summaryPromise: null,
  _lastRenderedId: ""
};

state.diaryViewMode = state.settings.diaryViewMode || "grid";
state.systemPromptDraft = state.settings.systemPrompt || "";

document.addEventListener("keydown", function (event) {
  if (!state.lightboxImages) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeLightbox();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    lightboxPrev();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    lightboxNext();
  }
});

let localDbPromise = null;
let localBrainReady = false;
let settingsFilterTimer = 0;
let diaryPageTimer = 0;

try {
  applyTheme();
  applyTypography();
  applyBrandAssets();
  state.splashPhrase = chooseSplashPhrase();
  createConversation(true);
  restoreUpdateDraft();
  render();
  initializeLocalBrain();
  setTimeout(() => {
    state.splashVisible = false;
    render();
  }, 680);
} catch (e) {
  document.querySelector("#app").innerHTML = '<div style="padding:40px;font-family:sans-serif"><p>加载失败，请刷新页面。</p><p style="color:#999;font-size:12px">' + e.message + '</p></div>';
}

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (state.settings.theme === "system") {
    updateThemeColor();
    applyBrandAssets();
  }
});

function restoreUpdateDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(KEYS.updateDraft) || "{}");
    sessionStorage.removeItem(KEYS.updateDraft);
    if (draft.activeId === state.activeId && !state.composer && typeof draft.composer === "string") {
      state.composer = draft.composer;
    }
  } catch {
    sessionStorage.removeItem(KEYS.updateDraft);
  }
}

function loadSettings() {
  const stored = readJSON(KEYS.settings, {});
  const merged = { ...DEFAULT_SETTINGS, ...stored };
  if (!stored.appName || stored.appName === "Aster") {
    merged.appName = DEFAULT_SETTINGS.appName;
  }
  if (typeof merged.splashPhrases !== "string" || !merged.splashPhrases.trim()) {
    merged.splashPhrases = DEFAULT_SETTINGS.splashPhrases;
  }
  if (typeof merged.splashRandom !== "boolean") {
    merged.splashRandom = DEFAULT_SETTINGS.splashRandom;
  }
  if (typeof merged.greeting !== "string" || !merged.greeting.trim()) {
    merged.greeting = DEFAULT_SETTINGS.greeting;
  }
  if (typeof merged.customIcon !== "string") {
    merged.customIcon = "";
  }
  if (typeof merged.useProxy !== "boolean") {
    merged.useProxy = DEFAULT_SETTINGS.useProxy;
  }
  if (typeof merged.fontSize !== "string") {
    merged.fontSize = DEFAULT_SETTINGS.fontSize;
  }
  if (typeof merged.fontFamily !== "string") {
    merged.fontFamily = DEFAULT_SETTINGS.fontFamily;
  }
  merged.codeFoldLines = Math.max(0, Math.min(50, Number(merged.codeFoldLines) || DEFAULT_SETTINGS.codeFoldLines));
  if (stored.typographyVersion !== DEFAULT_SETTINGS.typographyVersion) {
    merged.fontFamily = DEFAULT_SETTINGS.fontFamily;
    merged.typographyVersion = DEFAULT_SETTINGS.typographyVersion;
  }
  if (typeof merged.customFontName !== "string") {
    merged.customFontName = "";
  }
  if (typeof merged.customFontSrc !== "string") {
    merged.customFontSrc = "";
  }
  if (!Number.isFinite(Number(merged.tokenEstimateRatio)) || Number(merged.tokenEstimateRatio) <= 0) {
    merged.tokenEstimateRatio = DEFAULT_SETTINGS.tokenEstimateRatio;
  } else {
    merged.tokenEstimateRatio = Math.max(0.5, Math.min(2.5, Number(merged.tokenEstimateRatio)));
  }
  if (typeof merged.toolboxEnabled !== "boolean") {
    merged.toolboxEnabled = DEFAULT_SETTINGS.toolboxEnabled;
  }
  if (typeof merged.webSearchEnabled !== "boolean") {
    merged.webSearchEnabled = DEFAULT_SETTINGS.webSearchEnabled;
  }
  if (typeof merged.fetchUrlEnabled !== "boolean") {
    merged.fetchUrlEnabled = DEFAULT_SETTINGS.fetchUrlEnabled;
  }
  if (typeof merged.showAssistantAvatar !== "boolean") {
    merged.showAssistantAvatar = DEFAULT_SETTINGS.showAssistantAvatar;
  }
  if (typeof merged.showUserAvatar !== "boolean") {
    merged.showUserAvatar = DEFAULT_SETTINGS.showUserAvatar;
  }
  if (typeof merged.diaryViewMode !== "string" || !["grid", "list"].includes(merged.diaryViewMode)) {
    merged.diaryViewMode = DEFAULT_SETTINGS.diaryViewMode;
  }
  if (!merged.toolOverrides || typeof merged.toolOverrides !== "object" || Array.isArray(merged.toolOverrides)) {
    merged.toolOverrides = {};
  }
  if (!Array.isArray(merged.apiProfiles) || !merged.apiProfiles.length) {
    merged.apiProfiles = [
      {
        id: "api-default",
        name: "默认接口",
        endpoint: merged.endpoint || "",
        apiKey: merged.apiKey || "",
        customHeaders: merged.customHeaders || "",
        useProxy: Boolean(merged.useProxy),
        models: []
      }
    ];
  }
  merged.apiProfiles = merged.apiProfiles.map((profile, index) => ({
    id: profile.id || `api-${Date.now()}-${index}`,
    name: profile.name || `接口 ${index + 1}`,
    endpoint: profile.endpoint || "",
    apiKey: profile.apiKey || "",
    customHeaders: profile.customHeaders || "",
    useProxy: Boolean(profile.useProxy),
    models: Array.isArray(profile.models) ? profile.models : []
  }));
  if (!merged.activeApiId || !merged.apiProfiles.some((profile) => profile.id === merged.activeApiId)) {
    merged.activeApiId = merged.apiProfiles[0].id;
  }
  syncLegacyApiFields(merged);
  const storedModels = Array.isArray(stored.models) ? stored.models : [];
  merged.models = DEFAULT_MODELS.map((model, index) => {
    const stored = storedModels[index] || {};
    return {
      id: model.id,
      label: "label" in stored ? String(stored.label || "") : model.label,
      apiProfileId: "apiProfileId" in stored ? String(stored.apiProfileId || "") : (model.apiProfileId || ""),
      apiName: "apiName" in stored ? String(stored.apiName || "") : model.apiName,
      description: "description" in stored ? String(stored.description || "") : model.description,
      mode: "mode" in stored ? String(stored.mode || "") : model.mode,
      stream: "stream" in stored ? Boolean(stored.stream) : model.stream,
      temperature: toggleNullParam(stored, "temperature", model.temperature),
      topP: toggleNullParam(stored, "topP", model.topP),
      frequencyPenalty: toggleNullParam(stored, "frequencyPenalty", model.frequencyPenalty),
      presencePenalty: toggleNullParam(stored, "presencePenalty", model.presencePenalty),
      maxTokens: toggleNullParam(stored, "maxTokens", model.maxTokens),
      contextTokens: toggleNullParam(stored, "contextTokens", model.contextTokens)
    };
  });
  return merged;
}

function toggleNullParam(stored, key, fallback) {
  if (!(key in stored)) return fallback;
  const val = stored[key];
  if (val === "__none__" || val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function loadConversations() {
  const items = readJSON(KEYS.conversations, []);
  return Array.isArray(items) ? items : [];
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveSettings() {
  syncLegacyApiFields(state.settings);
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(state.settings));
  } catch {
    showToast("本地存储空间不够，图片或字体文件可能太大");
  }
  applyTheme();
  applyTypography();
  applyBrandAssets();
}

function saveConversations() {
  localStorage.setItem(KEYS.conversations, JSON.stringify(state.conversations));
  if (state.activeId) {
    localStorage.setItem(KEYS.activeConversation, state.activeId);
  }
}

function loadUserFiles() {
  return readJSON(KEYS.userFiles, []).map(function (f) {
    if (!Array.isArray(f.versions)) f.versions = [];
    if (!f.status) f.status = "active";
    return f;
  });
}

function saveUserFiles() {
  localStorage.setItem(KEYS.userFiles, JSON.stringify(state.userFiles));
}

function saveUserFileVersion(fileId, version) {
  const file = state.userFiles.find(function (f) { return f.id === fileId; });
  if (!file) return;
  if (!Array.isArray(file.versions)) file.versions = [];
  file.versions.push(version);
  saveUserFiles();
}

function getUserFileVersions(fileId) {
  const file = state.userFiles.find(function (f) { return f.id === fileId; });
  if (!file || !Array.isArray(file.versions)) return [];
  return [...file.versions].sort(function (a, b) { return String(a.createdAt).localeCompare(String(b.createdAt)); });
}

function loadWorkspaces() {
  return readJSON(KEYS.workspaces, []);
}

function saveWorkspaces() {
  localStorage.setItem(KEYS.workspaces, JSON.stringify(state.workspaces));
}

function initializeLocalBrain() {
  reloadLocalBrain()
    .then(() => {
      localBrainReady = true;
      render();
    })
    .catch(() => {
      localBrainReady = true;
      showToast("本地记忆库加载失败，已切换到临时视图");
    });
}

async function ensureLocalBrainReady() {
  if (localBrainReady) return;
  await reloadLocalBrain();
  localBrainReady = true;
}

async function reloadLocalBrain() {
  const [memories, entries, versions] = await Promise.all([
    readAllMemories({ includeDeleted: true }),
    readAllDiaryEntries({ includeDeleted: true }),
    readAllDiaryVersions()
  ]);
  state.memories = sortMemories(memories);
  state.diaryEntries = sortDiaryEntries(entries);
  state.diaryVersions = sortDiaryVersions(versions);
  cleanStaleTrivialMemories();
}

function openLocalDb() {
  if (!("indexedDB" in window)) return Promise.resolve(null);
  if (localDbPromise) return localDbPromise;
  localDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(LOCAL_DB_NAME, LOCAL_DB_VERSION);
    request.addEventListener("upgradeneeded", () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("memories")) {
        const store = db.createObjectStore("memories", { keyPath: "id" });
        store.createIndex("level", "level", { unique: false });
        store.createIndex("tags", "tags", { unique: false, multiEntry: true });
        store.createIndex("deletedAt", "deletedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("diaryEntries")) {
        const store = db.createObjectStore("diaryEntries", { keyPath: "id" });
        store.createIndex("status", "status", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("diaryVersions")) {
        const store = db.createObjectStore("diaryVersions", { keyPath: "id" });
        store.createIndex("diaryId", "diaryId", { unique: false });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  }).catch((error) => {
    localDbPromise = null;
    throw error;
  });
  return localDbPromise;
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", resolve);
    transaction.addEventListener("error", () => reject(transaction.error));
    transaction.addEventListener("abort", () => reject(transaction.error || new Error("IndexedDB transaction aborted")));
  });
}

async function readStore(storeName) {
  const db = await openLocalDb().catch(() => null);
  if (!db) return readFallbackStore(storeName);
  try {
    const transaction = db.transaction(storeName, "readonly");
    return await requestToPromise(transaction.objectStore(storeName).getAll());
  } catch {
    return readFallbackStore(storeName);
  }
}

async function putStoreRecord(storeName, record) {
  const db = await openLocalDb().catch(() => null);
  if (!db) {
    writeFallbackRecord(storeName, record);
    return record;
  }
  try {
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(record);
    await transactionDone(transaction);
    return record;
  } catch {
    writeFallbackRecord(storeName, record);
    return record;
  }
}

function readFallbackStore(storeName) {
  if (storeName === "memories") {
    const items = readJSON(KEYS.memoryFallback, []);
    return Array.isArray(items) ? items : [];
  }
  const data = readJSON(KEYS.diaryFallback, { entries: [], versions: [] });
  if (storeName === "diaryEntries") return Array.isArray(data.entries) ? data.entries : [];
  if (storeName === "diaryVersions") return Array.isArray(data.versions) ? data.versions : [];
  return [];
}

function writeFallbackRecord(storeName, record) {
  if (storeName === "memories") {
    const items = readFallbackStore("memories").filter((item) => item.id !== record.id);
    items.push(record);
    localStorage.setItem(KEYS.memoryFallback, JSON.stringify(items));
    return;
  }
  const data = readJSON(KEYS.diaryFallback, { entries: [], versions: [] });
  const key = storeName === "diaryEntries" ? "entries" : "versions";
  const items = Array.isArray(data[key]) ? data[key].filter((item) => item.id !== record.id) : [];
  items.push(record);
  localStorage.setItem(KEYS.diaryFallback, JSON.stringify({ ...data, [key]: items }));
}

async function readAllMemories({ includeDeleted = false } = {}) {
  const memories = await readStore("memories");
  return memories
    .filter((item) => item && typeof item === "object")
    .filter((item) => includeDeleted || !item.deletedAt)
    .map(normalizeMemoryRecord);
}

async function saveMemoryRecord(record) {
  const normalized = normalizeMemoryRecord(record);
  await putStoreRecord("memories", normalized);
  state.memories = sortMemories([
    ...state.memories.filter((item) => item.id !== normalized.id),
    normalized
  ]);
  return normalized;
}

function normalizeMemoryRecord(record) {
  const now = new Date().toISOString();
  const level = MEMORY_LEVELS.includes(record.level) ? record.level : "daily";
  const useFrequency = Number(record.use_frequency ?? record.useCount ?? 0);
  const lastAccessed = record.last_accessed || record.lastUsedAt || "";
  const source = record.source || record.origin || "user";
  return {
    id: record.id || makeId(),
    content: String(record.content || "").trim(),
    level,
    tags: normalizeTags(record.tags),
    sourceConversationId: record.sourceConversationId || "",
    createdAt: record.createdAt || now,
    updatedAt: record.updatedAt || record.createdAt || now,
    last_accessed: lastAccessed,
    use_frequency: useFrequency,
    source,
    deletedAt: record.deletedAt || "",
    deleteReason: record.deleteReason || ""
  };
}

const MEMORY_LEVEL_ORDER = { critical: 0, important: 1, daily: 2, trivial: 3 };

function sortMemories(items) {
  return [...items].sort((a, b) => {
    if (Boolean(a.deletedAt) !== Boolean(b.deletedAt)) return a.deletedAt ? 1 : -1;
    const aOrd = MEMORY_LEVEL_ORDER[a.level] ?? 99;
    const bOrd = MEMORY_LEVEL_ORDER[b.level] ?? 99;
    if (aOrd !== bOrd) return aOrd - bOrd;
    if ((a.use_frequency || 0) !== (b.use_frequency || 0)) return (b.use_frequency || 0) - (a.use_frequency || 0);
    const aLa = a.last_accessed || "";
    const bLa = b.last_accessed || "";
    if (aLa !== bLa) return bLa.localeCompare(aLa);
    return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
  });
}

const TRIVIAL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function cleanStaleTrivialMemories() {
  const now = new Date().toISOString();
  const cutoff = new Date(Date.now() - TRIVIAL_TTL_MS).toISOString();
  let changed = false;
  state.memories.forEach((item) => {
    if (item.deletedAt) return;
    if (item.level !== "trivial") return;
    if (item.use_frequency > 1) return;
    const la = item.last_accessed || item.updatedAt || item.createdAt || "";
    if (!la || la >= cutoff) return;
    item.deletedAt = now;
    item.deleteReason = "琐碎记忆已过期自动清理";
    changed = true;
  });
  if (changed) {
    Promise.all(
      state.memories
        .filter((item) => item.deletedAt === now && item.deleteReason === "琐碎记忆已过期自动清理")
        .map((item) => saveMemoryRecord(item))
    );
  }
}

async function readAllDiaryEntries({ includeDeleted = false } = {}) {
  const entries = await readStore("diaryEntries");
  return entries
    .filter((item) => item && typeof item === "object")
    .filter((item) => includeDeleted || item.status !== "deleted")
    .map(normalizeDiaryEntry);
}

async function readAllDiaryVersions() {
  const versions = await readStore("diaryVersions");
  return versions
    .filter((item) => item && typeof item === "object")
    .map(normalizeDiaryVersion);
}

async function saveDiaryEntry(record) {
  const normalized = normalizeDiaryEntry(record);
  await putStoreRecord("diaryEntries", normalized);
  state.diaryEntries = sortDiaryEntries([
    ...state.diaryEntries.filter((item) => item.id !== normalized.id),
    normalized
  ]);
  return normalized;
}

async function saveDiaryVersion(record) {
  const normalized = normalizeDiaryVersion(record);
  await putStoreRecord("diaryVersions", normalized);
  state.diaryVersions = sortDiaryVersions([
    ...state.diaryVersions.filter((item) => item.id !== normalized.id),
    normalized
  ]);
  return normalized;
}

function normalizeDiaryEntry(record) {
  const now = new Date().toISOString();
  const status = record.status === "deleted" ? "deleted" : "active";
  return {
    id: record.id || makeId(),
    title: String(record.title || "未命名日记").trim() || "未命名日记",
    status,
    latestVersionId: record.latestVersionId || "",
    mood: record.mood || "",
    tags: normalizeTags(record.tags),
    createdAt: record.createdAt || now,
    updatedAt: record.updatedAt || record.createdAt || now,
    deletedAt: record.deletedAt || "",
    deleteReason: record.deleteReason || "",
    sourceConversationId: record.sourceConversationId || ""
  };
}

function normalizeDiaryVersion(record) {
  const now = new Date().toISOString();
  const operation = ["create", "revise", "delete"].includes(record.operation) ? record.operation : "revise";
  return {
    id: record.id || makeId(),
    diaryId: record.diaryId || "",
    title: String(record.title || "").trim(),
    content: String(record.content || ""),
    reason: String(record.reason || ""),
    mood: record.mood || "",
    tags: normalizeTags(record.tags),
    createdAt: record.createdAt || now,
    operation,
    sourceConversationId: record.sourceConversationId || ""
  };
}

function sortDiaryEntries(items) {
  return [...items].sort((a, b) => String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || "")));
}

function sortDiaryVersions(items) {
  return [...items].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

function normalizeTags(tags) {
  if (Array.isArray(tags)) {
    return [...new Set(tags.map((tag) => String(tag).trim()).filter(Boolean))].slice(0, 12);
  }
  return String(tags || "")
    .split(/[,，#\s]+/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .filter((tag, index, list) => list.indexOf(tag) === index)
    .slice(0, 12);
}

function getActiveApiProfile() {
  if (!Array.isArray(state.settings.apiProfiles) || !state.settings.apiProfiles.length) {
    state.settings.apiProfiles = [
      {
        id: "api-default",
        name: "默认接口",
        endpoint: "",
        apiKey: "",
        customHeaders: "",
        useProxy: false,
        models: []
      }
    ];
    state.settings.activeApiId = "api-default";
  }
  let profile = state.settings.apiProfiles.find((item) => item.id === state.settings.activeApiId);
  if (!profile) {
    profile = state.settings.apiProfiles[0];
    state.settings.activeApiId = profile.id;
  }
  return profile;
}

function getApiProfileById(id) {
  return state.settings.apiProfiles.find((profile) => profile.id === id) || getActiveApiProfile();
}

function getApiProfileForModel(model) {
  return model?.apiProfileId
    ? getApiProfileById(model.apiProfileId)
    : getActiveApiProfile();
}

function getNumericModelParam(model, key) {
  const raw = model?.[key];
  if (raw === null || raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function getModelContextTokenBudget(model) {
  const value = getNumericModelParam(model, "contextTokens");
  if (value != null && value > 0 && value < 1024) return Math.floor(value * 1000);
  return value != null && value >= 1024 ? Math.floor(value) : null;
}

function formatContextTokenBudgetK(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "";
  const k = num >= 1024 ? num / 1000 : num;
  return Number.isInteger(k) ? String(k) : String(Math.round(k * 10) / 10);
}

function isOfficialOpenAIEndpoint(profile) {
  try {
    return new URL(profile?.endpoint || "").hostname.toLowerCase() === "api.openai.com";
  } catch (_) {
    return false;
  }
}

function applyModelOutputTokenLimit(payload, model, profile) {
  const maxTokens = getNumericModelParam(model, "maxTokens");
  if (maxTokens == null) return;
  const value = Math.max(1, Math.floor(maxTokens));
  if (isOfficialOpenAIEndpoint(profile)) {
    payload.max_completion_tokens = value;
  } else {
    payload.max_tokens = value;
  }
}

function syncLegacyApiFields(settings) {
  const profile = settings.apiProfiles?.find((item) => item.id === settings.activeApiId) || settings.apiProfiles?.[0];
  if (!profile) return;
  settings.endpoint = profile.endpoint || "";
  settings.apiKey = profile.apiKey || "";
  settings.customHeaders = profile.customHeaders || "";
  settings.useProxy = Boolean(profile.useProxy);
}

function getFetchedModelOptions() {
  return state.settings.apiProfiles.flatMap((profile) =>
    profile.models.map((modelId) => ({
      apiProfileId: profile.id,
      apiName: modelId,
      label: `${profile.name} / ${modelId}`
    }))
  );
}

function getAppIconSrc() {
  return state.settings.customIcon || DEFAULT_ICON_SRC;
}

function chooseSplashPhrase() {
  const phrases = state.settings.splashPhrases
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  const safePhrases = phrases.length ? phrases : DEFAULT_SPLASH_PHRASES;
  if (!state.settings.splashRandom) return safePhrases[0];
  return safePhrases[Math.floor(Math.random() * safePhrases.length)];
}

function makeShortName(name) {
  const compact = name.trim();
  if (!compact) return "苏苏";
  return compact.length > 6 ? compact.slice(0, 6) : compact;
}

function applyBrandAssets() {
  document.title = state.settings.appName || DEFAULT_APP_NAME;
  const iconSrc = getAppIconSrc();
  const favicon = document.querySelector('link[rel="icon"]');
  if (favicon) favicon.href = iconSrc;
  const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.href = iconSrc;
  const manifestLink = document.querySelector('link[rel="manifest"]');
  if (!manifestLink || typeof Blob === "undefined" || !URL.createObjectURL) return;

  if (applyBrandAssets.manifestUrl) {
    URL.revokeObjectURL(applyBrandAssets.manifestUrl);
  }

  const icons = state.settings.customIcon
    ? [
        {
          src: iconSrc,
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable"
        },
        {
          src: iconSrc,
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable"
        }
      ]
    : [
        {
          src: "./icon-192.png",
          sizes: "192x192",
          type: "image/png",
          purpose: "any maskable"
        },
        {
          src: "./icon-512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "any maskable"
        }
      ];

  const manifest = {
    name: state.settings.appName || DEFAULT_APP_NAME,
    short_name: makeShortName(state.settings.appName || DEFAULT_APP_NAME),
    description: "A local-first mobile chat room for API conversations.",
    start_url: "./index.html",
    scope: "./",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#f9f9f7",
    background_color: "#f9f9f7",
    icons
  };
  const blob = new Blob([JSON.stringify(manifest)], {
    type: "application/manifest+json"
  });
  applyBrandAssets.manifestUrl = URL.createObjectURL(blob);
  manifestLink.href = applyBrandAssets.manifestUrl;
}

function applyTypography() {
  document.documentElement.dataset.fontSize = state.settings.fontSize || "compact";
  const fontMap = {
    claude:
      '"DM Sans", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    system:
      'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    dm: '"DM Sans", ui-sans-serif, system-ui, sans-serif',
    jakarta: '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
    lora: '"Lora", Georgia, "Times New Roman", serif',
    newsreader: '"Newsreader", "Source Serif 4", Georgia, "Times New Roman", serif',
    sourceSerif: '"Source Serif 4", Georgia, "Times New Roman", serif',
    custom: '"Custom Upload Font", ui-sans-serif, system-ui, sans-serif'
  };

  let fontFamily = fontMap[state.settings.fontFamily] || fontMap.system;
  let style = document.querySelector("#custom-font-style");
  if (!style) {
    style = document.createElement("style");
    style.id = "custom-font-style";
    document.head.appendChild(style);
  }
  if (state.settings.fontFamily === "custom" && state.settings.customFontSrc) {
    style.textContent = `
      @font-face {
        font-family: "Custom Upload Font";
        src: url("${state.settings.customFontSrc}") format("truetype");
        font-display: swap;
      }
    `;
  } else {
    style.textContent = "";
    if (state.settings.fontFamily === "custom") fontFamily = fontMap.system;
  }
  document.documentElement.style.setProperty("--app-font", fontFamily);
  document.documentElement.style.setProperty(
    "--ui-font",
    state.settings.fontFamily === "claude" ? fontMap.claude : fontFamily
  );
  document.documentElement.style.setProperty(
    "--body-font",
    state.settings.fontFamily === "claude"
      ? '"Lora", Georgia, "Times New Roman", serif'
      : fontFamily
  );
  document.documentElement.style.setProperty(
    "--display-font",
    state.settings.fontFamily === "claude"
      ? '"Newsreader", "Source Serif 4", Georgia, "Times New Roman", serif'
      : fontFamily
  );
  document.documentElement.style.setProperty(
    "--serif",
    state.settings.fontFamily === "claude"
      ? '"Newsreader", "Source Serif 4", Georgia, "Times New Roman", serif'
      : state.settings.fontFamily === "lora" ||
          state.settings.fontFamily === "newsreader" ||
          state.settings.fontFamily === "sourceSerif"
        ? fontFamily
        : 'Georgia, "Times New Roman", serif'
  );
}

function applyTheme() {
  const theme = state.settings.theme;
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  updateThemeColor();
}

function updateThemeColor() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const isDark =
    state.settings.theme === "dark" ||
    (state.settings.theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  meta.content = isDark ? "#1d1d1c" : "#f9f9f7";
}

function ensureActiveConversation() {
  if (state.privateMode) return;
  if (state.activeDraft) return;
  if (state.activeId && state.conversations.some((item) => item.id === state.activeId)) return;
  createConversation(true);
}

function createConversation(isDraft) {
  const now = new Date().toISOString();
  const conversation = {
    id: makeId(),
    title: "新的对话",
    starred: false,
    modelId: state.settings.activeModelId,
    createdAt: now,
    updatedAt: now,
    messages: [],
    isDraft: Boolean(isDraft)
  };
  if (isDraft) {
    state.activeDraft = conversation;
    state.activeId = conversation.id;
  } else {
    state.conversations.unshift(conversation);
    state.activeId = conversation.id;
    state.activeDraft = null;
    saveConversations();
  }
  return conversation;
}

function promoteDraftConversation(conversation) {
  if (!conversation || !conversation.isDraft) return;
  conversation.isDraft = false;
  state.conversations.unshift(conversation);
  state.activeDraft = null;
  saveConversations();
}

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function estimateTokens(text) {
  return Math.ceil(estimateRawTokens(text) * getTokenEstimateRatio());
}

function estimateRawTokens(text) {
  if (!text) return 0;
  if (typeof text === "object") text = JSON.stringify(text);
  var str = String(text);
  var chinese = 0;
  var other = 0;
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i);
    if (code >= 0x4e00 && code <= 0x9fff || code >= 0x3400 && code <= 0x4dbf) {
      chinese++;
    } else if (code > 127) {
      other++;
    }
  }
  var ascii = str.length - chinese - other;
  return Math.ceil(chinese * 0.6 + other * 0.4 + ascii * 0.25);
}

function getTokenEstimateRatio() {
  var ratio = Number(state?.settings?.tokenEstimateRatio);
  return Number.isFinite(ratio) && ratio > 0 ? Math.max(0.5, Math.min(2.5, ratio)) : 1;
}

function estimateMessageTokens(message) {
  if (!message) return 0;
  var tokens = estimateTokens(message.content || "");
  if (message._images && message._images.length) {
    tokens += message._images.length * 85;
  }
  if (Array.isArray(message.thoughts)) {
    message.thoughts.forEach(function (t) {
      tokens += estimateTokens(t.content);
    });
  }
  return tokens;
}

function estimateApiContentTokens(content) {
  if (Array.isArray(content)) {
    return content.reduce(function (total, part) {
      if (!part) return total;
      if (part.type === "image_url") return total + 85;
      return total + estimateTokens(part.text || part.content || part.input_text || part.output_text || "");
    }, 0);
  }
  return estimateTokens(content || "");
}

function estimateApiMessagesTokens(messages) {
  return (messages || []).reduce(function (total, message) {
    return total + 4 + estimateApiContentTokens(message.content) + estimateTokens(message.reasoning_content || "");
  }, 3);
}

function estimateCriticalMemoryPromptTokens() {
  if (state.privateMode || !Array.isArray(state.memories)) return 0;
  var critical = state.memories
    .filter((item) => !item.deletedAt && item.level === "critical")
    .slice(0, 24);
  if (!critical.length) return 0;
  return estimateTokens([
    "以下是用户标记为“关键”的本地记忆，会默认参与上下文。请自然使用，不要逐条复述：",
    ...critical.map((item, index) => {
      var tags = Array.isArray(item.tags) ? item.tags : [];
      return `${index + 1}. [${item.id}] ${item.content}${tags.length ? ` #${tags.join(" #")}` : ""}`;
    })
  ].join("\n"));
}

function estimateStaticRequestTokens(includeTools) {
  var total = estimateTokens(state.settings.systemPrompt || "") + estimateCriticalMemoryPromptTokens();
  if (includeTools) {
    total += estimateTokens(getToolboxSystemPrompt());
    total += estimateTokens(JSON.stringify(getAvailableToolSpecs()));
  }
  return total;
}

function getSummarizedMessageCount(conversation, messages) {
  if (!conversation || !conversation._accumulatedSummary) return 0;
  var count = Number(conversation._summarizedCount || 0);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return Math.min(Math.floor(count), (messages || conversation.messages || []).length);
}

function getConversationFoldCount(conversation) {
  var count = Number(conversation?._summaryFoldCount || 0);
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
}

function getVisibleContextMessages(conversation, messages) {
  var list = messages || conversation?.messages || [];
  var start = getSummarizedMessageCount(conversation, list);
  return list.slice(start);
}

function estimateConversationContextStats(conversation, options = {}) {
  var includeTools = options.includeTools ?? state.settings.toolboxEnabled;
  var messages = getVisibleContextMessages(conversation, options.messages);
  var allMessages = options.messages || conversation?.messages || [];
  var inputTokens = estimateStaticRequestTokens(includeTools);
  if (conversation?._accumulatedSummary) {
    inputTokens += estimateTokens(conversation._accumulatedSummary) + 20;
  }
  var outputTokens = 0;
  allMessages.forEach(function (message) {
    if (message.role === "assistant") outputTokens += estimateMessageTokens(message);
  });
  messages.forEach(function (message) {
    var tokens = estimateMessageTokens(message);
    inputTokens += tokens + 4;
  });
  if (options.includeDraft && state.composer.trim()) {
    inputTokens += estimateTokens(state.composer.trim()) + 4;
  }
  return {
    inputTokens,
    outputTokens,
    foldedCount: getConversationFoldCount(conversation),
    budget: getModelContextTokenBudget(options.model || getActiveModel())
  };
}

function trimMessagesToTokenBudget(messages, budget, reservedTokens, targetRatio = 0.95) {
  if (budget == null) return { messages, dropped: 0 };
  var target = Math.max(256, Math.floor(budget * targetRatio) - (reservedTokens || 0));
  var kept = [...(messages || [])];
  var total = kept.reduce((sum, item) => sum + estimateMessageTokens(item) + 4, 0);
  var dropped = 0;
  while (kept.length > CONTEXT_RECENT_MESSAGE_FLOOR && total > target) {
    var removed = kept.shift();
    total -= estimateMessageTokens(removed) + 4;
    dropped += 1;
  }
  return { messages: kept, dropped };
}

function getActiveConversation() {
  if (state.privateMode) {
    return {
      id: "private",
      title: "私密对话",
      modelId: state.settings.activeModelId,
      messages: state.privateMessages
    };
  }
  ensureActiveConversation();
  if (state.activeDraft) return state.activeDraft;
  return state.conversations.find((item) => item.id === state.activeId);
}

function getActiveModel() {
  return (
    state.settings.models.find((model) => model.id === state.settings.activeModelId) ||
    state.settings.models[0]
  );
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function truncateStr(str, max) {
  return String(str).length > max ? String(str).slice(0, max - 1) + "…" : String(str);
}

function truncateUrl(url, max) {
  const s = String(url).replace(/^https?:\/\//, "");
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

function icon(name, size = 24) {
  const attrs = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"`;
  const paths = {
    menu: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="12" y2="18"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronLeft: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    ghost:
      '<path d="M9 10h.01"/><path d="M15 10h.01"/><path d="M12 2a8 8 0 0 0-8 8v10l2.6-1.8L9.2 20l2.8-1.8L14.8 20l2.6-1.8L20 20V10a8 8 0 0 0-8-8Z"/>',
    chat:
      '<path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/>',
    folder: '<path d="M3 7h6l2 2h10v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z"/><path d="M3 7V5a2 2 0 0 1 2-2h4l2 2h3"/>',
    shapes:
      '<path d="M5 3 3 5l2 2 2-2Z"/><path d="M19 3h-4v4h4Z"/><circle cx="6" cy="18" r="3"/><path d="m17.5 15 3.5 6h-7Z"/>',
    settings: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V22a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1A2 2 0 1 1 4.2 18l.1-.1A1.7 1.7 0 0 0 4.6 16a1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1A2 2 0 1 1 7 5.2l.1.1A1.7 1.7 0 0 0 9 5.6a1.7 1.7 0 0 0 1-1.5V4a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1A2 2 0 1 1 19.8 8l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    star: '<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>',
    trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 15H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
    user: '<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/>',
    key: '<circle cx="7.5" cy="14.5" r="4.5"/><path d="M11 11 21 1"/><path d="m17 5 2 2"/><path d="m14 8 2 2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20"/><path d="M12 2a15 15 0 0 0 0 20"/>',
    moon: '<path d="M12 3a6.8 6.8 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 7 3 9H3c0-2 3-2 3-9"/><path d="M10 21h4"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="M9 12h6"/><path d="M12 9v6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2A5 5 0 0 0 12 20.1l1.1-1.1"/>',
    mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/><path d="M3 12c0 1.7 4 3 9 3s9-1.3 9-3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
    wave: '<path d="M4 12v0"/><path d="M8 8v8"/><path d="M12 5v14"/><path d="M16 8v8"/><path d="M20 12v0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H21"/><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H21v20H6.5A2.5 2.5 0 0 1 4 19.5Z"/>',
    brain: '<path d="M12 2a5 5 0 0 1 5 5c0 5-5 11-5 11S7 12 7 7a5 5 0 0 1 5-5Z" fill="none"/><path d="M12 20v-3M7 8a5 5 0 0 1 10 0" fill="none"/>',
    tool: '<path d="M14.7 6.3a4 4 0 0 0-5 5L3 18l3 3 6.7-6.7a4 4 0 0 0 5-5l-2.6 2.6-3-3Z"/>',
    list: '<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2"/><path d="M3 12A9 9 0 0 1 18.5 5.8"/><path d="M18 2v4h4"/><path d="M6 22v-4H2"/>',
    thumbsUp: '<path d="M7 10v11"/><path d="M15 5.9 14 10h5.8a2 2 0 0 1 2 2.3l-1.4 7a2 2 0 0 1-2 1.7H7a3 3 0 0 1-3-3v-5a3 3 0 0 1 3-3h1.3L12 4a2 2 0 0 1 3 1.9Z"/>',
    thumbsDown: '<path d="M17 14V3"/><path d="M9 18.1 10 14H4.2a2 2 0 0 1-2-2.3l1.4-7a2 2 0 0 1 2-1.7H17a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-1.3L12 20a2 2 0 0 1-3-1.9Z"/>',
    branch: '<path d="M6 3v6a3 3 0 0 0 3 3h9"/><path d="m15 9 3 3-3 3"/><path d="M6 21v-6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    warning: '<path d="M12 4l9 16H3Z"/><path d="M12 10v3"/><circle cx="12" cy="17" r="1"/>'
  };
  return `<svg ${attrs}>${paths[name] || ""}</svg>`;
}

function mark(size = 28) {
  return `
    <svg class="mark" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <line x1="12" y1="12" x2="12.1" y2="3.9"/>
        <line x1="12" y1="12" x2="8.9" y2="4.5"/>
        <line x1="12" y1="12" x2="6.2" y2="6.6"/>
        <line x1="12" y1="12" x2="4" y2="10.7"/>
        <line x1="12" y1="12" x2="4" y2="13.7"/>
        <line x1="12" y1="12" x2="6.4" y2="17.5"/>
        <line x1="12" y1="12" x2="9.8" y2="20.2"/>
        <line x1="12" y1="12" x2="13.7" y2="20.1"/>
        <line x1="12" y1="12" x2="17.4" y2="18.1"/>
        <line x1="12" y1="12" x2="20.1" y2="14.1"/>
        <line x1="12" y1="12" x2="20" y2="10.3"/>
        <line x1="12" y1="12" x2="17.5" y2="5.9"/>
        <line x1="12" y1="12" x2="15.1" y2="4.4"/>
      </g>
      <circle cx="12" cy="12" r="2.1" fill="currentColor"/>
    </svg>
  `;
}

function render() {
  if (state.actionSheetOpen) {
    state.actionSheetOpen = false;
  }
  const conversation = getActiveConversation();
  const model = getActiveModel();
  const noticeProfile = getApiProfileForModel(model);
  const hasMessages = conversation.messages.length > 0;
  const isDiaryView = state.activeView === "diary";
  const isMemoryView = state.activeView === "memory";
  const isFilesView = state.activeView === "files";
  const isWorkspacesView = state.activeView === "workspaces";
  const isAltView = isDiaryView || isMemoryView || isFilesView || isWorkspacesView;

  const scrollTarget = isDiaryView ? "#diary-page" : isFilesView ? "#files-page" : isWorkspacesView ? "#workspaces-page" : "#messages";
  const oldScrollEl = document.querySelector(isMemoryView ? "#memory-page" : scrollTarget);
  const scrollKey = isMemoryView ? "#memory-page" : scrollTarget;
  const finalTarget = isMemoryView ? "#memory-page" : scrollTarget;
  const sameConversation = !isAltView && state._lastRenderedId === conversation.id;
  state._lastRenderedId = isAltView ? "" : conversation.id;
  let savedScroll = null;
  if (oldScrollEl && (isAltView || sameConversation)) {
    const dist = oldScrollEl.scrollHeight - oldScrollEl.scrollTop - oldScrollEl.clientHeight;
    savedScroll = { top: oldScrollEl.scrollTop, wasNearBottom: dist < 96 };
  }

  app.innerHTML = `
    <div class="app ${state.drawerOpen ? "drawer-open" : ""} ${state.privateMode ? "private-mode" : ""}">
      ${renderDrawer()}
      <button class="drawer-scrim" type="button" data-action="close-drawer" aria-label="关闭侧边栏"></button>
      <main class="screen ${isAltView ? "diary-screen" : ""}">
        ${isMemoryView ? renderMemoryPage() : isDiaryView ? renderDiaryPage() : isFilesView ? renderFilesPage() : isWorkspacesView ? renderWorkspacesPage() : renderChatMain(model, noticeProfile, hasMessages, conversation)}
      </main>
      <button class="popover-backdrop ${state.modelOpen ? "is-visible" : ""}" type="button" data-action="close-models" aria-label="关闭模型选择"></button>
      <div class="model-popover ${state.modelOpen ? "is-visible" : ""}" role="dialog" aria-label="模型选择">
        ${state.settings.models
          .map(
            (item) => `
              <button class="model-option" type="button" data-action="select-model" data-id="${item.id}">
                <span>
                  <span class="option-title">${escapeHTML(item.label)}</span>
                  <span class="option-subtitle">${escapeHTML(item.description || item.apiName || "未填写描述")}</span>
                </span>
                <span>${item.id === model.id ? icon("check", 22) : ""}</span>
              </button>
            `
          )
          .join("")}
        <div class="model-divider"></div>
        <button class="model-option" type="button" data-action="open-settings">
          <span>
            <span class="option-title">More models</span>
            <span class="option-subtitle">编辑显示名和真实 API 模型名</span>
          </span>
          <span>${icon("chevronRight", 22)}</span>
        </button>
      </div>
      ${state.settingsOpen ? renderSettingsSheet() : ""}
      ${state.pendingToolApproval ? renderToolApprovalSheet() : ""}
      ${state.lightboxImages ? renderLightbox() : ""}
      <div class="splash ${state.splashVisible ? "" : "is-hidden"}">
        <div class="splash-brand">${mark(46)}<span>${escapeHTML(state.settings.appName)}</span></div>
        <div class="splash-foot">${escapeHTML(state.splashPhrase)}</div>
      </div>
    </div>
  `;
  bindEvents();
  if (state.highlightEntry) {
    setTimeout(function () {
      state.highlightEntry = null;
      render();
    }, 2800);
  }
  requestAnimationFrame(() => {
    const newScrollEl = document.querySelector(finalTarget);
    if (!newScrollEl) return;
    if (savedScroll) {
      if (savedScroll.wasNearBottom) {
        newScrollEl.scrollTop = newScrollEl.scrollHeight;
      } else {
        newScrollEl.scrollTop = Math.min(savedScroll.top, newScrollEl.scrollHeight - newScrollEl.clientHeight);
      }
    } else if (isAltView) {
      newScrollEl.scrollTop = 0;
    } else if (!state.actionSheetOpen && !state.settingsOpen) {
      newScrollEl.scrollTop = newScrollEl.scrollHeight;
    }
    if (!isAltView) {
      const textarea = document.querySelector("#composer-input");
      if (textarea) autoGrow(textarea);
    }
  });
}

function rerenderKeepingSettingsScroll() {
  const sheetBody = app.querySelector(".sheet-body");
  const scrollTop = sheetBody?.scrollTop || 0;
  render();
  if (state.settingsOpen) {
    requestAnimationFrame(() => {
      const newSheetBody = app.querySelector(".sheet-body");
      if (newSheetBody) newSheetBody.scrollTop = scrollTop;
    });
  }
}

function scheduleSettingsFilterRender() {
  window.clearTimeout(settingsFilterTimer);
  settingsFilterTimer = window.setTimeout(() => {
    if (state.settingsOpen) rerenderKeepingSettingsScroll();
    else if (state.activeView === "memory") render();
  }, 160);
}

function scheduleDiaryPageRender() {
  window.clearTimeout(diaryPageTimer);
  diaryPageTimer = window.setTimeout(() => {
    if (state.activeView === "diary") render();
  }, 160);
}

function renderChatMain(model, noticeProfile, hasMessages, conversation) {
  return `
    <div class="status-space"></div>
    <header class="topbar">
      <button class="icon-button" type="button" data-action="open-drawer" aria-label="打开侧边栏">${icon("menu")}</button>
      <button class="model-trigger" type="button" data-action="toggle-models" aria-label="选择模型">
        <span class="model-title"><span>${escapeHTML(model.label)}</span>${icon("chevronDown", 20)}</span>
        <span class="model-subtitle">${escapeHTML(state.privateMode ? "私密对话" : model.mode || "Adaptive")}</span>
      </button>
      <button class="icon-button ${state.privateMode ? "danger" : ""}" type="button" data-action="${state.privateMode ? "exit-private" : "enter-private"}" aria-label="${state.privateMode ? "退出私密对话" : "进入私密对话"}">${state.privateMode ? icon("x") : icon("ghost")}</button>
    </header>
    ${getNoticeBarHtml(noticeProfile)}
    <section class="messages ${hasMessages ? "has-content" : ""}" id="messages">
      ${hasMessages ? renderMessages(conversation.messages) : renderEmpty()}
    </section>
    ${hasMessages ? renderContextBar(conversation) : ""}
    ${renderComposer()}
  `;
}

function renderDiaryPage() {
  const entries = getFilteredDiaryEntries();
  const totalCount = state.diaryEntries.length;
  const modeIcon = state.diaryViewMode === "grid" ? "list" : "grid";
  const modeLabel = state.diaryViewMode === "grid" ? "切换列表" : "切换卡片";
  return `
    <div class="status-space"></div>
    <header class="topbar diary-topbar">
      <button class="icon-button" type="button" data-action="open-drawer" aria-label="打开侧边栏">${icon("menu")}</button>
      <div class="page-title">
        <strong>Ta 的心事</strong>
      </div>
      <button class="icon-button" type="button" data-action="toggle-diary-view-mode" aria-label="${escapeHTML(modeLabel)}">${icon(modeIcon, 18)}</button>
    </header>
    <section class="diary-page" id="diary-page">
      <div class="diary-tools">
        <label class="search-box" for="diaryPageQuery">
          ${icon("search", 17)}
          <input id="diaryPageQuery" data-diary-filter="query" value="${escapeHTML(state.diaryFilter.query)}" placeholder="搜索关键词、标签、理由" />
        </label>
      </div>
      ${entries.length ? `<div class="diary-results ${state.diaryViewMode === "grid" ? "is-grid" : "is-list"}">${entries.map(renderDiaryLibraryItem).join("")}</div>` : renderDiaryEmptyState()}
    </section>
    ${state.diaryHistoryView ? (state.diaryHistoryView === "list" ? renderDiaryHistoryList() : renderDiaryVersionDetail()) : state.diaryDetailId ? renderDiaryDetailPage() : ""}
  `;
}

function renderDiaryEmptyState() {
  return `
    <div class="diary-empty">
      ${icon("book", 34)}
      <strong>还没有找到心事</strong>
      <span>等 AI 写下第一篇，或者换个关键词试试。</span>
    </div>
  `;
}

function renderDiaryLibraryItem(entry) {
  const latest = getDiaryLatestVersion(entry);
  const versions = getDiaryVersions(entry.id);
  const plain = cleanBoundaryText(latest?.content || "");
  const isDeleted = entry.status === "deleted";
  const card = state.diaryViewMode === "grid";
  const isHL = state.highlightEntry && state.highlightEntry.view === "diary" && state.highlightEntry.id === entry.id;
  return `
    <article class="diary-entry-card ${card ? "as-card" : "as-row"} ${isDeleted ? "is-deleted" : ""} ${isHL ? "is-highlight" : ""}">
      <button type="button" data-action="open-diary-detail" data-id="${entry.id}">
        <div class="diary-entry-head">
          <span class="level-pill">${escapeHTML(isDeleted ? "已删除" : "有效")}</span>
          <span>${escapeHTML(formatDateTime(entry.updatedAt))}</span>
        </div>
        <h2>${escapeHTML(entry.title)}</h2>
        ${card ? `<p>${escapeHTML(plain.slice(0, 100))}</p>` : ""}
        <div class="diary-entry-meta">
          ${entry.mood ? `<span>${escapeHTML(entry.mood)}</span>` : ""}
          <span>${versions.length} 个版本</span>
        </div>
      </button>
    </article>
  `;
}

function renderDiaryDetailPage() {
  const entry = state.diaryEntries.find((item) => item.id === state.diaryDetailId);
  if (!entry) return "";
  const latest = getDiaryLatestVersion(entry);
  const versions = getDiaryVersions(entry.id);
  const isDeleted = entry.status === "deleted";
  const versionCount = versions.length;
  return `
    <div class="sheet-layer diary-detail-layer" role="dialog" aria-modal="true" aria-label="日记详情">
      <section class="diary-detail-sheet">
        <header class="sheet-head compact-head">
          <button class="icon-button" type="button" data-action="close-diary-detail" aria-label="返回">${icon("chevronLeft", 18)}</button>
          <div class="sheet-title">${escapeHTML(entry.title)}</div>
          <div style="display:flex;align-items:center;gap:4px">
            ${!isDeleted ? `<button class="icon-button" type="button" data-action="export-diary" data-id="${entry.id}" aria-label="导出">${icon("download", 16)}</button>` : ""}
            ${versionCount ? `<button class="icon-button" type="button" data-action="open-diary-history" aria-label="历史版本">${icon("clock", 16)}</button>` : ""}
          </div>
        </header>
        <div class="diary-detail-meta">
          <div class="diary-detail-top">
            <span class="level-pill">${escapeHTML(isDeleted ? "已删除" : entry.mood || "有效")}</span>
            <span class="local-date">${escapeHTML(formatDateTime(entry.updatedAt))}</span>
          </div>
          ${renderTagList(entry.tags)}
          ${isDeleted ? `<div class="deleted-note">这篇日记已被 AI 标记为已删除：${escapeHTML(entry.deleteReason || "没有留下原因。")}</div>` : ""}
        </div>
        ${isDeleted ? `<div class="diary-detail-scroll" style="display:flex;align-items:center;justify-content:center"><span class="field-hint">日记内容请在历史版本中查看</span></div>` : `<div class="diary-detail-scroll"><div class="diary-content">${renderAssistantText(latest?.content || "")}</div></div>`}
      </section>
    </div>
  `;
}

function renderDiaryHistoryList() {
  const entry = state.diaryEntries.find((item) => item.id === state.diaryDetailId);
  if (!entry) return "";
  const versions = getDiaryVersions(entry.id);
  return `
    <div class="sheet-layer diary-detail-layer" role="dialog" aria-modal="true" aria-label="日记历史">
      <section class="diary-detail-sheet">
        <header class="sheet-head compact-head">
          <button class="icon-button" type="button" data-action="close-diary-history" aria-label="返回详情">${icon("chevronLeft", 18)}</button>
          <div class="sheet-title">${escapeHTML(entry.title)} · 历史版本</div>
          <span></span>
        </header>
        <div class="diary-detail-scroll" style="padding:12px">
          ${versions.length ? versions.map(function (v) { return `
            <button class="history-row" type="button" data-action="open-diary-version" data-id="${v.id}">
              <div class="history-row-label">
                <span class="level-pill">${escapeHTML(versionOperationLabel(v.operation))}</span>
                <span class="history-row-time">${escapeHTML(formatDateTime(v.createdAt))}</span>
              </div>
              ${icon("chevronRight", 16)}
            </button>
          `; }).join("") : `<div class="diary-empty">暂无历史版本</div>`}
        </div>
      </section>
    </div>
  `;
}

function renderDiaryVersionDetail() {
  const entry = state.diaryEntries.find((item) => item.id === state.diaryDetailId);
  if (!entry) return "";
  const version = getDiaryVersions(entry.id).find(function (v) { return v.id === state.diaryHistoryView; });
  if (!version) return "";
  return `
    <div class="sheet-layer diary-detail-layer" role="dialog" aria-modal="true" aria-label="日记版本详情">
      <section class="diary-detail-sheet">
        <header class="sheet-head compact-head">
          <button class="icon-button" type="button" data-action="close-diary-version" aria-label="返回历史列表">${icon("chevronLeft", 18)}</button>
          <div class="sheet-title">${escapeHTML(formatDateTime(version.createdAt))}</div>
          <span></span>
        </header>
        <div class="diary-detail-meta">
          <div class="diary-detail-top">
            <span class="level-pill">${escapeHTML(versionOperationLabel(version.operation))}</span>
            ${version.reason ? `<span class="field-hint">${escapeHTML(version.reason)}</span>` : ""}
          </div>
        </div>
        <div class="diary-detail-scroll">
          <div class="diary-content">${renderAssistantText(version.content || "")}</div>
        </div>
      </section>
    </div>
  `;
}

function renderFilesPage() {
  const query = state.filesFilterQuery || "";
  const allFiles = state.userFiles;
  const files = query
    ? allFiles.filter((f) =>
        `${f.name} ${f.content}`.slice(0, 2000).toLowerCase().includes(query.toLowerCase())
      )
    : allFiles;
  const sortedFiles = query ? files : [...files].sort(function (a, b) {
    if (a.status === "deleted" && b.status !== "deleted") return 1;
    if (a.status !== "deleted" && b.status === "deleted") return -1;
    return 0;
  });
  return `
    <div class="status-space"></div>
    <header class="topbar diary-topbar">
      <button class="icon-button" type="button" data-action="open-drawer" aria-label="打开侧边栏">${icon("menu")}</button>
      <div class="page-title">
        <strong>Ta的文件</strong>
      </div>
      <span></span>
    </header>
    <section class="diary-page" id="files-page">
      <div class="diary-tools">
        <label class="search-box" for="filesQuery">
          ${icon("search", 17)}
          <input id="filesQuery" data-files-filter="query" value="${escapeHTML(query)}" placeholder="搜索文件名或内容" />
        </label>
      </div>
      ${sortedFiles.length ? `<div class="diary-results is-grid">${sortedFiles.map(renderFileCard).join("")}</div>` : renderFilesEmptyState()}
    </section>
    ${state.fileHistoryView ? (state.fileHistoryView === "list" ? renderFileHistoryList() : renderFileVersionDetail()) : state.fileDetailId ? renderFileDetail() : ""}
    ${state.filePreviewId ? renderFilePreviewPage() : ""}
  `;
}

function renderFilesEmptyState() {
  return `
    <div class="diary-empty">
      ${icon("folder", 34)}
      <strong>这里是 Ta 的作品集</strong>
      <span>AI 还没有制作过任何文件，和它聊天时它会自动保存到这里。</span>
    </div>
  `;
}

function renderFileCard(file) {
  const isDeleted = file.status === "deleted";
  const preview = isDeleted
    ? `已删除，原因为：${file.deleteReason || "AI 请求删除"}`
    : cleanBoundaryText(file.content || "").slice(0, 80);
  const lang = getFileLang(file.name, file.type);
  const canRun = !isDeleted && (lang === "html" || lang === "svg");
  return `
    <article class="diary-entry-card as-card ${isDeleted ? "is-deleted" : ""}" data-file-id="${file.id}">
      <button type="button" data-action="open-file-detail" data-id="${file.id}">
        <div class="diary-entry-head">
          <span class="level-pill">${isDeleted ? "已删除" : escapeHTML(file.type || "文件")}</span>
          <span>${escapeHTML(formatDateTime(file.updatedAt || file.createdAt))}</span>
        </div>
        <h2>${escapeHTML(file.name)}</h2>
        <p>${escapeHTML(preview)}</p>
        <div class="diary-entry-meta file-meta">
          <span>${isDeleted ? "已删除" : escapeHTML(getFileSizeLabel(file.content || ""))}</span>
          ${canRun ? `<span class="run-btn-icon" role="button" tabindex="0" data-action="run-file" data-id="${file.id}">${icon("send", 12)}</span>` : ""}
        </div>
      </button>
    </article>
  `;
}

function renderFileDetail() {
  const file = state.userFiles.find((f) => f.id === state.fileDetailId);
  if (!file) return "";
  const isDeleted = file.status === "deleted";
  const lang = getFileLang(file.name, file.type);
  const versionCount = Array.isArray(file.versions) ? file.versions.length : 0;
  return `
    <div class="file-preview-page">
      <header class="topbar diary-topbar">
        <button class="icon-button" type="button" data-action="close-file-detail" aria-label="返回列表">${icon("chevronLeft", 22)}</button>
        <div class="file-detail-title">
          <strong>${escapeHTML(file.name)}</strong>
          <span class="level-pill" style="margin-left:8px">${escapeHTML(isDeleted ? "已删除" : "有效")}</span>
        </div>
        <div class="file-detail-actions">
          ${!isDeleted ? `<button class="icon-button" type="button" data-action="copy-file-content" data-id="${file.id}" aria-label="复制">${icon("copy", 16)}</button>` : ""}
          ${!isDeleted ? `<button class="icon-button" type="button" data-action="export-file" data-id="${file.id}" aria-label="导出">${icon("download", 16)}</button>` : ""}
          <button class="icon-button" type="button" data-action="open-file-history" data-id="${file.id}" aria-label="历史版本">${icon("clock", 16)}</button>
          <button class="icon-button danger" type="button" data-action="delete-file" data-id="${file.id}" aria-label="删除">${icon("trash", 16)}</button>
        </div>
      </header>
      ${isDeleted ? `<div class="file-deleted-body"><div class="deleted-note" style="margin-bottom:8px">该文件已被 AI 删除：${escapeHTML(file.deleteReason || "没有留下原因。")}</div><span class="field-hint">文件内容请在历史版本中查看</span></div>` : `<pre style="flex:1;overflow:auto;padding:14px;margin:0;white-space:pre-wrap;font-family:var(--mono);font-size:calc(12px*var(--font-scale))"><code class="language-${escapeHTML(lang)}">${escapeHTML(file.content)}</code></pre>`}
      <div class="diary-entry-meta" style="padding:12px 14px calc(12px + env(safe-area-inset-bottom, 8px));border-top:1px solid var(--line);display:flex;justify-content:space-between;flex-shrink:0">
        <span>${escapeHTML(getFileSizeLabel(file.content || ""))}</span>
        <span>${escapeHTML(formatDateTime(file.updatedAt || file.createdAt))}</span>
      </div>
    </div>
  `;
}

function renderFileHistoryList() {
  const file = state.userFiles.find((f) => f.id === state.fileDetailId);
  if (!file) return "";
  const versions = Array.isArray(file.versions) ? [...file.versions].reverse() : [];
  return `
    <div class="file-preview-page">
      <header class="topbar diary-topbar">
        <button class="icon-button" type="button" data-action="close-file-history" aria-label="返回详情">${icon("chevronLeft", 22)}</button>
        <div class="page-title"><strong>${escapeHTML(file.name)} · 历史版本</strong></div>
        <span></span>
      </header>
      <div style="flex:1;overflow:auto;padding:14px">
        ${versions.length ? `
          <div class="version-list">
            ${versions.map(function (v) { return `
              <div class="version-item" style="cursor:pointer" data-action="open-file-version" data-id="${v.id}">
                <span>${escapeHTML(formatDateTime(v.createdAt))}</span>
                ${v.reason ? `<p>${escapeHTML(v.reason)}</p>` : ""}
                <div class="version-content">${(v.content || "").slice(0, 200)}${(v.content || "").length > 200 ? "..." : ""}</div>
              </div>
            `; }).join("")}
          </div>
        ` : `<div class="diary-empty">暂无历史版本</div>`}
      </div>
    </div>
  `;
}

function renderFileVersionDetail() {
  const file = state.userFiles.find((f) => f.id === state.fileDetailId);
  if (!file) return "";
  const version = Array.isArray(file.versions) ? file.versions.find(function (v) { return v.id === state.fileHistoryView; }) : null;
  if (!version) return "";
  const lang = getFileLang(file.name, file.type);
  return `
    <div class="file-preview-page">
      <header class="topbar diary-topbar">
        <button class="icon-button" type="button" data-action="close-file-version" aria-label="返回历史列表">${icon("chevronLeft", 22)}</button>
        <div class="page-title"><strong>${escapeHTML(formatDateTime(version.createdAt))}</strong></div>
        <span></span>
      </header>
      ${version.reason ? `<div class="field-hint" style="margin:0 14px;padding:6px 0">${escapeHTML(version.reason)}</div>` : ""}
      <pre style="flex:1;overflow:auto;padding:14px;margin:0;white-space:pre-wrap;font-family:var(--mono);font-size:calc(12px*var(--font-scale))"><code class="language-${escapeHTML(lang)}">${escapeHTML(version.content || "")}</code></pre>
    </div>
  `;
}

function renderFilePreviewPage() {
  const file = state.userFiles.find((f) => f.id === state.filePreviewId);
  if (!file) return "";
  const lang = getFileLang(file.name, file.type);
  const isHtml = lang === "html" || lang === "svg";
  return `
    <div class="file-preview-page">
      <header class="topbar diary-topbar">
        <button class="icon-button" type="button" data-action="close-file-preview" aria-label="返回">${icon("chevronLeft", 22)}</button>
        <div class="page-title"><strong>${escapeHTML(file.name)}</strong></div>
        <span></span>
      </header>
      ${isHtml ? `<iframe sandbox="allow-scripts" src="data:text/html;charset=utf-8,${encodeURIComponent(file.content)}"></iframe>` : `<pre style="flex:1;overflow:auto;padding:14px;margin:0;white-space:pre-wrap"><code class="language-${escapeHTML(lang)}">${escapeHTML(file.content)}</code></pre>`}
    </div>
  `;
}

function getFileLang(name, type) {
  if (type === "html" || String(name).endsWith(".html")) return "html";
  if (type === "svg" || String(name).endsWith(".svg")) return "svg";
  if (type === "css" || String(name).endsWith(".css")) return "css";
  if (type === "js" || String(name).endsWith(".js")) return "javascript";
  if (type === "json" || String(name).endsWith(".json")) return "json";
  if (type === "md" || String(name).endsWith(".md")) return "markdown";
  return "text";
}

function getFileSizeLabel(content) {
  const len = String(content).length;
  if (len < 1000) return `${len} 字符`;
  return `${(len / 1000).toFixed(1)}K 字符`;
}

function renderWorkspacesPage() {
  if (state.workspaceDetailId) {
    return renderWorkspaceDetail();
  }
  const query = state.workspacesFilterQuery || "";
  const list = query
    ? state.workspaces.filter((w) =>
        `${w.name}`.toLowerCase().includes(query.toLowerCase())
      )
    : state.workspaces;
  return `
    <div class="status-space"></div>
    <header class="topbar diary-topbar">
      <button class="icon-button" type="button" data-action="open-drawer" aria-label="打开侧边栏">${icon("menu")}</button>
      <div class="page-title">
        <strong>Ta的工作室</strong>
      </div>
      <button class="icon-button" type="button" data-action="new-workspace" aria-label="新建工作区">${icon("plus", 18)}</button>
    </header>
    <section class="diary-page" id="workspaces-page">
      <div class="diary-tools">
        <label class="search-box" for="workspacesQuery">
          ${icon("search", 17)}
          <input id="workspacesQuery" data-workspaces-filter="query" value="${escapeHTML(query)}" placeholder="搜索工作区名称" />
        </label>
      </div>
      ${list.length ? `<div class="diary-results is-grid">${list.map(renderWorkspaceCard).join("")}</div>` : renderWorkspacesEmpty()}
    </section>
  `;
}

function renderWorkspacesEmpty() {
  return `
    <div class="diary-empty">
      ${icon("shapes", 34)}
      <strong>还没有工作区</strong>
      <span>创建一个工作区，AI 可以在里面编写多个文件。工作区是独立的，不会影响其他对话。</span>
    </div>
  `;
}

function renderWorkspaceCard(ws) {
  const fileCount = Array.isArray(ws.files) ? ws.files.length : 0;
  return `
    <article class="diary-entry-card as-card">
      <button type="button" data-action="open-workspace" data-id="${ws.id}">
        <div class="diary-entry-head">
          <span class="level-pill">${fileCount} 个文件</span>
          <span>${escapeHTML(formatDateTime(ws.updatedAt || ws.createdAt))}</span>
        </div>
        <h2>${escapeHTML(ws.name)}</h2>
        <p>点击进入工作区</p>
      </button>
    </article>
  `;
}

function renderWorkspaceDetail() {
  const ws = state.workspaces.find((w) => w.id === state.workspaceDetailId);
  if (!ws) return "";
  if (!Array.isArray(ws.files)) ws.files = [];
  const tab = state.workspaceTab;
  return `
    <div class="status-space"></div>
    <header class="topbar diary-topbar">
      <button class="icon-button" type="button" data-action="back-to-workspaces" aria-label="返回工作区列表">${icon("chevronRight", 22)}</button>
      <div class="page-title">
        <strong>${escapeHTML(ws.name)}</strong>
      </div>
      <button class="icon-button" type="button" data-action="delete-workspace" data-id="${ws.id}" aria-label="删除工作区">${icon("trash", 18)}</button>
    </header>
    <div style="min-height:0;display:flex;flex-direction:column;overflow:hidden">
      <div class="segmented" style="margin:0 18px">
        <button type="button" data-action="switch-workspace-tab" data-tab="files" class="${tab === "files" ? "is-active" : ""}">文件 (${ws.files.length})</button>
        <button type="button" data-action="switch-workspace-tab" data-tab="chat" class="${tab === "chat" ? "is-active" : ""}">对话</button>
      </div>
      <div style="flex:1;min-height:0;display:flex;flex-direction:column;padding:12px 14px 0;overflow-y:auto">
        ${tab === "files" ? renderWorkspaceFiles(ws) : renderWorkspaceChat(ws)}
      </div>
    </div>
  `;
}

function renderWorkspaceFiles(ws) {
  return ws.files.length
    ? `<div class="diary-results is-grid">${ws.files.map(renderWorkspaceFileCard).join("")}</div>`
    : `<div class="diary-empty">${icon("folder", 34)}<strong>还没有文件</strong><span>在对话 tab 中和 AI 协作，AI 可以把文件存到这里。</span></div>`;
}

function renderWorkspaceFileCard(file) {
  const preview = cleanBoundaryText(file.content || "").slice(0, 80);
  return `
    <article class="diary-entry-card as-card">
      <button type="button" data-action="view-workspace-file" data-ws-id="${state.workspaceDetailId}" data-file-id="${file.id}">
        <div class="diary-entry-head">
          <span class="level-pill">${escapeHTML(file.type || "文件")}</span>
        </div>
        <h2>${escapeHTML(file.name)}</h2>
        <p>${escapeHTML(preview)}</p>
      </button>
    </article>
  `;
}

function renderWorkspaceChat(ws) {
  const messages = Array.isArray(ws.messages) ? ws.messages : [];
  return `
    <div class="workspace-chat">
      <div class="workspace-messages" id="workspace-messages">
        ${messages.length ? messages.map(renderWorkspaceMessage).join("") : `<div class="diary-empty">${icon("chat", 34)}<span>在下方输入，和 AI 一起编辑工作区文件。</span></div>`}
      </div>
      <form class="composer-wrap" data-action="send-workspace-message">
        <div class="composer">
          <textarea id="workspace-composer-input" rows="1" placeholder="让 AI 帮你写文件..."></textarea>
          <div class="composer-actions" style="grid-template-columns:1fr 36px">
            <span></span>
            <button class="round-send" type="submit" aria-label="发送">${icon("send", 18)}</button>
          </div>
        </div>
      </form>
    </div>
  `;
}

function renderWorkspaceMessage(message) {
  const cls = message.role === "user" ? "user" : "assistant";
  return `
    <article class="message ${cls}" data-role="${message.role}">
      <div class="bubble">${escapeHTML(message.content || "")}</div>
    </article>
  `;
}

function renderMemoryPage() {
  const items = getFilteredMemories();
  const stats = getMemoryStats();
  return `
    <div class="status-space"></div>
    <header class="topbar diary-topbar">
      <button class="icon-button" type="button" data-action="open-drawer" aria-label="打开侧边栏">${icon("menu")}</button>
      <div class="page-title">
        <strong>Ta 的记忆</strong>
      </div>
      <button class="icon-button" type="button" data-action="new-memory" aria-label="新增记忆">${icon("plus", 18)}</button>
    </header>
    <section class="diary-page" id="memory-page">
      <div class="diary-tools">
        <label class="search-box" for="memoryPageQuery">
          ${icon("search", 17)}
          <input id="memoryPageQuery" data-memory-filter="query" value="${escapeHTML(state.memoryFilter.query)}" placeholder="搜索内容或标签" />
        </label>
      </div>
      <div class="diary-tools" style="margin-top:0;padding-top:0">
        <div class="local-stats">
          <button type="button" data-action="filter-memory" data-level="all" class="${state.memoryFilter.level === "all" ? "is-active" : ""}">${stats.active} 条可用</button>
          <button type="button" data-action="filter-memory" data-level="critical" class="${state.memoryFilter.level === "critical" ? "is-active" : ""}">${stats.critical} 条关键</button>
          <button type="button" data-action="filter-memory" data-level="deleted" class="${state.memoryFilter.level === "deleted" ? "is-active" : ""}">${stats.deleted} 条已删</button>
        </div>
      </div>
      <div class="field-hint">关键记忆会自动注入上下文；其他等级默认留在本地库里，AI 需要时会自己搜索。</div>
      ${state.memoryEditor ? renderMemoryEditor() : ""}
      <div class="memory-list" style="margin-top:12px">
        ${items.length ? items.map(renderMemoryCard).join("") : `<div class="diary-empty">${icon("brain", 34)}<strong>还没有匹配的记忆。</strong><span>换一个关键词，或者等 AI 创建一些记忆。</span></div>`}
      </div>
    </section>
  `;
}

function getApiNotice() {
  const profile = getApiProfileForModel(getActiveModel());
  if (state.privateMode) return "私密对话不会保存到历史记录";
  if (!profile.endpoint && !profile.useProxy) return "当前为本地演示回复";
  if (profile.useProxy) return "Vercel 代理已开启，聊天记录只保存在本机";
  return "API 已配置，聊天记录只保存在本机";
}

function getNoticeBarHtml(noticeProfile) {
  const activeNotifs = state.notifications.filter((n) => n.action);
  if (activeNotifs.length) {
    const latest = activeNotifs[0];
    const count = activeNotifs.length;
    const dotColor = latest.type === "danger" ? "#bd3e3e" : latest.type === "notice" ? "#c96f47" : "#2f76c2";
    return `
      <div class="notice-bar is-alert ${state.notificationsOpen ? "is-expanded" : ""}" id="notice-bar">
        <button class="notice-bar-inner" type="button" data-action="toggle-notifications">
          <span class="notice-dot" style="background:${dotColor}"></span>
          <span>${escapeHTML(latest.text)}</span>
          <span class="notice-count">${count > 1 ? `+${count - 1}` : ""}</span>
        </button>
        ${state.notificationsOpen ? `
          <div class="notice-capsule">
            ${activeNotifs.slice(0, 3).map((n) => `
              <div class="notice-row ${n.type}">
                <span class="notice-dot" style="background:${n.type === "danger" ? "#bd3e3e" : n.type === "notice" ? "#c96f47" : "#2f76c2"}"></span>
                <span>${escapeHTML(n.text)}</span>
                ${n.action.type === "approve" ? `<button type="button" data-action="open-approval" data-id="${n.data}">处理</button>` : `<button type="button" data-action="go-notification" data-view="${n.action.view}" data-id="${n.action.id || ""}">查看</button>`}
              </div>
            `).join("")}
            ${activeNotifs.length > 3 ? `<div class="notice-row-more">还有 ${activeNotifs.length - 3} 条待办</div>` : ""}
          </div>
        ` : ""}
      </div>
    `;
  }
  const normalText = getApiNotice();
  return `
    <div class="notice-bar">
      <span>${escapeHTML(normalText)}</span>
      <button type="button" data-action="open-settings">${noticeProfile.endpoint || noticeProfile.useProxy ? "设置" : "配置"}</button>
    </div>
  `;
}

function updateNoticeBarDom() {
  const oldBar = document.querySelector("#notice-bar");
  if (!oldBar) return;
  const activeNotifs = state.notifications.filter((n) => n.action);
  if (!activeNotifs.length) {
    oldBar.outerHTML = `<div class="notice-bar"><span>${escapeHTML(getApiNotice())}</span><button type="button" data-action="open-settings">设置</button></div>`;
    bindEvents();
    return;
  }
  const latest = activeNotifs[0];
  const count = activeNotifs.length;
  const dotColor = latest.type === "danger" ? "#bd3e3e" : latest.type === "notice" ? "#c96f47" : "#2f76c2";
  const dotEl = oldBar.querySelector(".notice-dot");
  if (dotEl) dotEl.style.background = dotColor;
  const textEl = oldBar.querySelector(".notice-bar-inner > span:nth-child(2)");
  if (textEl) textEl.textContent = latest.text;
  const countEl = oldBar.querySelector(".notice-count");
  if (countEl) countEl.textContent = count > 1 ? `+${count - 1}` : "";
}

function renderEmpty() {
  if (state.privateMode) {
    return `
      <div class="private-state">
        ${icon("ghost", 42)}
        <p>私密对话不会写入历史，也不会参与本地记忆。关闭后，本轮内容会从页面里消失。</p>
        <a href="#" data-action="open-settings">查看本地数据设置</a>
      </div>
    `;
  }
  return `
    <div class="empty-state">
      ${mark(42)}
      <h1 class="empty-title">${escapeHTML(greetingText())}</h1>
    </div>
  `;
}

function greetingText() {
  if (state.settings.greeting && state.settings.greeting.trim()) {
    return state.settings.greeting.trim();
  }
  const hour = new Date().getHours();
  if (hour < 6) return "凌晨好，苏苏";
  if (hour < 11) return "早上好，苏苏";
  if (hour < 14) return "中午好，苏苏";
  if (hour < 18) return "下午好，苏苏";
  return "晚上好，苏苏";
}

function renderMessages(messages) {
  return `<div class="thread">${messages.map(renderMessage).join("")}</div>`;
}

function buildContextBarState(conversation) {
  var stats = estimateConversationContextStats(conversation, { includeDraft: true, model: getActiveModel() });
  var label = "输入 ~" + formatUsageNumber(stats.inputTokens);
  if (stats.budget != null) {
    label += " / " + formatUsageNumber(stats.budget);
  }
  label += " · 输出 ~" + formatUsageNumber(stats.outputTokens);
  if (stats.foldedCount > 0) {
    label += " · 已折叠 " + stats.foldedCount + " 次";
  }
  return {
    label,
    inputTokens: stats.inputTokens,
    outputTokens: stats.outputTokens,
    warned: stats.foldedCount > 0 || (stats.budget != null && stats.inputTokens >= stats.budget * CONTEXT_SUMMARY_TRIGGER_RATIO)
  };
}

function renderContextBar(conversation) {
  if (!conversation || !conversation.messages || !conversation.messages.length) return "";
  var bar = buildContextBarState(conversation);
  state._contextTokens = bar.inputTokens;
  if (bar.inputTokens === 0 && bar.outputTokens === 0) return "";
  return `<div class="context-bar${bar.warned ? " context-bar-warn" : ""}" id="context-bar"><span>${bar.label}</span></div>`;
}

function updateContextBarText() {
  var barEl = document.querySelector("#context-bar");
  if (!barEl) return;
  var labelEl = barEl.querySelector("span");
  var conversation = getActiveConversation();
  var bar = buildContextBarState(conversation);
  state._contextTokens = bar.inputTokens;
  if (labelEl) labelEl.textContent = bar.label;
  barEl.classList.toggle("context-bar-warn", bar.warned);
}

function renderMessage(message) {
  const text = escapeHTML(message.content || "");
  const showUserAvatar = state.settings.showUserAvatar;
  const showAssistantAvatar = state.settings.showAssistantAvatar;
  const tokenEst = message._tokens != null ? message._tokens : estimateMessageTokens(message);
  message._tokens = tokenEst;
  const tokenLabel = tokenEst > 0 ? `<span class="msg-tokens">${tokenEst >= 1000 ? (tokenEst / 1000).toFixed(1) + "K" : tokenEst}</span>` : "";
  if (message.role === "user") {
    if (showUserAvatar) {
      return `
        <article class="message user has-avatar" data-message-id="${message.id}" data-role="user">
          <div class="user-row">
            <div class="user-body">
              <div class="bubble">${text}${renderMessageImages(message)}${tokenLabel}</div>
            </div>
            <div class="user-avatar">${mark(17)}</div>
          </div>
          ${state.userActionMessageId === message.id ? renderUserActionBar(message) : ""}
        </article>
      `;
    }
    return `
      <article class="message user" data-message-id="${message.id}" data-role="user">
        <div class="bubble">${text}${renderMessageImages(message)}${tokenLabel}</div>
        ${state.userActionMessageId === message.id ? renderUserActionBar(message) : ""}
      </article>
    `;
  }
  return `
    <article class="message assistant ${showAssistantAvatar ? "has-avatar" : ""}" data-message-id="${message.id}" data-role="assistant">
      <div class="assistant-row ${showAssistantAvatar ? "" : "no-avatar"}">
        ${showAssistantAvatar ? `<div class="assistant-avatar">${mark(17)}</div>` : ""}
        <div class="assistant-body">
          ${renderHeadStatusCapsules(message)}
          ${renderToolCallsCapsules(message)}
          ${renderAssistantContent(message, text)}
          ${renderTailStatusCapsules(message)}
          ${message.error ? `<div class="message-meta">${escapeHTML(message.error)}</div>` : ""}
          ${message.content && !message._draft ? renderAssistantActions(message) : ""}
        </div>
      </div>
    </article>
  `;
}

function renderToolCallsCapsules(message) {
  const results = message.toolCallsResults;
  if (!results || !results.length) return "";
  if (Array.isArray(message.parts) && message.parts.some((part) => part && part.type === "tool")) return "";
  return `<div class="tool-calls-capsules">${results.map(renderToolCapsule).join("")}</div>`;
}

function renderToolCapsule(item) {
  const iconMap = getToolIconMap();
  const verbMap = {
    done: "完成了",
    denied: "被拒绝了",
    error: "出错了",
    pending_approval: "请求审批"
  };
  const statusClass = item.status === "done" ? "is-done" : item.status === "denied" ? "is-denied" : item.status === "pending_approval" ? "is-done" : "is-error";
  const svgIcon = icon(iconMap[item.name] || "tool", 14);

  let labelText = `小机子${verbMap[item.status] || "调用了"}${escapeHTML(item.label || item.name)}`;
  if (item.status === "done" && item.arg) {
    if (item.name === "web_search" && item.arg.query) {
      labelText = `小机子搜索了「${escapeHTML(truncateStr(item.arg.query, 30))}」`;
    } else if (item.name === "fetch_url" && item.arg.url) {
      labelText = `小机子读取了「${escapeHTML(truncateUrl(item.arg.url, 30))}」`;
    } else if (item.name === "create_file" || item.name === "read_file" || item.name === "edit_file" || item.name === "delete_file") {
      var fname = item.arg.name || "";
      if (!fname && item.result?.name) fname = item.result.name;
      labelText = `小机子${item.name === "create_file" ? "创建了" : item.name === "read_file" ? "读取了" : item.name === "edit_file" ? "编辑了" : "删除了"}文件「${escapeHTML(truncateStr(fname, 28))}」`;
    } else if (item.name === "create_memory" || item.name === "update_memory" || item.name === "delete_memory") {
      var mname = item.arg.content || "";
      labelText = `小机子${item.name === "create_memory" ? "创建了" : item.name === "update_memory" ? "编辑了" : "删除了"}记忆「${escapeHTML(truncateStr(mname, 28))}」`;
    } else if (item.name === "create_diary_entry" || item.name === "revise_diary_entry" || item.name === "request_delete_diary_entry") {
      var dname = item.arg.title || "";
      labelText = `小机子${item.name === "create_diary_entry" ? "写了" : item.name === "revise_diary_entry" ? "修订了" : "删除了"}日记「${escapeHTML(truncateStr(dname, 28))}」`;
    }
  }

  const detail = item.detail || formatToolCapsuleDetail(item);
  const hasDetail = Boolean(detail);
  return `
    <span class="msg-capsule-item">
      <span class="tool-capsule ${statusClass} ${hasDetail ? "has-detail" : ""}" ${hasDetail ? `data-action="toggle-msg-detail" title="点按展开" role="button" tabindex="0" aria-expanded="false"` : ""}>
        ${svgIcon}
        <span class="capsule-summary">${labelText}</span>
        ${hasDetail ? `<span class="capsule-detail">${escapeHTML(detail)}</span>` : ""}
      </span>
    </span>
  `;
}

function formatToolCapsuleDetail(item) {
  var data = {};
  if (item.arg !== undefined) data.arguments = item.arg;
  if (item.result !== undefined) data.result = item.result;
  if (item.error) data.error = item.error;
  if (item.approvalId) data.approvalId = item.approvalId;
  var text = Object.keys(data).length ? JSON.stringify(data, null, 2) : "";
  return text.length > 6000 ? text.slice(0, 6000) + "\n...(已截断)" : text;
}

function renderHeadStatusCapsules(message) {
  const items = (message._statusCapsules || []).filter(function (item) {
    return item.type === "sent" || item.type === "replying";
  });
  if (!items.length) return "";
  return `<div class="tool-calls-capsules">${items.map(renderStatusCapsule).join("")}</div>`;
}

function renderTailStatusCapsules(message) {
  const items = (message._statusCapsules || []).filter(function (item) {
    return item.type !== "sent" && item.type !== "replying";
  });
  if (!items.length) return "";
  return `<div class="tool-calls-capsules">${items.map(renderStatusCapsule).join("")}</div>`;
}

function renderMessageStatusCapsules(message) {
  const items = message._statusCapsules;
  if (!items || !items.length) return "";
  return `<div class="tool-calls-capsules">${items.map(renderStatusCapsule).join("")}</div>`;
}

function renderStatusCapsule(item) {
  const iconMap = {
    sent: "check",
    replying: "send",
    success: "check",
    receive_failed: "warning",
    return_failed: "x"
  };
  const clsMap = {
    sent: "is-sent",
    replying: "is-sent",
    success: "is-success",
    receive_failed: "is-fail",
    return_failed: "is-fail"
  };
  const textMap = {
    sent: "消息已发送",
    replying: "小机子正在回复",
    success: "消息返回成功",
    receive_failed: "消息接收失败",
    return_failed: "消息返回失败"
  };
  const hasDetail = item.type === "receive_failed" || item.type === "return_failed" || (item.type === "success" && item.detail);
  return `
    <span class="msg-capsule-item">
      <span class="msg-capsule ${clsMap[item.type] || ""} ${hasDetail ? "has-detail" : ""}" ${hasDetail ? `data-action="toggle-msg-detail" title="点按展开" role="button" tabindex="0" aria-expanded="false"` : ""}>
        ${icon(iconMap[item.type] || "check", 14)}
        <span class="capsule-summary">${textMap[item.type] || item.type}</span>
        ${hasDetail ? `<span class="capsule-detail">${escapeHTML(item.detail || "")}</span>` : ""}
      </span>
    </span>
  `;
}

function addStatusCapsule(message, type, detail) {
  if (!Array.isArray(message._statusCapsules)) {
    message._statusCapsules = [];
  }
  message._statusCapsules.push({ type, id: makeId(), detail: detail || "" });
}

function appendToolResultPart(message, item) {
  if (!message || !item) return;
  if (!Array.isArray(message.parts)) message.parts = [];
  const entry = { ...item, id: item.id || makeId() };
  message.parts.push({
    id: `tool-${entry.id}`,
    type: "tool",
    item: entry,
    content: entry.detail || entry.label || entry.name || "tool"
  });
  message._lastStreamPart = "tool";
}

function getToolIconMap() {
  return {
    search_memory: "search",
    create_memory: "brain",
    update_memory: "brain",
    delete_memory: "trash",
    get_time: "clock",
    create_diary_entry: "book",
    revise_diary_entry: "edit",
    request_delete_diary_entry: "trash",
    search_diary_entries: "search",
    read_diary_entry: "book",
    web_search: "globe",
    fetch_url: "link",
    create_file: "file",
    search_files: "search",
    read_file: "file",
    edit_file: "edit",
    delete_file: "trash",
    set_greeting: "edit",
    set_splash_phrases: "edit"
  };
}

function getToolIconName(name) {
  return getToolIconMap()[name] || "tool";
}

function renderMessageImages(message) {
  const images = message.images;
  if (!images || !images.length) return "";
  if (images.length === 1) {
    return `<div class="message-images"><img src="${escapeHTML(images[0].src)}" alt="${escapeHTML(images[0].name)}" class="msg-image" loading="lazy" data-action="open-lightbox" data-index="0" /></div>`;
  }
  return `<div class="message-images message-images-stack">${images.map((img, i) => `<img src="${escapeHTML(img.src)}" alt="${escapeHTML(img.name)}" class="msg-image msg-image-stacked" loading="lazy" data-action="open-lightbox" data-index="${i}" style="z-index:${images.length - i}; transform: translateY(${i * 6}px) scale(${1 - i * 0.05})" />`).join("")}</div>`;
}

function renderLightbox() {
  const images = state.lightboxImages || [];
  const idx = state.lightboxIndex || 0;
  const current = images[idx] || images[0];
  if (!current) return "";
  return `
    <div class="lightbox-overlay" data-action="close-lightbox">
      <button class="lightbox-close" type="button" data-action="close-lightbox" aria-label="关闭">${icon("x", 24)}</button>
      ${images.length > 1 ? `<button class="lightbox-nav lightbox-prev" type="button" data-action="lightbox-prev" aria-label="上一张">${icon("chevronLeft", 28)}</button>` : ""}
      ${images.length > 1 ? `<button class="lightbox-nav lightbox-next" type="button" data-action="lightbox-next" aria-label="下一张">${icon("chevronRight", 28)}</button>` : ""}
      <div class="lightbox-body">
        <img src="${escapeHTML(current.src)}" alt="${escapeHTML(current.name)}" class="lightbox-img" />
      </div>
      ${images.length > 1 ? `<div class="lightbox-counter">${idx + 1} / ${images.length}</div>` : ""}
    </div>
  `;
}

function openLightbox(images, index) {
  if (!images || !images.length) return;
  state.lightboxImages = images.map(function (img) { return { src: img.src, name: img.name }; });
  state.lightboxIndex = Math.max(0, Math.min(index || 0, images.length - 1));
  render();
}

function closeLightbox() {
  state.lightboxImages = null;
  state.lightboxIndex = 0;
  render();
}

function lightboxPrev() {
  if (!state.lightboxImages) return;
  state.lightboxIndex = (state.lightboxIndex - 1 + state.lightboxImages.length) % state.lightboxImages.length;
  render();
}

function lightboxNext() {
  if (!state.lightboxImages) return;
  state.lightboxIndex = (state.lightboxIndex + 1) % state.lightboxImages.length;
  render();
}

function renderAssistantContent(message, escapedText = "") {
  const parts = normalizeMessageParts(message);
  if (parts.length) {
    return parts.map((part, index) => renderAssistantPart(part, index)).join("");
  }
  return `<div class="assistant-text">${escapedText || (state.sending ? renderTyping() : "")}</div>`;
}

function normalizeMessageParts(message) {
  const rawParts = Array.isArray(message.parts) ? message.parts : [];
  const parts = rawParts
    .filter((part) => part && part.content);
  if (message.content && !parts.some((part) => part.type === "content")) {
    parts.push({ id: `${message.id}-content`, type: "content", content: message.content });
  }
  if (parts.length) return parts;

  const thoughts = Array.isArray(message.thoughts)
    ? message.thoughts.filter((item) => item && item.content)
    : [];
  const fallback = [];
  fallback.push(...thoughts.map((item) => ({ ...item, type: "thought" })));
  if (message.content) {
    fallback.push({ id: `${message.id}-content`, type: "content", content: message.content });
  }
  return fallback;
}

function renderAssistantPart(part, index) {
  if (part.type === "thought") return renderThoughtBlock(part, index);
  if (part.type === "tool") return `<div class="tool-calls-capsules">${renderToolCapsule(part.item || part)}</div>`;
  if (part.type === "status") return `<div class="tool-calls-capsules">${renderStatusCapsule(part.item || part)}</div>`;
  return `<div class="assistant-text">${renderAssistantText(part.content)}</div>`;
}

function renderThoughtBlock(item, index) {
  const thoughtId = item.id || `thought-${index}`;
  const isOpen = state.openThoughtIds.has(thoughtId);
  return `
    <div class="thinking-block ${isOpen ? "is-open" : ""}" data-thought-id="${escapeHTML(thoughtId)}">
      <button class="thinking-summary" type="button" data-thought-id="${escapeHTML(thoughtId)}">
        ${icon("clock", 15)}
        <span>思维链</span>
        ${icon("chevronRight", 15)}
      </button>
      <div class="thinking-content" ${isOpen ? "" : 'style="display:none"'}>${escapeHTML(cleanBoundaryText(item.content))}</div>
    </div>
  `;
}

function renderAssistantText(text) {
  const cleaned = cleanBoundaryText(text);
  const blocks = parseFencedCode(cleaned);
  return blocks
    .map((block, index) =>
      block.type === "code"
        ? renderCodeBlock(block, index)
        : renderMarkdownText(block.content)
    )
    .join("");
}

function renderMarkdownText(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const content = paragraph.join("\n").trim();
    if (content) {
      html.push(`<p>${renderInlineMarkdown(content).replace(/\n/g, "<br>")}</p>`);
    }
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    html.push(`<${list.type}>${list.items.map((item) => `<li>${renderInlineMarkdown(item)}</li>`).join("")}</${list.type}>`);
    list = null;
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(4, heading[1].length);
      html.push(`<h${level} class="md-heading md-h${level}">${renderInlineMarkdown(heading[2])}</h${level}>`);
      return;
    }

    const unordered = trimmed.match(/^[-*•]\s+(.+)$/);
    const ordered = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const type = ordered ? "ol" : "ul";
      if (!list || list.type !== type) flushList();
      if (!list) list = { type, items: [] };
      list.items.push((unordered || ordered)[1]);
      return;
    }

    flushList();
    paragraph.push(line);
  });

  flushParagraph();
  flushList();
  return html.length ? html.join("") : escapeHTML(text);
}

function renderInlineMarkdown(text) {
  return escapeHTML(text)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" class="md-image" loading="lazy" />')
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/__([^_]+)__/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}

function parseFencedCode(text) {
  const source = String(text || "");
  const pattern = /```([^\n`]*)\n([\s\S]*?)```/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  while ((match = pattern.exec(source))) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", content: source.slice(lastIndex, match.index) });
    }
    parts.push({
      type: "code",
      language: match[1].trim(),
      content: match[2].replace(/\n$/, "")
    });
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < source.length) {
    parts.push({ type: "text", content: source.slice(lastIndex) });
  }
  if (parts.length) return postProcessParts(parts);
  if (isRunnableHtml("", source)) {
    return [{ type: "code", language: "html", content: source }];
  }
  return postProcessParts([{ type: "text", content: source }]);
}

function postProcessParts(parts) {
  const KNOWN_HTML = new Set(["html", "head", "body", "div", "span", "p", "a", "img", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table", "tr", "td", "th", "strong", "em", "b", "i", "u", "s", "code", "pre", "section", "article", "nav", "header", "footer", "main", "aside", "svg", "path", "circle", "rect", "line", "ellipse", "polygon", "g", "text", "tspan", "button", "input", "form", "label", "select", "option", "textarea", "style", "script", "link", "meta", "title"]);
  const tagPattern = /<(\/?)([a-zA-Z][\w:.-]*)[^>]*>/g;
  const result = [];
  for (const part of parts) {
    if (part.type !== "text") { result.push(part); continue; }
    const text = part.content;
    let lastIdx = 0;
    let tagMatch;
    while ((tagMatch = tagPattern.exec(text))) {
      const tagName = tagMatch[2].toLowerCase();
      if (KNOWN_HTML.has(tagName) || tagMatch[1] === "/") continue;
      const openMatch = text.slice(tagMatch.index).match(/<([a-zA-Z][\w:.-]*)(\s[^>]*)?>([\s\S]*?)<\/\1>/);
      if (!openMatch) continue;
      const fullMatch = openMatch[0];
      const innerContent = openMatch[3];
      if (fullMatch.length < 20) continue;
      const fullIndex = text.indexOf(fullMatch, tagMatch.index);
      if (fullIndex < 0) continue;
      if (fullIndex > lastIdx) {
        result.push({ type: "text", content: text.slice(lastIdx, fullIndex) });
      }
      result.push({ type: "code", language: tagName, content: innerContent.trim() });
      lastIdx = fullIndex + fullMatch.length;
      tagPattern.lastIndex = lastIdx;
      break;
    }
    if (lastIdx < text.length) {
      result.push({ type: "text", content: text.slice(lastIdx) });
    }
  }
  return result.length ? result : parts;
}

function renderCodeBlock(block, index) {
  const language = block.language || "text";
  const foldLines = Math.max(0, Number(state.settings.codeFoldLines) || 0);
  const lineCount = block.content.split(/\r?\n/).length;
  const canFold = foldLines > 0 && lineCount > foldLines;
  const canRun = isRunnableHtml(language, block.content);
  return `
    <div class="code-block ${canFold ? "is-collapsed" : ""}" data-code-block data-lang="${escapeHTML(language)}" style="--code-lines: ${foldLines || 5}">
      <div class="code-head">
        <span>${escapeHTML(language)}</span>
        <div class="code-actions">
          ${canRun ? `<button type="button" data-action="run-code">运行</button>` : ""}
          <button type="button" data-action="copy-code">复制</button>
          ${canFold ? `<button type="button" data-action="toggle-code">展开</button>` : ""}
        </div>
      </div>
      <pre><code>${escapeHTML(block.content)}</code></pre>
    </div>
  `;
}

function isRunnableHtml(language, code) {
  const lang = String(language || "").toLowerCase();
  return lang === "html" || lang === "htm" || /^\s*<!doctype html/i.test(code) || /^\s*<html[\s>]/i.test(code);
}

function cleanBoundaryText(text) {
  return String(text || "")
    .replace(/^(?:[ \t]*\r?\n)+/, "")
    .replace(/(?:\r?\n[ \t]*)+$/, "");
}

function renderAssistantActions(message) {
  return `
    <div class="message-actions">
      <button type="button" data-action="copy-message" data-id="${message.id}" aria-label="复制" title="复制">${icon("copy", 16)}</button>
      <button type="button" data-action="regenerate-message" data-id="${message.id}" aria-label="重新回答" title="重新回答">${icon("refresh", 16)}</button>
      <button type="button" data-action="export-message" data-id="${message.id}" aria-label="导出" title="导出">${icon("download", 16)}</button>
      <button class="${message.feedback === "up" ? "is-active" : ""}" type="button" data-action="rate-message" data-id="${message.id}" data-value="up" aria-label="赞" title="赞">${icon("thumbsUp", 16)}</button>
      <button class="${message.feedback === "down" ? "is-active" : ""}" type="button" data-action="rate-message" data-id="${message.id}" data-value="down" aria-label="踩" title="踩">${icon("thumbsDown", 16)}</button>
      <button type="button" data-action="branch-message" data-id="${message.id}" aria-label="分支" title="分支">${icon("branch", 16)}</button>
    </div>
  `;
}

function renderUserActionBar(message) {
  return `
    <div class="message-actions user-actions">
      <button type="button" data-action="copy-message" data-id="${message.id}" aria-label="复制" title="复制">${icon("copy", 16)}</button>
      <button type="button" data-action="rewrite-message" data-id="${message.id}" aria-label="重编" title="重编">${icon("edit", 16)}</button>
      <button type="button" data-action="edit-resend-message" data-id="${message.id}" aria-label="编辑并重发" title="编辑并重发">${icon("refresh", 16)}</button>
    </div>
  `;
}

function renderTyping() {
  return '<span class="typing-dot"><i></i><i></i><i></i></span>';
}

function renderComposer() {
  const placeholder = state.editingMessage
    ? state.editingMessage.mode === "resend"
      ? "编辑并重发"
      : "重编这条消息"
    : state.privateMode
      ? "在私密对话里输入"
      : `Reply to ${state.settings.appName}`;
  const attachmentLabel = state.attachments.map((item) => item.name).join(", ");
  return `
    <form class="composer-wrap" data-action="send-message">
      ${state.editingMessage ? `
        <div class="edit-banner">
          <span>${state.editingMessage.mode === "resend" ? "编辑并重发" : "重编，不重新发送"}</span>
          <button type="button" data-action="cancel-edit">取消</button>
        </div>
      ` : ""}
      <div class="composer">
        <textarea id="composer-input" rows="1" placeholder="${escapeHTML(placeholder)}" ${state.sending ? "disabled" : ""}>${escapeHTML(state.composer)}</textarea>
        <div class="composer-actions">
          <button class="icon-button" type="button" data-action="open-actions" aria-label="更多操作">${icon("plus", 18)}</button>
          <button class="web-search-toggle ${state.settings.webSearchEnabled ? "is-active" : ""}" type="button" data-action="toggle-web-search" aria-label="网络搜索">${icon("globe", 18)}</button>
          <div class="attachment-pill ${state.attachments.length ? "has-attachment" : ""}" title="${escapeHTML(attachmentLabel)}">${icon("file", 16)}<span>${escapeHTML(attachmentLabel)}</span></div>
          <button class="icon-button" type="button" data-action="voice-placeholder" aria-label="语音输入">${icon("mic", 18)}</button>
          <button class="round-send ${state.sending ? "stop" : ""}" type="${state.sending ? "button" : "submit"}" data-action="${state.sending ? "stop-message" : ""}" aria-label="${state.sending ? "停止生成" : "发送"}">${state.sending ? icon("stop", 16) : icon(state.composer.trim() || state.attachments.length ? "send" : "wave", 18)}</button>
        </div>
      </div>
    </form>
    <input class="hidden-file" id="attachment-file" type="file" accept=".txt,.md,.json,.csv,.log,text/*,application/json" />
    <input class="hidden-file" id="attachment-image" type="file" accept="image/*" />
  `;
}

function renderDrawer() {
  const starred = state.conversations.filter((item) => item.starred);
  const recent = state.conversations.filter((item) => !item.starred);
  return `
    <aside class="drawer" aria-label="侧边栏">
      <div class="drawer-head">
        <div class="brand">${mark(30)}<span>${escapeHTML(state.settings.appName)}</span></div>
        <button class="new-chat" type="button" data-action="new-chat" aria-label="新建对话">${icon("plus", 18)}</button>
      </div>
      <div class="drawer-scroll">
        <nav class="nav">
          <button class="nav-row ${state.activeView === "chat" ? "is-active" : ""}" type="button" data-action="open-chat-page">${icon("chat", 18)}<span class="row-label">Chats</span></button>
          <button class="nav-row ${state.activeView === "diary" ? "is-active" : ""}" type="button" data-action="open-diary-page">${icon("book", 18)}<span class="row-label">Ta 的心事</span></button>
          <button class="nav-row ${state.activeView === "memory" ? "is-active" : ""}" type="button" data-action="open-memory-page">${icon("brain", 18)}<span class="row-label">Ta 的记忆</span></button>
          <button class="nav-row ${state.activeView === "files" ? "is-active" : ""}" type="button" data-action="open-files-page">${icon("folder")}<span class="row-label">Ta的文件</span></button>
          <button class="nav-row ${state.activeView === "workspaces" ? "is-active" : ""}" type="button" data-action="open-workspaces-page">${icon("shapes")}<span class="row-label">Ta的工作室</span></button>
        </nav>
        <div class="section-title">Starred</div>
        ${renderConversationList(starred, true)}
        <div class="section-title">Recents</div>
        ${renderConversationList(recent, false)}
      </div>
      <div class="drawer-foot">
        <button class="profile-button" type="button" data-action="open-settings">
          <span class="avatar">${escapeHTML(profileInitial())}</span>
          <span class="profile-name">${escapeHTML(state.settings.profileName)}</span>
          ${icon("settings", 20)}
        </button>
      </div>
    </aside>
  `;
}

function renderConversationList(items, starred) {
  if (!items.length) {
    return `<div class="drawer-empty">${starred ? "还没有置顶对话" : "还没有历史对话"}</div>`;
  }
  return `
    <div class="chat-list">
      ${items
        .map(
          (item) => `
            <div class="chat-row ${item.id === state.activeId && !state.privateMode ? "is-active" : ""}">
              <button type="button" data-action="select-chat" data-id="${item.id}" class="row-label">${escapeHTML(item.title || "新的对话")}</button>
              <button class="tiny-icon" type="button" data-action="toggle-star" data-id="${item.id}" aria-label="${item.starred ? "取消置顶" : "置顶"}">${icon("star", 18)}</button>
              <button class="tiny-icon" type="button" data-action="delete-chat" data-id="${item.id}" aria-label="删除对话">${icon("trash", 18)}</button>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function profileInitial() {
  return (state.settings.profileName || "A").trim().slice(0, 1).toUpperCase();
}

function renderToolApprovalSheet() {
  const pending = state.pendingToolApproval;
  const args = pending ? JSON.stringify(pending.arguments || {}, null, 2) : "";
  return `
    <div class="sheet-layer tool-approval-layer" role="dialog" aria-modal="true" aria-label="工具审批">
      <section class="tool-approval-sheet">
        <header class="sheet-head compact-head">
          <div></div>
          <div class="sheet-title">工具审批</div>
          <button class="icon-button" type="button" data-action="deny-tool-call" aria-label="拒绝">${icon("x")}</button>
        </header>
        <div class="tool-approval-body">
          <div class="tool-name">${icon("tool", 20)}<strong>${escapeHTML(pending?.label || pending?.toolName || "工具调用")}</strong></div>
          <p>${escapeHTML(pending?.reason || "AI 想执行一个需要你确认的本地工具。")}</p>
          <pre>${escapeHTML(args)}</pre>
          <div class="settings-actions">
            <button class="danger-button" type="button" data-action="deny-tool-call">${icon("x", 18)} 拒绝</button>
            <button class="primary-button" type="button" data-action="approve-tool-call">${icon("check", 18)} 允许</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderToolboxSection(isOpen) {
  const tools = getToolDefinitions({ includeDisabled: true }).filter(
    (tool) => tool.name !== "web_search" && tool.name !== "fetch_url"
  );
  return `
    <div class="settings-section ${isOpen("toolbox") ? "is-open" : ""}" data-settings-section="toolbox">
      <button class="settings-section-head" type="button" data-action="toggle-section" data-section="toolbox">
        <h2>Toolbox</h2>
        ${icon("chevronRight", 18)}
      </button>
      <div class="settings-panel">
        <button class="settings-row" type="button" data-action="toggle-toolbox">
          ${icon("tool")}
          <span class="row-label">允许 AI 主动使用内部工具</span>
          <span class="switch ${state.settings.toolboxEnabled ? "is-on" : ""}" aria-hidden="true"></span>
        </button>
        <div class="field-hint">开启后，请求会使用非流式工具循环。私密对话只开放时间工具，不会读写记忆或日记。</div>
        <button class="settings-row" type="button" data-action="toggle-web-search">
          ${icon("globe")}
          <span class="row-label">允许 AI 搜索网络</span>
          <span class="switch ${state.settings.webSearchEnabled ? "is-on" : ""}" aria-hidden="true"></span>
        </button>
        <div class="field-hint">开启后，AI 可以通过 web_search 工具搜索网络信息。输入框旁的 🌐 按钮与此同步。</div>
        <button class="settings-row" type="button" data-action="toggle-fetch-url">
          ${icon("link")}
          <span class="row-label">允许 AI 抓取网页内容</span>
          <span class="switch ${state.settings.fetchUrlEnabled ? "is-on" : ""}" aria-hidden="true"></span>
        </button>
        <div class="field-hint">开启后，AI 可以通过 fetch_url 工具读取你提供的链接内容。</div>
        <div class="tool-list">
          ${tools
            .map((tool) => {
              const enabled = isToolEnabledBySettings(tool.name);
              const iconName = getToolIconName(tool.name);
              return `
                <div>
                  <button class="settings-row" type="button" data-action="toggle-tool" data-tool="${escapeHTML(tool.name)}">
                    ${icon(iconName)}
                    <span class="row-label">${escapeHTML(tool.label || tool.name)}</span>
                    <span class="switch ${enabled ? "is-on" : ""}" aria-hidden="true"></span>
                  </button>
                  <div class="field-hint">开启后，AI 可以通过 ${escapeHTML(tool.name)} 工具${escapeHTML(tool.description)}</div>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    </div>
  `;
}

function renderMemorySection(isOpen) {
  const items = getFilteredMemories();
  const stats = getMemoryStats();
  return `
    <div class="settings-section ${isOpen("memories") ? "is-open" : ""}" data-settings-section="memories">
      <button class="settings-section-head" type="button" data-action="toggle-section" data-section="memories">
        <h2>Memories</h2>
        ${icon("chevronRight", 18)}
      </button>
      <div class="settings-panel">
        <div class="local-stats">
          <span>${stats.active} 条可用</span>
          <span>${stats.critical} 条关键</span>
          <span>${stats.deleted} 条已删</span>
        </div>
        <div class="field-hint">关键记忆会自动注入上下文；其他等级默认留在本地库里，AI 需要时会自己搜索。</div>
        <div class="local-filters">
          <div class="field">
            <label for="memoryQuery">搜索记忆</label>
            <input id="memoryQuery" data-memory-filter="query" value="${escapeHTML(state.memoryFilter.query)}" placeholder="内容或标签" />
          </div>
          <div class="field">
            <label for="memoryLevelFilter">等级</label>
            <select id="memoryLevelFilter" data-memory-filter="level">
              ${renderMemoryFilterOptions()}
            </select>
          </div>
        </div>
        <div class="settings-actions single">
          <button class="secondary-button" type="button" data-action="new-memory">${icon("plus", 18)} 新增记忆</button>
        </div>
        ${state.memoryEditor ? renderMemoryEditor() : ""}
        <div class="memory-list">
          ${items.length ? items.map(renderMemoryCard).join("") : `<div class="empty-local">还没有匹配的记忆。</div>`}
        </div>
      </div>
    </div>
  `;
}

function renderMemoryFilterOptions() {
  return [
    ["all", "全部可用"],
    ["deleted", "已删除"],
    ...MEMORY_LEVELS.map((level) => [level, MEMORY_LEVEL_LABELS[level]])
  ]
    .map(([value, label]) => `<option value="${value}" ${state.memoryFilter.level === value ? "selected" : ""}>${escapeHTML(label)}</option>`)
    .join("");
}

function renderMemoryLevelOptions(selected) {
  return MEMORY_LEVELS
    .map((level) => `<option value="${level}" ${selected === level ? "selected" : ""}>${escapeHTML(MEMORY_LEVEL_LABELS[level])}</option>`)
    .join("");
}

function renderMemoryEditor() {
  const draft = state.memoryEditor;
  return `
    <div class="memory-editor">
      <div class="field">
        <label for="memoryContent">记忆内容</label>
        <textarea id="memoryContent" data-memory-editor-field="content">${escapeHTML(draft.content || "")}</textarea>
      </div>
      <div class="local-filters">
        <div class="field">
          <label for="memoryLevel">等级</label>
          <select id="memoryLevel" data-memory-editor-field="level">${renderMemoryLevelOptions(draft.level || "important")}</select>
        </div>
        <div class="field">
          <label for="memoryTags">标签</label>
          <input id="memoryTags" data-memory-editor-field="tags" value="${escapeHTML(draft.tags || "")}" placeholder="用空格或逗号分隔" />
        </div>
      </div>
      <div class="settings-actions">
        <button class="secondary-button" type="button" data-action="cancel-memory-editor">取消</button>
        <button class="primary-button" type="button" data-action="save-memory-editor">${icon("check", 18)} 保存</button>
      </div>
    </div>
  `;
}

function renderMemoryCard(item) {
  const deleted = Boolean(item.deletedAt);
  const sourceLabel = item.source === "ai" ? "AI 创建" : item.source === "user_explicit" ? "用户创建" : "手动";
  const isHL = state.highlightEntry && state.highlightEntry.view === "memory" && state.highlightEntry.id === item.id;
  return `
    <article class="local-card ${deleted ? "is-deleted" : ""} ${isHL ? "is-highlight" : ""}">
      <div class="local-card-head">
        <span class="level-pill">${escapeHTML(deleted ? "已删除" : MEMORY_LEVEL_LABELS[item.level] || item.level)}</span>
        <span class="local-date">${escapeHTML(formatDateTime(item.updatedAt || item.createdAt))}</span>
      </div>
      <p>${escapeHTML(item.content)}</p>
      ${renderTagList(item.tags)}
      <div class="local-meta">
        <span>${escapeHTML(sourceLabel)}</span>
        <span>调用 ${Number(item.use_frequency) || 0} 次</span>
      </div>
      ${item.deleteReason ? `<div class="field-hint">删除原因：${escapeHTML(item.deleteReason)}</div>` : ""}
      <div class="local-actions">
        ${deleted ? `<button type="button" data-action="restore-memory" data-id="${item.id}">${icon("refresh", 16)} 恢复</button>` : `
          <button type="button" data-action="edit-memory" data-id="${item.id}">${icon("edit", 16)} 编辑</button>
          <button type="button" data-action="delete-memory" data-id="${item.id}">${icon("trash", 16)} 删除</button>
        `}
      </div>
    </article>
  `;
}

function renderDiarySection(isOpen) {
  const items = getFilteredDiaryEntries();
  return `
    <div class="settings-section ${isOpen("diary") ? "is-open" : ""}" data-settings-section="diary">
      <button class="settings-section-head" type="button" data-action="toggle-section" data-section="diary">
        <h2>AI Diary</h2>
        ${icon("chevronRight", 18)}
      </button>
      <div class="settings-panel">
        <div class="field-hint">日记正文只能由 AI 通过工具创建或修订。AI 请求删除时需要审批，历史仍保留。</div>
        <div class="field">
          <label for="diaryQuery">搜索日记</label>
          <input id="diaryQuery" data-diary-filter="query" value="${escapeHTML(state.diaryFilter.query)}" placeholder="标题、正文或标签" />
        </div>
        <div class="diary-layout">
          <div class="diary-list">
            ${items.length ? items.map(renderDiaryListItem).join("") : `<div class="empty-local">还没有匹配的日记。</div>`}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderDiaryListItem(entry) {
  const latest = getDiaryLatestVersion(entry);
  const isDeleted = entry.status === "deleted";
  const isHL = state.highlightEntry && state.highlightEntry.view === "diary" && state.highlightEntry.id === entry.id;
  return `
    <button class="diary-list-item ${isHL ? "is-highlight" : ""}" type="button" data-action="open-diary-detail" data-id="${entry.id}">
      <span>
        <strong>${escapeHTML(entry.title)}</strong>
        <small>${escapeHTML(formatDateTime(entry.updatedAt))}</small>
      </span>
      <span class="level-pill">${escapeHTML(isDeleted ? "已删除" : "有效")}</span>
      <p>${escapeHTML((latest?.content || "").slice(0, 88))}</p>
    </button>
  `;
}

function renderTagList(tags) {
  if (!Array.isArray(tags) || !tags.length) return "";
  return `<div class="tag-list">${tags.map((tag) => `<span>${escapeHTML(tag)}</span>`).join("")}</div>`;
}

function getMemoryStats() {
  const active = state.memories.filter((item) => !item.deletedAt).length;
  return {
    active,
    critical: state.memories.filter((item) => !item.deletedAt && item.level === "critical").length,
    deleted: state.memories.filter((item) => item.deletedAt).length
  };
}

function getFilteredMemories() {
  const query = state.memoryFilter.query.trim().toLowerCase();
  const level = state.memoryFilter.level;
  return state.memories
    .filter((item) => {
      if (level === "deleted") return Boolean(item.deletedAt);
      if (item.deletedAt) return false;
      if (level !== "all" && item.level !== level) return false;
      if (!query) return true;
      return `${item.content} ${item.tags.join(" ")}`.toLowerCase().includes(query);
    })
    .slice(0, 80);
}

function getFilteredDiaryEntries() {
  const query = state.diaryFilter.query.trim().toLowerCase();
  return state.diaryEntries
    .map((entry) => ({
      entry,
      score: scoreDiaryMatch(entry, query, [])
    }))
    .filter((item) => !query || item.score > 0)
    .sort((a, b) => b.score - a.score || String(b.entry.updatedAt).localeCompare(String(a.entry.updatedAt)))
    .map((item) => item.entry)
    .slice(0, 80);
}

function getDiaryLatestVersion(entry) {
  return state.diaryVersions.find((version) => version.id === entry.latestVersionId) || getDiaryVersions(entry.id)[0] || null;
}

function getDiaryVersions(diaryId) {
  return state.diaryVersions.filter((version) => version.diaryId === diaryId);
}

function versionOperationLabel(operation) {
  if (operation === "create") return "创建";
  if (operation === "delete") return "删除";
  return "修订";
}

function formatDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(date);
}

function countTextChars(text) {
  return String(text || "").replace(/\s/g, "").length;
}


function renderSettingsSheet() {
  const settings = state.settings;
  const activeProfile = getActiveApiProfile();
  const modelOptions = getFetchedModelOptions();
  const isOpen = (id) => state.settingsSectionsOpen.has(id);
  return `
    <div class="sheet-layer settings-page-layer" role="dialog" aria-modal="true" aria-label="设置">
      <section class="settings-sheet">
        <header class="sheet-head">
          <button class="icon-button" type="button" data-action="close-settings" aria-label="关闭设置">${icon("x")}</button>
          <div class="sheet-title">Settings</div>
          <button class="icon-button" type="button" data-action="about-app" aria-label="关于">${icon("shield")}</button>
        </header>
        <div class="sheet-body">
          <div class="account-pill">
            <span class="avatar">${escapeHTML(profileInitial())}</span>
            <span>
              <strong>${escapeHTML(settings.profileName)}</strong>
              <span>${escapeHTML(settings.profileNote || "本地账号")}</span>
            </span>
          </div>

          <div class="settings-section ${isOpen("app") ? "is-open" : ""}" data-settings-section="app">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="app">
              <h2>App</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="app-brand-editor">
              <img class="app-icon-preview" src="${escapeHTML(getAppIconSrc())}" alt="" />
              <div class="app-brand-actions">
                <button class="secondary-button" type="button" data-action="choose-app-icon">${icon("upload", 18)} 上传图标</button>
                <button class="secondary-button" type="button" data-action="reset-app-icon">默认图标</button>
              </div>
            </div>
            <div class="field">
              <label for="appName">应用名称</label>
              <input id="appName" data-setting="appName" value="${escapeHTML(settings.appName)}" />
            </div>
            <div class="field">
              <label for="splashPhrases">开屏语</label>
              <textarea id="splashPhrases" data-setting="splashPhrases">${escapeHTML(settings.splashPhrases)}</textarea>
              <div class="field-hint">每行一句。开启随机后，每次打开会从这里抽一句。</div>
            </div>
            <button class="settings-row" type="button" data-action="toggle-splash-random">
              ${icon("wave")}
              <span class="row-label">随机开屏语</span>
              <span class="switch ${settings.splashRandom ? "is-on" : ""}" aria-hidden="true"></span>
            </button>
            <div class="field">
              <label for="greeting">欢迎语</label>
              <input id="greeting" data-setting="greeting" value="${escapeHTML(settings.greeting || DEFAULT_SETTINGS.greeting)}" />
              <div class="field-hint">对话首页欢迎语。留空则根据时间段自动切换（如"早上好，苏苏"）。</div>
            </div>
            <div class="settings-actions single">
              <button class="danger-button" type="button" data-action="restore-app-defaults">${icon("database", 18)} 恢复默认设置</button>
            </div>
              <input class="hidden-file" id="app-icon-file" type="file" accept="image/*" />
            </div>
          </div>

          <div class="settings-section ${isOpen("api") ? "is-open" : ""}" data-settings-section="api">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="api">
              <h2>API</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="field">
              <label for="apiProfileSelect">已保存接口</label>
              <select id="apiProfileSelect">
                ${settings.apiProfiles
                  .map(
                    (profile) => `
                      <option value="${escapeHTML(profile.id)}" ${profile.id === activeProfile.id ? "selected" : ""}>${escapeHTML(profile.name)}</option>
                    `
                  )
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="apiName">接口名称</label>
              <input id="apiName" data-api-field="name" value="${escapeHTML(activeProfile.name)}" />
            </div>
            <div class="field">
              <label for="endpoint">OpenAI-compatible endpoint</label>
              <input id="endpoint" data-api-field="endpoint" type="url" inputmode="url" placeholder="https://api.example.com/v1" value="${escapeHTML(activeProfile.endpoint)}" />
              <div class="field-hint">填写到 /v1 即可；请求会自动补 /chat/completions 和 /models。</div>
            </div>
            <div class="field">
              <label for="apiKey">API key</label>
              <input id="apiKey" data-api-field="apiKey" type="password" autocomplete="off" placeholder="sk-..." value="${escapeHTML(activeProfile.apiKey)}" />
            </div>
            <div class="field">
              <label for="customHeaders">Custom headers JSON</label>
              <textarea id="customHeaders" data-api-field="customHeaders" placeholder='{"HTTP-Referer":"http://localhost"}'>${escapeHTML(activeProfile.customHeaders)}</textarea>
            </div>
            <button class="settings-row" type="button" data-action="toggle-proxy">
              ${icon("link")}
              <span class="row-label">Vercel proxy</span>
              <span class="switch ${activeProfile.useProxy ? "is-on" : ""}" aria-hidden="true"></span>
            </button>
            <div class="field-hint">开启后通过 Vercel serverless 转发 API 请求，可解决浏览器端 CORS 限制。</div>
            <div class="api-actions">
              <button class="secondary-button" type="button" data-action="new-api-profile">${icon("plus", 18)} 新接口</button>
              <button class="secondary-button" type="button" data-action="save-api-profile">${icon("database", 18)} 保存</button>
              <button class="primary-button" type="button" data-action="fetch-models">${icon("download", 18)} 获取模型</button>
            </div>
              <div class="field-hint">${activeProfile.models.length ? `已获取 ${activeProfile.models.length} 个模型` : "还没有获取模型列表"}</div>
            </div>
          </div>

          <div class="settings-section ${isOpen("models") ? "is-open" : ""}" data-settings-section="models">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="models">
              <h2>Models</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="model-editor">
              ${settings.models
                .map(
                  (model, index) => `
                    <div class="model-card">
                      <div class="model-card-head">
                        <strong>${escapeHTML(model.label)}</strong>
                        <button class="model-stream-btn" type="button" data-action="toggle-model-stream" data-model-index="${index}">
                          ${icon("wave", 14)}
                          <span>${model.stream !== false ? "流式" : "非流式"}</span>
                        </button>
                      </div>
                      <div class="model-edit-row">
                        <input data-model-index="${index}" data-model-field="label" aria-label="模型显示名" value="${escapeHTML(model.label)}" />
                        <select data-model-index="${index}" data-model-field="modelPicker" aria-label="API 模型名">
                          ${renderModelOptions(model, modelOptions)}
                        </select>
                      </div>
                      <div class="model-sliders">
                        <div class="slider-row">
                          <label>温度 <span>${model.temperature != null ? escapeHTML(model.temperature) : "none"}</span></label>
                          ${model.temperature != null ? `<input type="range" min="0" max="2" step="0.05" value="${escapeHTML(model.temperature)}" data-model-index="${index}" data-model-field="temperature" />` : `<input type="range" min="0" max="2" step="0.05" value="0.8" data-model-index="${index}" data-model-field="temperature" disabled />`}
                          <button class="param-none-btn ${model.temperature == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="temperature">none</button>
                        </div>
                        <div class="slider-row">
                          <label>Top-P <span>${model.topP != null ? escapeHTML(model.topP) : "none"}</span></label>
                          ${model.topP != null ? `<input type="range" min="0" max="1" step="0.05" value="${escapeHTML(model.topP)}" data-model-index="${index}" data-model-field="topP" />` : `<input type="range" min="0" max="1" step="0.05" value="1" data-model-index="${index}" data-model-field="topP" disabled />`}
                          <button class="param-none-btn ${model.topP == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="topP">none</button>
                        </div>
                        <div class="slider-row">
                          <label>词频惩罚 <span>${model.frequencyPenalty != null ? escapeHTML(model.frequencyPenalty) : "none"}</span></label>
                          ${model.frequencyPenalty != null ? `<input type="range" min="-2" max="2" step="0.05" value="${escapeHTML(model.frequencyPenalty)}" data-model-index="${index}" data-model-field="frequencyPenalty" />` : `<input type="range" min="-2" max="2" step="0.05" value="0" data-model-index="${index}" data-model-field="frequencyPenalty" disabled />`}
                          <button class="param-none-btn ${model.frequencyPenalty == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="frequencyPenalty">none</button>
                        </div>
                        <div class="slider-row">
                          <label>存在惩罚 <span>${model.presencePenalty != null ? escapeHTML(model.presencePenalty) : "none"}</span></label>
                          ${model.presencePenalty != null ? `<input type="range" min="-2" max="2" step="0.05" value="${escapeHTML(model.presencePenalty)}" data-model-index="${index}" data-model-field="presencePenalty" />` : `<input type="range" min="-2" max="2" step="0.05" value="0" data-model-index="${index}" data-model-field="presencePenalty" disabled />`}
                          <button class="param-none-btn ${model.presencePenalty == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="presencePenalty">none</button>
                        </div>
                        <div class="slider-row">
                          <label>回复令牌 <span>${model.maxTokens != null ? escapeHTML(model.maxTokens) : "none"}</span></label>
                          ${model.maxTokens != null ? `<input type="range" min="256" max="16384" step="256" value="${escapeHTML(model.maxTokens)}" data-model-index="${index}" data-model-field="maxTokens" />` : `<input type="range" min="256" max="16384" step="256" value="4096" data-model-index="${index}" data-model-field="maxTokens" disabled />`}
                          <button class="param-none-btn ${model.maxTokens == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="maxTokens">none</button>
                        </div>
                        <div class="slider-row">
                          <label>上下文预算(K) <span>${model.contextTokens != null ? escapeHTML(formatContextTokenBudgetK(model.contextTokens)) : "none"}</span></label>
                          <input type="number" min="1" step="1" inputmode="numeric" placeholder="none" value="${model.contextTokens != null ? escapeHTML(formatContextTokenBudgetK(model.contextTokens)) : ""}" data-model-index="${index}" data-model-field="contextTokens" />
                          <button class="param-none-btn ${model.contextTokens == null ? "is-none" : ""}" type="button" data-action="toggle-param-none" data-model-index="${index}" data-param="contextTokens">none</button>
                        </div>
                      </div>
                    </div>
                  `
                )
                .join("")}
            </div>
            </div>
          </div>

          <div class="settings-section ${isOpen("profile") ? "is-open" : ""}" data-settings-section="profile">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="profile">
              <h2>Profile</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="field">
              <label for="profileName">Name</label>
              <input id="profileName" data-setting="profileName" value="${escapeHTML(settings.profileName)}" />
            </div>
            <div class="field">
              <label for="systemPrompt">Global prompt</label>
              <textarea id="systemPrompt" data-setting-draft="systemPromptDraft">${escapeHTML(state.systemPromptDraft)}</textarea>
              <div class="field-actions">
                <button class="btn-minor" type="button" data-action="save-system-prompt">保存</button>
                <button class="btn-minor" type="button" data-action="reset-system-prompt">重置</button>
              </div>
            </div>
            </div>
          </div>

          ${renderToolboxSection(isOpen)}

          <div class="settings-section ${isOpen("preferences") ? "is-open" : ""}" data-settings-section="preferences">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="preferences">
              <h2>Preferences</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="settings-row">${icon("moon")}<span class="row-label">Appearance</span><span class="row-value">${escapeHTML(themeLabel(settings.theme))}</span></div>
            <div class="segmented" role="group" aria-label="外观">
              ${["system", "light", "dark"]
                .map(
                  (theme) => `
                    <button type="button" class="${settings.theme === theme ? "is-active" : ""}" data-action="set-theme" data-theme="${theme}">${escapeHTML(themeLabel(theme))}</button>
                  `
                )
                .join("")}
            </div>
            <div class="field">
              <label for="fontSize">字号</label>
              <select id="fontSize" data-setting="fontSize">
                ${["tiny", "compact", "regular", "large"]
                  .map(
                    (size) => `<option value="${size}" ${settings.fontSize === size ? "selected" : ""}>${escapeHTML(fontSizeLabel(size))}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="fontFamily">字体</label>
              <select id="fontFamily" data-setting="fontFamily">
                ${[
                  ["system", "系统默认"],
                  ["claude", "Claude 风格"],
                  ["dm", "DM Sans"],
                  ["jakarta", "Plus Jakarta Sans"],
                  ["lora", "Lora"],
                  ["newsreader", "Newsreader"],
                  ["sourceSerif", "Source Serif 4"],
                  ["custom", settings.customFontName || "自定义字体"]
                ]
                  .map(
                    ([value, label]) => `<option value="${value}" ${settings.fontFamily === value ? "selected" : ""}>${escapeHTML(label)}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="codeFoldLines">代码块超过几行自动折叠</label>
              <input id="codeFoldLines" data-setting="codeFoldLines" type="number" min="0" max="50" step="1" inputmode="numeric" value="${escapeHTML(settings.codeFoldLines)}" />
              <div class="field-hint">默认 5 行。填 0 就不自动折叠；HTML 代码块会显示运行按钮。</div>
            </div>
            <button class="settings-row" type="button" data-action="toggle-avatar-assistant">
              ${icon("ghost")}
              <span class="row-label">显示小机子头像</span>
              <span class="switch ${settings.showAssistantAvatar ? "is-on" : ""}" aria-hidden="true"></span>
            </button>
            <button class="settings-row" type="button" data-action="toggle-avatar-user">
              ${icon("user")}
              <span class="row-label">显示用户头像</span>
              <span class="switch ${settings.showUserAvatar ? "is-on" : ""}" aria-hidden="true"></span>
            </button>
            <div class="settings-actions">
              <button class="secondary-button" type="button" data-action="choose-font">${icon("upload", 18)} 上传 TTF</button>
              <button class="secondary-button" type="button" data-action="reset-font">系统字体</button>
            </div>
            <input class="hidden-file" id="font-file" type="file" accept=".ttf,font/ttf,application/x-font-ttf" />
            <button class="settings-row" type="button" data-action="language-placeholder">
              ${icon("globe")}
              <span class="row-label">Speech language</span>
              <span class="row-value">${escapeHTML(settings.language)}</span>
            </button>
            <button class="settings-row" type="button" data-action="privacy-placeholder">
              ${icon("shield")}
              <span class="row-label">Privacy</span>
              ${icon("chevronRight", 20)}
            </button>
            </div>
          </div>

          <div class="settings-section ${isOpen("data") ? "is-open" : ""}" data-settings-section="data">
            <button class="settings-section-head" type="button" data-action="toggle-section" data-section="data">
              <h2>Local data</h2>
              ${icon("chevronRight", 18)}
            </button>
            <div class="settings-panel">
            <div class="settings-actions">
              <button class="secondary-button" type="button" data-action="export-data">${icon("download", 18)} 导出</button>
              <button class="secondary-button" type="button" data-action="import-data">${icon("upload", 18)} 导入</button>
            </div>
            <div class="settings-actions">
              <button class="danger-button" type="button" data-action="clear-history">${icon("trash", 18)} 清空历史</button>
              <button class="secondary-button" type="button" data-action="new-chat">${icon("plus", 18)} 新对话</button>
            </div>
            <input class="hidden-file" id="import-file" type="file" accept="application/json,.json" />
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function themeLabel(theme) {
  if (theme === "light") return "Light";
  if (theme === "dark") return "Dark";
  return "System";
}

function fontSizeLabel(size) {
  if (size === "tiny") return "更小";
  if (size === "regular") return "标准";
  if (size === "large") return "偏大";
  return "紧凑";
}

function renderModelOptions(model, options) {
  const selectedValue = model.apiName
    ? `${model.apiProfileId || ""}::${model.apiName}`
    : "";
  const hasSelected = options.some(
    (option) => option.apiName === model.apiName && option.apiProfileId === model.apiProfileId
  );
  const customOption =
    model.apiName && !hasSelected
      ? `<option value="${escapeHTML(selectedValue)}" selected>${escapeHTML(model.apiName)}</option>`
      : "";
  return `
    <option value="">选择真实模型 ID</option>
    ${customOption}
    ${options
      .map((option) => {
        const value = `${option.apiProfileId}::${option.apiName}`;
        return `<option value="${escapeHTML(value)}" ${value === selectedValue ? "selected" : ""}>${escapeHTML(option.label)}</option>`;
      })
      .join("")}
  `;
}

function renderActionSheet() {
  return `
    <div class="action-popover">
      <button class="action-row" type="button" data-action="pick-image">${icon("upload")}<span>上传图片</span></button>
      <button class="action-row" type="button" data-action="export-current">${icon("download")}<span>导出当前对话</span></button>
    </div>
  `;
}

function showActionSheet() {
  const container = app.querySelector(".app");
  if (!container || state.actionSheetOpen) return;
  state.actionSheetOpen = true;
  const backdrop = document.createElement("button");
  backdrop.className = "action-popover-backdrop";
  backdrop.type = "button";
  backdrop.setAttribute("data-action", "close-actions");
  backdrop.setAttribute("aria-label", "关闭");
  backdrop.addEventListener("click", handleActionClick);
  const popover = document.createElement("div");
  popover.innerHTML = renderActionSheet();
  popover.querySelectorAll("[data-action]").forEach((el) => {
    el.addEventListener("click", handleActionClick);
  });
  container.appendChild(backdrop);
  container.appendChild(popover.firstElementChild);
}

function hideActionSheet() {
  if (!state.actionSheetOpen) return;
  state.actionSheetOpen = false;
  const container = app.querySelector(".app");
  if (!container) return;
  container.querySelector(".action-popover-backdrop")?.remove();
  container.querySelector(".action-popover")?.remove();
}

function bindEvents() {
  app.querySelectorAll("[data-action]").forEach((element) => {
    element.addEventListener("click", handleActionClick);
  });

  const composer = app.querySelector(".composer-wrap");
  if (composer) {
    composer.addEventListener("submit", (event) => {
      event.preventDefault();
      if (composer.dataset.action === "send-workspace-message") {
        sendWorkspaceMessage();
      } else {
        sendMessage();
      }
    });
  }

  const textarea = app.querySelector("#composer-input");
  if (textarea) {
    textarea.addEventListener("input", (event) => {
      state.composer = event.target.value;
      autoGrow(event.target);
      updateSendIcon();
      updateContextBarText();
    });
    textarea.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        sendMessage();
      }
    });
  }

  const messagesEl = app.querySelector("#messages");
  if (messagesEl) {
    messagesEl.addEventListener("click", (event) => {
      const img = event.target.closest(".msg-image");
      if (img) {
        event.preventDefault();
        event.stopPropagation();
        const messageEl = img.closest("[data-message-id]");
        if (!messageEl) return;
        const messageId = messageEl.dataset.messageId;
        const conversation = getActiveConversation();
        const message = conversation.messages.find((m) => m.id === messageId);
        if (message && message.images && message.images.length) {
          const index = parseInt(img.dataset.index || "0", 10);
          openLightbox(message.images, index);
        }
        return;
      }
      const button = event.target.closest(".thinking-summary");
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      const thoughtId = button.dataset.thoughtId;
      if (!thoughtId) return;
      const block = button.closest(".thinking-block");
      const content = block?.querySelector(".thinking-content");
      if (state.openThoughtIds.has(thoughtId)) {
        state.openThoughtIds.delete(thoughtId);
        if (block) block.classList.remove("is-open");
        if (content) content.style.display = "none";
      } else {
        state.openThoughtIds.add(thoughtId);
        if (block) block.classList.add("is-open");
        if (content) content.style.display = "";
      }
    });

    messagesEl.addEventListener("click", (event) => {
      const capsule = event.target.closest("[data-action='toggle-msg-detail']");
      if (!capsule) return;
      event.preventDefault();
      event.stopPropagation();
      const isOpen = capsule.classList.toggle("is-open");
      capsule.setAttribute("aria-expanded", String(isOpen));
    });
  }

  app.querySelectorAll("[data-setting]").forEach((element) => {
    const onSettingChange = (event) => {
      const key = event.target.dataset.setting;
      if (key === "codeFoldLines") {
        state.settings.codeFoldLines = Math.max(0, Math.min(50, Number(event.target.value) || 0));
      } else {
        state.settings[key] = event.target.value;
      }
      saveSettings();
      updateNoticeText();
    };
    element.addEventListener("input", onSettingChange);
    element.addEventListener("change", onSettingChange);
  });

  app.querySelectorAll("[data-setting-draft]").forEach((element) => {
    const onDraftChange = (event) => {
      const key = event.target.dataset.settingDraft;
      state[key] = event.target.value;
    };
    element.addEventListener("input", onDraftChange);
  });

  app.querySelectorAll("[data-api-field]").forEach((element) => {
    const onApiChange = (event) => {
      const profile = getActiveApiProfile();
      profile[event.target.dataset.apiField] = event.target.value;
      saveSettings();
      updateNoticeText();
    };
    element.addEventListener("input", onApiChange);
    element.addEventListener("change", onApiChange);
  });

  const apiProfileSelect = app.querySelector("#apiProfileSelect");
  if (apiProfileSelect) {
    apiProfileSelect.addEventListener("change", (event) => {
      state.settings.activeApiId = event.target.value;
      saveSettings();
      rerenderKeepingSettingsScroll();
    });
  }

  app.querySelectorAll("[data-model-field]").forEach((element) => {
    const onModelChange = (event) => {
      const index = Number(event.target.dataset.modelIndex);
      const field = event.target.dataset.modelField;
      if (field === "modelPicker") {
        const [apiProfileId, apiName] = event.target.value.split("::");
        state.settings.models[index].apiProfileId = apiProfileId || "";
        state.settings.models[index].apiName = apiName || "";
      } else if (["temperature", "topP", "frequencyPenalty", "presencePenalty", "maxTokens", "contextTokens"].includes(field)) {
        const rawValue = event.target.value;
        const value = Number(rawValue);
        if (field === "contextTokens" && rawValue.trim() === "") {
          state.settings.models[index][field] = null;
        } else if (field === "contextTokens") {
          if (!Number.isFinite(value)) return;
          state.settings.models[index][field] = Math.max(1000, Math.round(value * 1000));
        } else {
          if (!Number.isFinite(value)) return;
          state.settings.models[index][field] = field === "maxTokens" ? Math.round(value) : value;
        }
        const slider = event.target;
        const label = slider.previousElementSibling?.querySelector("span");
        if (label) {
          const nextValue = state.settings.models[index][field];
          label.textContent = nextValue == null ? "none" : (field === "contextTokens" ? formatContextTokenBudgetK(nextValue) : String(nextValue));
        }
        if (field === "contextTokens") {
          const button = event.target.nextElementSibling;
          if (button) button.classList.toggle("is-none", state.settings.models[index][field] == null);
        }
      } else {
        state.settings.models[index][field] = event.target.value;
      }
      saveSettings();
    };
    element.addEventListener("input", onModelChange);
    element.addEventListener("change", onModelChange);
  });

  app.querySelectorAll("[data-memory-filter]").forEach((element) => {
    const onMemoryFilterChange = (event) => {
      state.memoryFilter[event.target.dataset.memoryFilter] = event.target.value;
      scheduleSettingsFilterRender();
    };
    element.addEventListener("input", onMemoryFilterChange);
    element.addEventListener("change", onMemoryFilterChange);
  });

  app.querySelectorAll("[data-memory-editor-field]").forEach((element) => {
    const onMemoryEditorChange = (event) => {
      if (!state.memoryEditor) return;
      state.memoryEditor[event.target.dataset.memoryEditorField] = event.target.value;
    };
    element.addEventListener("input", onMemoryEditorChange);
    element.addEventListener("change", onMemoryEditorChange);
  });

  app.querySelectorAll("[data-diary-filter]").forEach((element) => {
    const onDiaryFilterChange = (event) => {
      state.diaryFilter[event.target.dataset.diaryFilter] = event.target.value;
      state.diaryDetailId = "";
      state.diaryShowHistory = false;
      if (state.activeView === "diary") {
        scheduleDiaryPageRender();
      } else {
        scheduleSettingsFilterRender();
      }
    };
    element.addEventListener("input", onDiaryFilterChange);
    element.addEventListener("change", onDiaryFilterChange);
  });

  app.querySelectorAll("[data-files-filter]").forEach((element) => {
    element.addEventListener("input", (event) => {
      state.filesFilterQuery = event.target.value;
      state.fileDetailId = "";
      state.filePreviewId = "";
      render();
    });
  });

  app.querySelectorAll("[data-workspaces-filter]").forEach((element) => {
    element.addEventListener("input", (event) => {
      state.workspacesFilterQuery = event.target.value;
      render();
    });
  });

  const importFile = app.querySelector("#import-file");
  if (importFile) {
    importFile.addEventListener("change", handleImportFile);
  }

  const appIconFile = app.querySelector("#app-icon-file");
  if (appIconFile) {
    appIconFile.addEventListener("change", handleAppIconFile);
  }

  const fontFile = app.querySelector("#font-file");
  if (fontFile) {
    fontFile.addEventListener("change", handleFontFile);
  }

  const attachmentFile = app.querySelector("#attachment-file");
  if (attachmentFile) {
    attachmentFile.addEventListener("change", handleAttachmentFile);
  }

  const attachmentImage = app.querySelector("#attachment-image");
  if (attachmentImage) {
    attachmentImage.addEventListener("change", handleAttachmentImage);
  }

  bindUserMessageLongPress();
}

function bindUserMessageLongPress() {
  app.querySelectorAll('.message.user[data-message-id]').forEach((element) => {
    let timer = 0;
    const open = () => {
      state.userActionMessageId = element.dataset.messageId;
      render();
    };
    const clear = () => {
      window.clearTimeout(timer);
      timer = 0;
    };
    element.addEventListener("touchstart", () => {
      clear();
      timer = window.setTimeout(open, 520);
    }, { passive: true });
    element.addEventListener("touchend", clear, { passive: true });
    element.addEventListener("touchmove", clear, { passive: true });
    element.addEventListener("mousedown", () => {
      clear();
      timer = window.setTimeout(open, 520);
    });
    element.addEventListener("mouseup", clear);
    element.addEventListener("mouseleave", clear);
  });
}

function handleActionClick(event) {
  const target = event.currentTarget;
  if (event.target !== target && event.target.closest("[data-action]") !== target) return;
  const action = target.dataset.action;
  const id = target.dataset.id;
  const actionMap = {
    "open-drawer": () => {
      state.drawerOpen = true;
      state.modelOpen = false;
      const appDiv = app.querySelector(".app");
      if (appDiv) { appDiv.classList.add("drawer-open"); return; }
      render();
    },
    "close-drawer": () => {
      state.drawerOpen = false;
      const appDiv = app.querySelector(".app");
      if (appDiv) { appDiv.classList.remove("drawer-open"); return; }
      render();
    },
    "open-chat-page": () => {
      state.activeView = "chat";
      state.diaryDetailId = "";
      state.diaryShowHistory = false;
      state.drawerOpen = false;
      render();
    },
    "toggle-models": () => {
      state.modelOpen = !state.modelOpen;
      state.drawerOpen = false;
      const backdrop = app.querySelector(".popover-backdrop");
      const popover = app.querySelector(".model-popover");
      if (!backdrop || !popover) { render(); return; }
      backdrop.classList.toggle("is-visible", state.modelOpen);
      popover.classList.toggle("is-visible", state.modelOpen);
      if (state.modelOpen) syncModelPopoverUI();
      const appDiv = app.querySelector(".app");
      if (appDiv) appDiv.classList.remove("drawer-open");
    },
    "close-models": () => {
      state.modelOpen = false;
      const backdrop = app.querySelector(".popover-backdrop");
      const popover = app.querySelector(".model-popover");
      if (backdrop) backdrop.classList.remove("is-visible");
      if (popover) popover.classList.remove("is-visible");
    },
    "open-settings": () => {
      state.settingsOpen = true;
      state.modelOpen = false;
      state.drawerOpen = false;
      state.actionSheetOpen = false;
      state.notificationsOpen = false;
      render();
    },
    "close-settings": () => {
      state.settingsOpen = false;
      render();
    },
    "toggle-section": () => {
      const section = target.dataset.section;
      if (!section) return;
      if (state.settingsSectionsOpen.has(section)) {
        state.settingsSectionsOpen.delete(section);
      } else {
        state.settingsSectionsOpen.add(section);
      }
      rerenderKeepingSettingsScroll();
    },
    "new-chat": () => {
      state.activeView = "chat";
      state.diaryDetailId = "";
      state.privateMode = false;
      state.privateMessages = [];
      state.composer = "";
      state.attachments = [];
      state.activeDraft = null;
      state.activeId = "";
      createConversation(true);
      state.drawerOpen = false;
      state.settingsOpen = false;
      state.actionSheetOpen = false;
      render();
    },
    "select-chat": () => {
      state.activeView = "chat";
      state.diaryDetailId = "";
      state.privateMode = false;
      state.activeId = id;
      state.activeDraft = null;
      state.drawerOpen = false;
      saveConversations();
      render();
    },
    "toggle-star": () => {
      const item = state.conversations.find((conversation) => conversation.id === id);
      if (item) {
        item.starred = !item.starred;
        saveConversations();
        render();
      }
    },
    "delete-chat": () => deleteConversation(id),
    "select-model": () => selectModel(id),
    "enter-private": () => enterPrivateMode(),
    "exit-private": () => exitPrivateMode(),
    "open-actions": () => {
      showActionSheet();
    },
    "close-actions": () => {
      hideActionSheet();
    },
    "toggle-web-search": () => {
      state.settings.webSearchEnabled = !state.settings.webSearchEnabled;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-fetch-url": () => {
      state.settings.fetchUrlEnabled = !state.settings.fetchUrlEnabled;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "pick-image": () => app.querySelector("#attachment-image")?.click(),
    "choose-app-icon": () => app.querySelector("#app-icon-file")?.click(),
    "reset-app-icon": () => {
      state.settings.customIcon = "";
      saveSettings();
      rerenderKeepingSettingsScroll();
      showToast("已恢复默认图标");
    },
    "restore-app-defaults": () => restoreAppDefaults(),
    "choose-font": () => app.querySelector("#font-file")?.click(),
    "reset-font": () => {
      state.settings.fontFamily = "system";
      state.settings.customFontName = "";
      state.settings.customFontSrc = "";
      saveSettings();
      rerenderKeepingSettingsScroll();
      showToast("已切回系统字体");
    },
    "new-api-profile": () => addApiProfile(),
    "save-api-profile": () => {
      saveSettings();
      rerenderKeepingSettingsScroll();
      showToast("接口已保存");
    },
    "fetch-models": () => fetchModelsForActiveApi(),
    "open-diary-page": () => openDiaryPage(),
    "open-memory-page": () => {
      state.activeView = "memory";
      state.drawerOpen = false;
      state.modelOpen = false;
      state.settingsOpen = false;
      state.actionSheetOpen = false;
      state.diaryDetailId = "";
      render();
    },
    "voice-placeholder": () => showToast("语音输入先预留，后面可以接 Web Speech 或原生能力"),
    "persona-placeholder": () => openDiaryPage(),
    "artifacts-placeholder": () => openFilesPage(),
    "open-files-page": () => openFilesPage(),
    "open-workspaces-page": () => openWorkspacesPage(),
    "new-workspace": () => {
      const name = prompt("工作区名称：", "我的工作区");
      if (!name || !name.trim()) return;
      const now = new Date().toISOString();
      state.workspaces.push({
        id: makeId(),
        name: name.trim(),
        files: [],
        messages: [],
        createdAt: now,
        updatedAt: now
      });
      saveWorkspaces();
      render();
    },
    "open-workspace": () => {
      state.workspaceDetailId = id;
      state.workspaceTab = "files";
      render();
    },
    "back-to-workspaces": () => {
      state.workspaceDetailId = "";
      render();
    },
    "delete-workspace": () => {
      if (!confirm("删除这个工作区？所有文件都会丢失。")) return;
      if (!confirm("再次确认：工作区删除后无法恢复。")) return;
      state.workspaces = state.workspaces.filter((w) => w.id !== id);
      state.workspaceDetailId = "";
      saveWorkspaces();
      render();
    },
    "switch-workspace-tab": () => {
      state.workspaceTab = target.dataset.tab || "files";
      render();
    },
    "send-workspace-message": () => sendWorkspaceMessage(),
    "view-workspace-file": () => {
      const wsId = target.dataset.wsId;
      const fileId = target.dataset.fileId;
      if (!wsId || !fileId) return;
      const ws = state.workspaces.find((w) => w.id === wsId);
      if (!ws) return;
      const file = (Array.isArray(ws.files) ? ws.files : []).find((f) => f.id === fileId);
      if (!file) return;
      const lang = getFileLang(file.name, file.type);
      const win = window.open("", "_blank");
      if (!win) {
        showToast("弹窗被拦截，请允许弹窗");
        return;
      }
      if (lang === "html" || lang === "svg") {
        win.document.write(file.content);
        win.document.close();
      } else {
        win.document.write(`<html><body><pre>${escapeHTML(file.content)}</pre></body></html>`);
        win.document.close();
      }
    },
    "about-app": () => showToast("这是本地优先的网页聊天壳，API Key 只保存在当前浏览器"),
    "language-placeholder": () => showToast("当前语音语言为 ZH-CN"),
    "privacy-placeholder": () => showToast("私密对话不会落盘，导出默认不包含 API Key"),
    "toggle-stream": () => {},
    "toggle-param-none": () => {
      const index = Number(target.dataset.modelIndex);
      const param = target.dataset.param;
      if (!Number.isFinite(index) || !param) return;
      const model = state.settings.models[index];
      if (!model) return;
      if (model[param] == null) {
        const defaults = { temperature: 0.8, topP: 1, frequencyPenalty: 0, presencePenalty: 0, maxTokens: 4096, contextTokens: 128000 };
        model[param] = defaults[param] || 0;
      } else {
        model[param] = null;
      }
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-model-stream": () => {
      const index = Number(target.dataset.modelIndex);
      if (!Number.isFinite(index)) return;
      const model = state.settings.models[index];
      if (!model) return;
      model.stream = model.stream === false ? true : false;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-proxy": () => {
      const profile = getActiveApiProfile();
      profile.useProxy = !profile.useProxy;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-splash-random": () => {
      state.settings.splashRandom = !state.settings.splashRandom;
      state.splashPhrase = chooseSplashPhrase();
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-avatar-assistant": () => {
      state.settings.showAssistantAvatar = !state.settings.showAssistantAvatar;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-avatar-user": () => {
      state.settings.showUserAvatar = !state.settings.showUserAvatar;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "set-theme": () => {
      state.settings.theme = target.dataset.theme;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-toolbox": () => {
      state.settings.toolboxEnabled = !state.settings.toolboxEnabled;
      state._systemPromptDirty = true;
      saveSettings();
      rerenderKeepingSettingsScroll();
    },
    "toggle-tool": () => toggleToolEnabled(target.dataset.tool),
    "new-memory": () => startMemoryEditor(),
    "edit-memory": () => startMemoryEditor(id),
    "cancel-memory-editor": () => {
      state.memoryEditor = null;
      rerenderKeepingSettingsScroll();
    },
    "save-memory-editor": () => saveMemoryEditor(),
    "delete-memory": () => deleteMemoryFromUi(id),
    "filter-memory": () => {
      state.memoryFilter.level = target.dataset.level || "all";
      render();
    },
    "restore-memory": () => restoreMemoryFromUi(id),
    "toggle-diary-view-mode": () => {
      state.diaryViewMode = state.diaryViewMode === "grid" ? "list" : "grid";
      state.settings.diaryViewMode = state.diaryViewMode;
      saveSettings();
      render();
    },
    "open-diary-detail": () => {
      state.diaryDetailId = id;
      state.diaryHistoryView = "";
      render();
    },
    "close-diary-detail": () => {
      state.diaryDetailId = "";
      state.diaryHistoryView = "";
      render();
    },
    "open-diary-history": () => {
      state.diaryHistoryView = "list";
      render();
    },
    "close-diary-history": () => {
      state.diaryHistoryView = "";
      render();
    },
    "open-diary-version": () => {
      state.diaryHistoryView = id;
      render();
    },
    "close-diary-version": () => {
      state.diaryHistoryView = "list";
      render();
    },
    "toggle-diary-history": () => {
      state.diaryShowHistory = !state.diaryShowHistory;
      render();
    },
    "export-diary": () => exportDiary(id),
    "run-file": () => {
      state.filePreviewId = id;
      render();
    },
    "close-file-preview": () => {
      state.filePreviewId = "";
      render();
    },
    "filter-files": () => {
      state.filesFilterQuery = document.querySelector("#filesQuery")?.value || "";
      render();
    },
    "open-file-detail": () => {
      state.fileDetailId = id;
      state.fileHistoryView = "";
      render();
    },
    "close-file-detail": () => {
      state.fileDetailId = "";
      state.fileHistoryView = "";
      render();
    },
    "open-file-history": () => {
      state.fileHistoryView = "list";
      render();
    },
    "close-file-history": () => {
      state.fileHistoryView = "";
      render();
    },
    "open-file-version": () => {
      state.fileHistoryView = id;
      render();
    },
    "close-file-version": () => {
      state.fileHistoryView = "list";
      render();
    },
    "copy-file-content": () => {
      const file = state.userFiles.find((f) => f.id === id);
      if (!file) return;
      writeClipboard(file.content || "");
    },
    "export-file": () => exportFile(id),
    "delete-file": () => {
      const file = state.userFiles.find((f) => f.id === id);
      if (!file) return;
      if (!confirm("删除这个文件？")) return;
      file.status = "deleted";
      file.deleteReason = file.deleteReason || "用户手动删除";
      file.updatedAt = new Date().toISOString();
      state.fileDetailId = "";
      state.filePreviewId = "";
      saveUserFiles();
      render();
      showToast("文件已删除");
    },
    "approve-tool-call": () => resolvePendingToolApproval(true),
    "deny-tool-call": () => resolvePendingToolApproval(false),
    "toggle-notifications": () => {
      state.notificationsOpen = !state.notificationsOpen;
      const bar = app.querySelector("#notice-bar");
      if (!bar) { render(); return; }
      bar.classList.toggle("is-expanded", state.notificationsOpen);
      if (state.notificationsOpen) {
        const activeNotifs = state.notifications.filter((n) => n.action);
        let capsule = bar.querySelector(".notice-capsule");
        if (!capsule) {
          capsule = document.createElement("div");
          capsule.className = "notice-capsule";
          bar.appendChild(capsule);
        }
        capsule.innerHTML = activeNotifs.slice(0, 3).map((n) => `
          <div class="notice-row ${n.type}">
            <span class="notice-dot" style="background:${n.type === "danger" ? "#bd3e3e" : n.type === "notice" ? "#c96f47" : "#2f76c2"}"></span>
            <span>${escapeHTML(n.text)}</span>
            ${n.action.type === "approve" ? `<button type="button" data-action="open-approval" data-id="${escapeHTML(n.data)}">处理</button>` : `<button type="button" data-action="go-notification" data-view="${escapeHTML(n.action.view)}" data-id="${escapeHTML(n.action.id || "")}">查看</button>`}
          </div>
        `).join("") + (activeNotifs.length > 3 ? `<div class="notice-row-more">还有 ${activeNotifs.length - 3} 条待办</div>` : "");
        bindEvents();
      } else {
        const capsule = bar.querySelector(".notice-capsule");
        if (capsule) capsule.remove();
      }
    },
    "open-approval": () => {
      const notifId = target.dataset.id;
      if (!notifId) return;
      const entry = state.pendingApprovalMap[notifId];
      if (!entry) {
        showToast("这条审批已经处理或失效");
        state.notifications = state.notifications.filter((n) => n.data !== notifId);
        render();
        return;
      }
      state.pendingToolApproval = {
        id: entry.id,
        toolName: entry.toolName,
        label: entry.label,
        reason: entry.reason,
        arguments: entry.args
      };
      state.notificationsOpen = false;
      render();
    },
    "go-notification": () => {
      const view = target.dataset.view;
      const entryId = target.dataset.id || "";
      const notifs = state.notifications.filter((n) => n.action?.type !== "approve");
      if (view === "diary") {
        if (entryId) state.diaryDetailId = entryId;
        state.notifications = state.notifications.filter((n) => n.action?.view !== view);
        if (entryId) state.highlightEntry = { view: "diary", id: entryId };
        openDiaryPage();
      } else if (view === "memory") {
        state.notifications = state.notifications.filter((n) => n.action?.view !== view);
        state.activeView = "memory";
        state.drawerOpen = false;
        state.modelOpen = false;
        state.settingsOpen = false;
        state.actionSheetOpen = false;
        state.diaryDetailId = "";
        state.notificationsOpen = false;
        if (entryId) state.highlightEntry = { view: "memory", id: entryId };
        render();
      } else if (view === "files") {
        state.notifications = state.notifications.filter((n) => n.action?.view !== view);
        state.activeView = "files";
        state.drawerOpen = false;
        state.modelOpen = false;
        state.settingsOpen = false;
        state.actionSheetOpen = false;
        state.diaryDetailId = "";
        state.fileDetailId = entryId || "";
        state.notificationsOpen = false;
        if (entryId) state.highlightEntry = { view: "files", id: entryId };
        render();
      }
    },
    "export-data": () => exportAllData(),
    "import-data": () => app.querySelector("#import-file")?.click(),
    "clear-history": () => {
      clearHistory();
      rerenderKeepingSettingsScroll();
    },
    "export-current": () => exportCurrentConversation(),
    "copy-message": () => copyMessage(id),
    "copy-code": () => copyCodeBlock(target),
    "toggle-code": () => toggleCodeBlock(target),
    "run-code": () => runCodeBlock(target),
    "regenerate-message": () => regenerateMessage(id),
    "export-message": () => exportMessage(id),
    "rate-message": () => rateMessage(id, target.dataset.value),
    "branch-message": () => branchMessage(id),
    "rewrite-message": () => startEditUserMessage(id, "rewrite"),
    "edit-resend-message": () => startEditUserMessage(id, "resend"),
    "cancel-edit": () => {
      state.editingMessage = null;
      state.composer = "";
      state.attachments = [];
      render();
    },
    "stop-message": () => stopSending(),
    "close-lightbox": () => closeLightbox(),
    "lightbox-prev": () => lightboxPrev(),
    "lightbox-next": () => lightboxNext(),
    "save-system-prompt": () => {
      state.settings.systemPrompt = state.systemPromptDraft;
      state._systemPromptDirty = true;
      saveSettings();
      showToast("Prompt 已保存");
    },
    "reset-system-prompt": () => {
      state.systemPromptDraft = DEFAULT_SETTINGS.systemPrompt;
      rerenderKeepingSettingsScroll();
    }
  };
  if (actionMap[action]) {
    event.preventDefault();
    event.stopPropagation();
    actionMap[action]();
  }
}

function openDiaryPage() {
  state.activeView = "diary";
  state.drawerOpen = false;
  state.modelOpen = false;
  state.settingsOpen = false;
  state.actionSheetOpen = false;
  render();
}

function openFilesPage() {
  state.activeView = "files";
  state.drawerOpen = false;
  state.modelOpen = false;
  state.settingsOpen = false;
  state.actionSheetOpen = false;
  state.workspaceDetailId = "";
  render();
}

function openWorkspacesPage() {
  state.activeView = "workspaces";
  state.drawerOpen = false;
  state.modelOpen = false;
  state.settingsOpen = false;
  state.actionSheetOpen = false;
  render();
}

async function sendWorkspaceMessage() {
  const ws = state.workspaces.find((w) => w.id === state.workspaceDetailId);
  if (!ws) return;
  const textarea = document.querySelector("#workspace-composer-input");
  if (!textarea) return;
  const content = textarea.value.trim();
  if (!content) return;
  textarea.value = "";
  if (!Array.isArray(ws.messages)) ws.messages = [];
  ws.messages.push({ role: "user", content, id: makeId() });
  ws.updatedAt = new Date().toISOString();
  saveWorkspaces();
  render();

  try {
    const model = getActiveModel();
    if (!model?.apiName) {
      ws.messages.push({ role: "assistant", content: "请先在设置中配置 API 和模型。", id: makeId() });
      render();
      return;
    }
    const profile = getApiProfileForModel(model);
    const endpoint = profile.endpoint.trim();
    const url = profile.useProxy
      ? "/api/chat"
      : endpoint.endsWith("/chat/completions")
        ? endpoint
        : `${endpoint.replace(/\/+$/, "")}/chat/completions`;
    const apiModel = model.apiName.trim() || model.label;

    const fileContext = ws.files.length
      ? `\n\n当前工作区已有文件：\n${ws.files.map((f) => `- ${f.name} (${f.type})`).join("\n")}`
      : "";
    const systemPrompt = state.settings.systemPrompt + fileContext + "\n\n你可以使用 create_workspace_file 和 edit_workspace_file 工具来创建和编辑工作区内的文件。";

    const workspaceBudget = getModelContextTokenBudget(model);
    const workspaceTrim = trimMessagesToTokenBudget(ws.messages, workspaceBudget, estimateTokens(systemPrompt), 0.9);
    const workspaceMessages = workspaceTrim.messages;
    const workspaceSystemPrompt = workspaceTrim.dropped
      ? systemPrompt + "\n\n为控制上下文，较早的 " + workspaceTrim.dropped + " 条工作区消息已省略。请基于保留的消息继续。"
      : systemPrompt;

    const messages = [
      { role: "system", content: workspaceSystemPrompt },
      ...workspaceMessages.map((m) => ({ role: m.role, content: m.content }))
    ];

    let payload = { model: apiModel, messages };
    if (model.temperature != null) payload.temperature = model.temperature;
    if (model.topP != null) payload.top_p = model.topP;
    if (model.frequencyPenalty != null) payload.frequency_penalty = model.frequencyPenalty;
    if (model.presencePenalty != null) payload.presence_penalty = model.presencePenalty;
    applyModelOutputTokenLimit(payload, model, profile);

    const headers = { "Content-Type": "application/json" };
    const customHeaders = parseCustomHeaders(profile.customHeaders);
    if (!profile.useProxy) {
      if (profile.apiKey.trim()) headers.Authorization = `Bearer ${profile.apiKey.trim()}`;
      Object.assign(headers, customHeaders);
    }

    const response = await requestApiCompletion({
      url,
      headers,
      profile,
      endpoint: url,
      customHeaders: profile.useProxy ? customHeaders : {},
      payload: { ...payload, apiKey: profile.useProxy ? profile.apiKey : "", endpoint: profile.useProxy ? endpoint : "", customHeaders: profile.useProxy ? profile.customHeaders : "" },
      stream: true,
      signal: new AbortController().signal
    });

    const reader = response.body?.getReader();
    if (!reader) throw new Error("无响应流");

    let fullContent = "";
    const assistantMsg = { role: "assistant", content: "", id: makeId() };
    ws.messages.push(assistantMsg);

    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6);
        if (data === "[DONE]") break;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content || "";
          fullContent += delta;
          assistantMsg.content = fullContent;
          render();
        } catch {}
      }
    }
    ws.updatedAt = new Date().toISOString();
    saveWorkspaces();
    render();
  } catch (error) {
    ws.messages.push({ role: "assistant", content: `出错了：${error.message}`, id: makeId() });
    render();
  }
}

function updateSendIcon() {
  const button = app.querySelector(".round-send");
  if (!button || state.sending) return;
  button.innerHTML = icon(state.composer.trim() || state.attachments.length ? "send" : "wave", 24);
}

function updateNoticeText() {
  const notice = app.querySelector(".notice-bar span");
  if (notice) notice.textContent = getApiNotice();
}

function autoGrow(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${Math.min(textarea.scrollHeight, 132)}px`;
}

function scrollMessagesToBottom() {
  const messages = app.querySelector("#messages");
  if (messages) messages.scrollTop = messages.scrollHeight;
}

function syncModelPopoverUI() {
  const popover = app.querySelector(".model-popover");
  if (!popover) return;
  const modelButtons = popover.querySelectorAll('[data-action="select-model"]');
  modelButtons.forEach((btn) => {
    const checkEl = btn.lastElementChild;
    if (!checkEl || checkEl.tagName !== "SPAN") return;
    checkEl.innerHTML = btn.dataset.id === state.settings.activeModelId ? icon("check", 22) : "";
  });
}

function selectModel(id) {
  if (!state.settings.models.some((model) => model.id === id)) return;
  state.settings.activeModelId = id;
  const conversation = getActiveConversation();
  conversation.modelId = id;
  touchConversation(conversation);
  saveSettings();
  persistActiveConversation();
  state.modelOpen = false;
  syncModelPopoverUI();
  const backdrop = app.querySelector(".popover-backdrop");
  const popover = app.querySelector(".model-popover");
  if (backdrop && popover) {
    backdrop.classList.remove("is-visible");
    popover.classList.remove("is-visible");
    const titleEl = app.querySelector(".model-title span");
    if (titleEl) {
      const selected = state.settings.models.find((m) => m.id === id);
      if (selected) titleEl.textContent = selected.label;
    }
  } else {
    render();
  }
}

function enterPrivateMode() {
  state.privateMode = true;
  state._systemPromptDirty = true;
  state.privateMessages = [];
  state.drawerOpen = false;
  state.modelOpen = false;
  state.settingsOpen = false;
  state.actionSheetOpen = false;
  state.composer = "";
  state.attachments = [];
  render();
}

function exitPrivateMode() {
  if (state.privateMessages.length && !confirm("结束私密对话？本轮内容不会保存。")) return;
  state.privateMode = false;
  state._systemPromptDirty = true;
  state.privateMessages = [];
  state.composer = "";
  state.attachments = [];
  ensureActiveConversation();
  render();
}

function deleteConversation(id) {
  const item = state.conversations.find((conversation) => conversation.id === id);
  if (!item) return;
  if (!confirm(`删除"${item.title || "新的对话"}"？`)) return;
  if (!confirm("再次确认：删除后无法找回。")) return;
  state.conversations = state.conversations.filter((conversation) => conversation.id !== id);
  if (state.activeId === id) {
    state.activeId = state.conversations[0]?.id || "";
  }
  ensureActiveConversation();
  saveConversations();
  render();
}

function findMessageById(id) {
  const conversation = getActiveConversation();
  const index = conversation.messages.findIndex((message) => message.id === id);
  return {
    conversation,
    index,
    message: index >= 0 ? conversation.messages[index] : null
  };
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("已复制");
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    showToast("已复制");
  }
}

function copyMessage(id) {
  const { message } = findMessageById(id);
  if (!message) return;
  writeClipboard(message.content || "");
  state.userActionMessageId = "";
  render();
}

function findCodeBlock(button) {
  const block = button.closest("[data-code-block]");
  const code = block?.querySelector("code")?.textContent || "";
  return { block, code };
}

function copyCodeBlock(button) {
  const { code } = findCodeBlock(button);
  if (code) writeClipboard(code);
}

function toggleCodeBlock(button) {
  const { block } = findCodeBlock(button);
  if (!block) return;
  const collapsed = block.classList.toggle("is-collapsed");
  button.textContent = collapsed ? "展开" : "收起";
}

function runCodeBlock(button) {
  const { code } = findCodeBlock(button);
  if (!code) return;
  const blob = new Blob([code], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, "_blank");
  if (opened) opened.opener = null;
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  if (!opened) showToast("浏览器拦截了新窗口，请允许弹窗后再运行");
}

function exportMessage(id) {
  const { message } = findMessageById(id);
  if (!message) return;
  downloadText(`Chat_${formatExportTimestamp()}.txt`, message.content || "");
}

function rateMessage(id, value) {
  const { conversation, message } = findMessageById(id);
  if (!message || message.role !== "assistant") return;
  message.feedback = message.feedback === value ? "" : value;
  if (!Array.isArray(conversation.systemRecords)) conversation.systemRecords = [];
  conversation.systemRecords.push({
    id: makeId(),
    type: "feedback",
    messageId: id,
    value: message.feedback || "cleared",
    createdAt: new Date().toISOString()
  });
  touchConversation(conversation);
  persistActiveConversation();
  render();
}

function branchMessage(id) {
  const { conversation, index, message } = findMessageById(id);
  if (!message || index < 0) return;
  const now = new Date().toISOString();
  const branch = {
    id: makeId(),
    title: `${conversation.title || "对话"} · 分支`,
    starred: false,
    modelId: conversation.modelId || state.settings.activeModelId,
    createdAt: now,
    updatedAt: now,
    messages: conversation.messages.slice(0, index + 1).map((item) => ({
      ...JSON.parse(JSON.stringify(item)),
      id: makeId()
    })),
    systemRecords: [
      {
        id: makeId(),
        type: "branch",
        fromConversationId: conversation.id,
        fromMessageId: id,
        createdAt: now
      }
    ]
  };
  state.privateMode = false;
  state.privateMessages = [];
  state.conversations.unshift(branch);
  state.activeId = branch.id;
  state.drawerOpen = false;
  state.userActionMessageId = "";
  saveConversations();
  render();
  showToast("已创建分支会话");
}

function startEditUserMessage(id, mode) {
  const { message } = findMessageById(id);
  if (!message || message.role !== "user") return;
  state.editingMessage = { messageId: id, mode };
  state.composer = message.content || "";
  state.attachments = [];
  state.userActionMessageId = "";
  render();
  requestAnimationFrame(() => {
    const textarea = document.querySelector("#composer-input");
    if (textarea) {
      textarea.focus();
      textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      autoGrow(textarea);
    }
  });
}

async function regenerateMessage(id) {
  if (state.sending) return;
  const { conversation, index, message } = findMessageById(id);
  if (!message || message.role !== "assistant" || index <= 0) return;
  const previousUser = [...conversation.messages.slice(0, index)].reverse().find((item) => item.role === "user");
  if (!previousUser) {
    showToast("没有找到可重新回答的用户消息");
    return;
  }
  conversation.messages = conversation.messages.slice(0, index);
  const assistantMessage = {
    id: makeId(),
    role: "assistant",
    content: "",
    thoughts: [],
    _statusCapsules: [],
    _startTime: Date.now(),
    createdAt: new Date().toISOString()
  };
  conversation.messages.push(assistantMessage);
  touchConversation(conversation);
  persistActiveConversation();
  await runAssistantGeneration(conversation, assistantMessage);
}

function addApiProfile() {
  const profile = {
    id: makeId(),
    name: `接口 ${state.settings.apiProfiles.length + 1}`,
    endpoint: "",
    apiKey: "",
    customHeaders: "",
    useProxy: false,
    models: []
  };
  state.settings.apiProfiles.push(profile);
  state.settings.activeApiId = profile.id;
  saveSettings();
  rerenderKeepingSettingsScroll();
}

async function fetchModelsForActiveApi() {
  const profile = getActiveApiProfile();
  if (!profile.endpoint.trim() && !profile.useProxy) {
    showToast("先填写接口地址，或在 Vercel 上打开代理");
    return;
  }

  showToast("正在获取模型列表...");
  try {
    const models = await requestModelList(profile);
    if (!models.length) {
      showToast("没有读到模型列表");
      return;
    }
    profile.models = models;
    saveSettings();
    rerenderKeepingSettingsScroll();
    showToast(`已获取 ${models.length} 个模型`);
  } catch (error) {
    showToast(`获取失败：${error.message || "未知错误"}`);
  }
}

async function requestModelList(profile) {
  const headers = {
    "Content-Type": "application/json"
  };
  let response;

  if (profile.useProxy) {
    response = await fetch("/api/models", {
      method: "POST",
      headers,
      body: JSON.stringify({
        endpoint: profile.endpoint,
        apiKey: profile.apiKey.trim(),
        customHeaders: parseCustomHeaders(profile.customHeaders)
      })
    });
  } else {
    if (profile.apiKey.trim()) {
      headers.Authorization = `Bearer ${profile.apiKey.trim()}`;
    }
    Object.assign(headers, parseCustomHeaders(profile.customHeaders));
    response = await fetch(resolveModelsUrl(profile.endpoint), {
      method: "GET",
      headers
    });
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`${response.status} ${response.statusText}${text ? `: ${text.slice(0, 120)}` : ""}`);
  }

  const json = await response.json();
  return normalizeModelList(json);
}

function resolveModelsUrl(endpoint) {
  const base = endpoint.trim().replace(/\/+$/, "");
  if (base.endsWith("/chat/completions")) return base.replace(/\/chat\/completions$/, "/models");
  if (base.endsWith("/responses")) return base.replace(/\/responses$/, "/models");
  return `${base}/models`;
}

function normalizeModelList(json) {
  const source = Array.isArray(json)
    ? json
    : Array.isArray(json.data)
      ? json.data
      : Array.isArray(json.models)
        ? json.models
        : [];
  return [...new Set(source.map((item) => (typeof item === "string" ? item : item.id)).filter(Boolean))].sort();
}

function startMemoryEditor(id = "") {
  const item = id ? state.memories.find((memory) => memory.id === id) : null;
  state.memoryEditor = item
    ? {
        id: item.id,
        content: item.content,
        level: item.level,
        tags: item.tags.join(" ")
      }
    : {
        id: "",
        content: "",
        level: "important",
        tags: ""
      };
  state.settingsSectionsOpen.add("memories");
  rerenderKeepingSettingsScroll();
}

async function saveMemoryEditor() {
  if (!state.memoryEditor) return;
  const draft = state.memoryEditor;
  const content = String(draft.content || "").trim();
  if (!content) {
    showToast("先写一点记忆内容");
    return;
  }
  const now = new Date().toISOString();
  const existing = draft.id ? state.memories.find((item) => item.id === draft.id) : null;
  const saved = await saveMemoryRecord({
    ...(existing || {}),
    id: existing?.id || makeId(),
    content,
    level: MEMORY_LEVELS.includes(draft.level) ? draft.level : "important",
    tags: normalizeTags(draft.tags),
    sourceConversationId: existing?.sourceConversationId || state.activeId || "",
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    source: existing?.source || "user",
    deletedAt: ""
  });
  if (existing?.level === "critical" || saved.level === "critical") state._systemPromptDirty = true;
  state.memoryEditor = null;
  rerenderKeepingSettingsScroll();
  showToast("记忆已保存");
}

async function deleteMemoryFromUi(id) {
  const item = state.memories.find((memory) => memory.id === id);
  if (!item || item.deletedAt) return;
  if (!confirm("删除这条记忆？它会从默认搜索结果里隐藏，但导出数据仍可保留。")) return;
  if (!confirm("再次确认：真的要删除吗？")) return;
  await saveMemoryRecord({
    ...item,
    deletedAt: new Date().toISOString(),
    deleteReason: "用户在记忆管理界面删除",
    updatedAt: new Date().toISOString()
  });
  if (item.level === "critical") state._systemPromptDirty = true;
  rerenderKeepingSettingsScroll();
  showToast("记忆已删除");
}

async function restoreMemoryFromUi(id) {
  const item = state.memories.find((memory) => memory.id === id);
  if (!item) return;
  await saveMemoryRecord({
    ...item,
    deletedAt: "",
    deleteReason: "",
    updatedAt: new Date().toISOString()
  });
  if (item.level === "critical") state._systemPromptDirty = true;
  rerenderKeepingSettingsScroll();
  showToast("记忆已恢复");
}

function exportDiary(id) {
  const entry = state.diaryEntries.find((item) => item.id === id);
  if (!entry) return;
  const versions = getDiaryVersions(entry.id);
  downloadJSON(`Chat_${formatExportTimestamp()}.json`, {
    version: 1,
    exportedAt: new Date().toISOString(),
    entry,
    versions
  });
}

function exportFile(id) {
  const file = state.userFiles.find((f) => f.id === id);
  if (!file) return;
  downloadText(file.name, file.content || "");
}

function resolvePendingToolApproval(approved) {
  const pending = state.pendingToolApproval;
  if (!pending) return;
  const approvalId = pending.id;
  state.pendingToolApproval = null;
  state.notifications = state.notifications.filter((n) => n.data !== approvalId);
  state.notificationsOpen = false;

  const entry = state.pendingApprovalMap[approvalId];
  if (entry) {
    state.resolvedApprovals.push({
      ...entry,
      approved: Boolean(approved),
      resolvedAt: new Date().toISOString()
    });
    delete state.pendingApprovalMap[approvalId];
  }

  if (approved && entry) {
    const tool = TOOL_REGISTRY[entry.toolName];
    if (tool) {
      tool.executor(entry.args, {}).then((result) => {
        const item = state.resolvedApprovals.find((a) => a.id === approvalId);
        if (item) item.executedResult = result;
      }).catch((error) => {
        const item = state.resolvedApprovals.find((a) => a.id === approvalId);
        if (item) item.executedResult = { error: error.message };
      });
    }
  }

  render();
}

function touchConversation(conversation) {
  if (!conversation || state.privateMode) return;
  conversation.updatedAt = new Date().toISOString();
  state.conversations = [
    conversation,
    ...state.conversations.filter((item) => item.id !== conversation.id)
  ];
}

function formatMessagesForSummary(messages, offset) {
  return messages
    .map(function (m, index) {
      var role = m.role === "user" ? "用户" : "助手";
      var text = String(m.content || "").replace(/\s+/g, " ").trim();
      if (m._images && m._images.length) {
        text += " [含图片：" + m._images.map((img) => img.name || "image").join(", ") + "]";
      }
      if (!text) return "";
      if (text.length > 1800) text = text.slice(0, 1800) + "…";
      return `${offset + index + 1}. ${role}：${text}`;
    })
    .filter(Boolean)
    .join("\n");
}

function buildHistorySummaryPrompt(existingSummary, chunkText) {
  return [
    "请把下面这段较早的对话压缩成可继续使用的长期上下文摘要。",
    "要求：最多10句话；保留用户明确需求、偏好、约束、重要事实、文件名、代码决定、未完成事项和已经踩过的坑；删除寒暄和重复内容；不要编造未出现的信息；只输出摘要正文。",
    existingSummary ? "已有历史摘要，请合并去重并保持连贯：\n" + existingSummary : "",
    "需要折叠的较早对话：\n" + chunkText
  ].filter(Boolean).join("\n\n");
}

function getSummaryChunk(conversation, budget) {
  var messages = conversation?.messages || [];
  var start = getSummarizedMessageCount(conversation, messages);
  var endLimit = messages.length;
  if (endLimit && messages[endLimit - 1]._draft && !messages[endLimit - 1].content) {
    endLimit -= 1;
  }
  var maxEnd = Math.max(start, endLimit - CONTEXT_RECENT_MESSAGE_FLOOR);
  if (maxEnd <= start) return null;
  var chunkTokenLimit = Math.max(800, Math.min(12000, Math.floor((budget || 128000) * 0.25)));
  var end = start;
  var total = 0;
  while (end < maxEnd) {
    var nextTokens = estimateMessageTokens(messages[end]) + 4;
    if (end > start && total + nextTokens > chunkTokenLimit) break;
    total += nextTokens;
    end += 1;
  }
  if (end <= start) return null;
  if (messages[end - 1]?.role === "user" && end < maxEnd && messages[end]?.role === "assistant") {
    end += 1;
  }
  return {
    start,
    end,
    messages: messages.slice(start, end)
  };
}

async function foldNextHistoryChunk(conversation, endpoint, apiModel, profile, budget) {
  var chunk = getSummaryChunk(conversation, budget);
  if (!chunk || !chunk.messages.length) return false;
  var chunkText = formatMessagesForSummary(chunk.messages, chunk.start);
  if (!chunkText) return false;
  var prompt = buildHistorySummaryPrompt(conversation._accumulatedSummary || "", chunkText);
  var summary = await fetchSummary(prompt, endpoint, apiModel, profile);
  if (!summary) return false;
  conversation._accumulatedSummary = summary;
  conversation._summarizedCount = chunk.end;
  conversation._summaryFoldCount = getConversationFoldCount(conversation) + 1;
  delete conversation._truncatedCount;
  return true;
}

async function prepareConversationContextBudget(conversation, model, profile, endpoint, apiModel, includeTools) {
  var budget = getModelContextTokenBudget(model);
  if (budget == null || state.privateMode || !conversation || conversation.isDraft) return false;
  if (state._summaryPromise) {
    await state._summaryPromise.catch(function () {});
  }
  if (state._summarizing) return false;
  var folded = false;
  state._summarizing = true;
  try {
    for (var i = 0; i < CONTEXT_SUMMARY_MAX_FOLDS_PER_SEND; i++) {
      var stats = estimateConversationContextStats(conversation, { includeTools, model });
      var targetRatio = folded ? CONTEXT_SUMMARY_TARGET_RATIO : CONTEXT_SUMMARY_TRIGGER_RATIO;
      if (stats.inputTokens < budget * targetRatio) break;
      var didFold = await foldNextHistoryChunk(conversation, endpoint, apiModel, profile, budget);
      if (!didFold) break;
      folded = true;
    }
  } finally {
    state._summarizing = false;
  }
  if (folded) {
    persistActiveConversation();
    render();
  }
  return folded;
}

function maybeSummarizeHistory(conversation) {
  if (state._summarizing) return;
  if (!conversation || conversation.isDraft || state.privateMode) return;
  var model = getActiveModel();
  var budget = getModelContextTokenBudget(model);
  if (budget == null) return;
  var profile = getApiProfileForModel(model);
  if (!profile.useProxy && !profile.endpoint.trim()) return;
  var stats = estimateConversationContextStats(conversation, { includeTools: state.settings.toolboxEnabled, model });
  if (stats.inputTokens < budget * CONTEXT_SUMMARY_TRIGGER_RATIO) return;
  var endpoint = profile.endpoint.trim();
  var apiModel = model.apiName.trim() || model.label;
  state._summarizing = true;
  state._summaryPromise = foldNextHistoryChunk(conversation, endpoint, apiModel, profile, budget).then(function (folded) {
    state._summarizing = false;
    state._summaryPromise = null;
    if (!folded) return;
    persistActiveConversation();
    render();
  }).catch(function () {
    state._summarizing = false;
    state._summaryPromise = null;
  });
}

async function fetchSummary(prompt, endpoint, apiModel, profile) {
  var url = profile.useProxy
    ? "/api/chat"
    : endpoint.endsWith("/chat/completions")
      ? endpoint
      : endpoint.replace(/\/+$/, "") + "/chat/completions";
  var payload = { model: apiModel, messages: [{ role: "user", content: prompt }], temperature: 0.3 };
  if (isOfficialOpenAIEndpoint(profile)) {
    payload.max_completion_tokens = SUMMARY_MAX_TOKENS;
  } else {
    payload.max_tokens = SUMMARY_MAX_TOKENS;
  }
  var headers = { "Content-Type": "application/json" };
  var customHeaders = parseCustomHeaders(profile.customHeaders);
  if (!profile.useProxy) {
    if (profile.apiKey.trim()) headers.Authorization = "Bearer " + profile.apiKey.trim();
    Object.assign(headers, customHeaders);
  }
  var body = profile.useProxy
    ? { endpoint: endpoint, apiKey: profile.apiKey.trim(), customHeaders: customHeaders, payload: payload }
    : payload;
  var response = await fetch(url, { method: "POST", headers: headers, body: JSON.stringify(body) });
  if (!response.ok) return "";
  var json = await response.json();
  var summary = (json.choices?.[0]?.message?.content || "").trim();
  return summary || "";
}

function persistActiveConversation() {
  if (state.privateMode) return;
  saveConversations();
}

async function sendMessage() {
  if (state.sending) return;
  const content = state.composer.trim();
  if (!content && !state.attachments.length) return;

  const conversation = getActiveConversation();
  const imageAttachments = state.attachments.filter((item) => item.type === "image");
  const fileAttachments = state.attachments.filter((item) => item.type !== "image");
  const attachmentText = fileAttachments
    .map((item) => `\n\n[文件: ${item.name}]\n${item.content}`)
    .join("");
  const messageText = `${content}${attachmentText}`.trim();

  if (state.editingMessage) {
    const targetIndex = conversation.messages.findIndex((item) => item.id === state.editingMessage.messageId);
    const target = conversation.messages[targetIndex];
    if (!target || target.role !== "user") {
      state.editingMessage = null;
      showToast("原消息不存在");
      return;
    }

    target.content = messageText;
    target.editedAt = new Date().toISOString();
    const shouldResend = state.editingMessage.mode === "resend";
    state.editingMessage = null;
    state.userActionMessageId = "";
    state.composer = "";
    state.attachments = [];

    if (!shouldResend) {
      touchConversation(conversation);
      persistActiveConversation();
      render();
      showToast("已重编，不会重新发送给 AI");
      return;
    }

    conversation.messages = conversation.messages.slice(0, targetIndex + 1);
    const assistantMessage = {
      id: makeId(),
      role: "assistant",
      content: "",
      thoughts: [],
      _statusCapsules: [{ type: "sent", id: makeId() }],
      _draft: true,
      createdAt: new Date().toISOString()
    };
    conversation.messages.push(assistantMessage);
    touchConversation(conversation);
    persistActiveConversation();
    await runAssistantGeneration(conversation, assistantMessage);
    return;
  }

  const userMessage = {
    id: makeId(),
    role: "user",
    content: messageText,
    images: imageAttachments.map((item) => ({ name: item.name, src: item.content })),
    _images: imageAttachments.map((item) => ({ name: item.name, content: item.content })),
    createdAt: new Date().toISOString()
  };
  const assistantMessage = {
    id: makeId(),
    role: "assistant",
    content: "",
    thoughts: [],
    _statusCapsules: [],
    _startTime: Date.now(),
    _draft: true,
    createdAt: new Date().toISOString()
  };

  assistantMessage._statusCapsules = [{ type: "sent", id: makeId() }];

  conversation.messages.push(userMessage, assistantMessage);
  conversation.modelId = state.settings.activeModelId;
  if (!state.privateMode && conversation.title === "新的对话") {
    conversation.title = makeTitle(content || state.attachments[0]?.name || "文件对话");
  }
  if (conversation.isDraft) promoteDraftConversation(conversation);
  touchConversation(conversation);
  persistActiveConversation();

  state.composer = "";
  state.attachments = [];
  state.userActionMessageId = "";
  await runAssistantGeneration(conversation, assistantMessage);
}

async function runAssistantGeneration(conversation, assistantMessage) {
  state.sending = true;
  state.stopReason = "";
  state.abortController = new AbortController();
  state._streamIdleTimeout = null;
  function resetIdleTimeout() {
    if (state._streamIdleTimeout) window.clearTimeout(state._streamIdleTimeout);
    state._streamIdleTimeout = window.setTimeout(() => {
      state.stopReason = "timeout";
      state.abortController?.abort();
    }, API_TIMEOUT_MS);
  }
  state._resetStreamIdle = resetIdleTimeout;
  resetIdleTimeout();
  render();

  try {
    const profile = getApiProfileForModel(getActiveModel());
    if (!profile.endpoint.trim() && !profile.useProxy) {
      await demoReply(conversation, assistantMessage);
    } else {
      await apiReply(conversation, assistantMessage, state.abortController.signal);
    }
  } catch (error) {
    if (error.name === "AbortError") {
      const hasOutput = countAssistantOutput(assistantMessage) > 0;
      assistantMessage.error =
        state.stopReason === "timeout"
          ? hasOutput
            ? "请求超时，已保留已返回内容"
            : "请求超时"
          : "已停止";
      const detailMsg = state.stopReason === "timeout"
        ? "请求超时：API 在等待时间内没有返回完整消息。可能原因：模型服务繁忙、网络延迟高、请求体过大，或模型正在生成较长的文件内容。"
        : "用户手动停止了消息生成。";
      addStatusCapsule(assistantMessage, "return_failed", detailMsg);
      if (!hasOutput) {
        appendAssistantContent(
          assistantMessage,
          state.stopReason === "timeout"
            ? "请求超时了。可能是接口没有响应、网络被拦截、模型服务没有正常返回，或正在生成的文件内容太长。"
            : "已停止生成。"
        );
      }
    } else {
      assistantMessage.error = error.message || "连接失败";
      addStatusCapsule(assistantMessage, "receive_failed", error.message || "API 请求被拒绝");
      appendAssistantContent(
        assistantMessage,
        error.message || "API 请求失败"
      );
    }
  } finally {
    if (state._streamIdleTimeout) {
      window.clearTimeout(state._streamIdleTimeout);
      state._streamIdleTimeout = null;
    }
    state._resetStreamIdle = null;
    if (_rmoRaf) {
      cancelAnimationFrame(_rmoRaf);
      _rmoRaf = null;
    }
    if (!assistantMessage.content && !assistantMessage.error) {
      assistantMessage.error = "空回复";
      assistantMessage.content = "接口请求结束了，但没有返回可显示的内容。请检查模型 ID、API 地址或代理设置。";
      addStatusCapsule(assistantMessage, "return_failed", "接口虽然连接成功，但没有返回可显示的内容。可能原因：模型 ID 不正确、该模型不支持聊天接口、或 API 地址配置错误。");
    }
    if (!assistantMessage.error && assistantMessage.content) {
      var usage = assistantMessage._usage;
      updateTokenEstimateCalibration(assistantMessage);
      var elapsed = assistantMessage._startTime ? ((Date.now() - assistantMessage._startTime) / 1000).toFixed(1) : "?";
      addStatusCapsule(assistantMessage, "success", buildUsageSuccessDetail(usage, elapsed, assistantMessage));
    }
    state.sending = false;
    state.stopReason = "";
    state.abortController = null;
    delete assistantMessage._lastStreamPart;
    delete assistantMessage._draft;
    touchConversation(conversation);
    persistActiveConversation();
    render();
    maybeSummarizeHistory(conversation);
  }
}

function makeTitle(text) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (!compact) return "新的对话";
  return compact.length > 18 ? `${compact.slice(0, 18)}...` : compact;
}

async function demoReply(conversation, assistantMessage) {
  const lastUser = [...conversation.messages].reverse().find((item) => item.role === "user");
  assistantMessage.thoughts = [
    {
      id: makeId(),
      title: "思维链",
      content: "整理用户刚刚说的重点，确认要回复的方向。"
    },
    {
      id: makeId(),
      title: "思维链",
      content: "把回复拆成更容易阅读的几段，再开始输出。"
    }
  ];
  assistantMessage.parts = assistantMessage.thoughts.map((item) => ({ ...item, type: "thought" }));
  renderMessagesOnly(conversation);
  const sample =
    `我现在跑在你的本地网页里。你刚刚说的是：“${(lastUser?.content || "").slice(0, 80)}”。\n\n` +
    "等你在设置里填好 OpenAI-compatible endpoint、API Key 和模型名后，我就会把这个界面切到真实流式回复。私密对话不会写进历史，普通对话会保存在这个浏览器本机。";
  const chunks = sample.match(/.{1,8}/gs) || [sample];
  for (const chunk of chunks) {
    if (!state.sending) break;
    appendAssistantContent(assistantMessage, chunk);
    renderMessagesOnly(conversation);
    await sleep(28);
  }
}

async function apiReply(conversation, assistantMessage, signal) {
  const model = getActiveModel();
  const profile = getApiProfileForModel(model);
  const endpoint = profile.endpoint.trim();
  const url = profile.useProxy
    ? "/api/chat"
    : endpoint.endsWith("/chat/completions")
      ? endpoint
      : `${endpoint.replace(/\/+$/, "")}/chat/completions`;
  const apiModel = model.apiName.trim() || model.label;
  await prepareConversationContextBudget(conversation, model, profile, endpoint, apiModel, shouldUseToolbox());
  const messages = await buildApiMessages(conversation.messages, { model });
  let payload = { model: apiModel, messages };
  if (model.temperature != null) payload.temperature = model.temperature;
  if (model.topP != null) payload.top_p = model.topP;
  if (model.frequencyPenalty != null) payload.frequency_penalty = model.frequencyPenalty;
  if (model.presencePenalty != null) payload.presence_penalty = model.presencePenalty;
  applyModelOutputTokenLimit(payload, model, profile);
  const headers = {
    "Content-Type": "application/json"
  };
  const customHeaders = parseCustomHeaders(profile.customHeaders);

  if (!profile.useProxy) {
    if (profile.apiKey.trim()) {
      headers.Authorization = `Bearer ${profile.apiKey.trim()}`;
    }
    Object.assign(headers, customHeaders);
  }

  if (shouldUseToolbox()) {
    try {
      await apiReplyWithToolbox({
        url,
        headers,
        profile,
        endpoint,
        customHeaders,
        payload,
        assistantMessage,
        conversation,
        signal
      });
      return;
    } catch (error) {
      if (isToolCompatibilityError(error)) {
        resetAssistantDraft(assistantMessage);
        state._systemPromptDirty = true;
        payload = {
          ...payload,
          messages: await buildApiMessages(conversation.messages, { includeTools: false, model })
        };
        showToast("当前接口不支持工具箱，已降级普通回复");
      } else {
        throw error;
      }
    }
  }

  await apiReplyPlain({
    url,
    headers,
    profile,
    endpoint,
    customHeaders,
    payload,
    assistantMessage,
    conversation,
    signal
  });
}

const API_COMPAT_CACHE = new Map();

function getApiCompatState(profile, endpoint) {
  const key = [
    profile?.id || "",
    profile?.useProxy ? "proxy" : "direct",
    endpoint || profile?.endpoint || ""
  ].join("|");
  if (!API_COMPAT_CACHE.has(key)) API_COMPAT_CACHE.set(key, {});
  return API_COMPAT_CACHE.get(key);
}

function makeApiResponseError(response, message) {
  const error = new Error(message || response.statusText || "API 请求失败");
  error.status = response.status;
  return error;
}

function isStreamUsageCompatibilityError(error) {
  const text = String(error?.message || error || "");
  const status = Number(error?.status || 0);
  if (status && ![400, 404, 422].includes(status)) return false;
  return /stream_options|include_usage|unknown parameter|unknown field|unrecognized|unsupported|extra inputs|extra_forbidden|invalid.*stream/i.test(text);
}

function isToolChoiceCompatibilityError(error) {
  const text = String(error?.message || error || "");
  const status = Number(error?.status || 0);
  if (status && ![400, 404, 422].includes(status)) return false;
  return /tool_choice|tool choice|unknown.*choice|unsupported.*choice|extra.*choice/i.test(text);
}

function markToolboxRequestError(error) {
  error.toolboxRequest = true;
  return error;
}

async function requestStreamCompletionWithCompat(args) {
  const compat = getApiCompatState(args.profile, args.endpoint);
  const attempts = compat.disableStreamUsage ? [false] : [true, false];
  let lastError = null;
  for (const includeStreamUsage of attempts) {
    const response = await requestApiCompletion({
      ...args,
      stream: true,
      includeStreamUsage
    });
    if (response.ok) return response;
    const errorText = await readApiHttpError(response);
    const error = makeApiResponseError(response, errorText);
    lastError = error;
    if (includeStreamUsage && isStreamUsageCompatibilityError(error)) {
      compat.disableStreamUsage = true;
      continue;
    }
    throw error;
  }
  throw lastError || new Error("流式请求失败");
}

async function apiReplyPlain({ url, headers, profile, endpoint, customHeaders, payload, assistantMessage, conversation, signal }) {
  let streamError = null;
  const model = getActiveModel();
  if (model.stream !== false) {
    try {
      rememberRequestEstimate(assistantMessage, payload);
      const response = await requestStreamCompletionWithCompat({
        url,
        headers,
        profile,
        endpoint,
        customHeaders,
        payload,
        signal
      });

      const hadOutput = await consumeCompletionResponse(response, assistantMessage, conversation, true);
      if (hadOutput) return;
      streamError = new Error("流式响应为空，已降级非流式");
    } catch (error) {
      if (error.name === "AbortError") throw error;
      streamError = error;
    }

    const streamHasOutput = countAssistantOutput(assistantMessage) > 0;
    if (!streamHasOutput) {
      resetAssistantDraft(assistantMessage);
    }
  }

  rememberRequestEstimate(assistantMessage, payload);
  const response = await requestApiCompletion({
    url,
    headers,
    profile,
    endpoint,
    customHeaders,
    payload,
    stream: false,
    signal
  });

  if (!response.ok) {
    const errorText = await readApiHttpError(response);
    if (streamError) throw new Error(`${errorText}；已自动尝试非流式请求`);
    throw new Error(errorText);
  }

  const hadOutput = await consumeCompletionResponse(response, assistantMessage, conversation, false);
  if (!hadOutput) {
    const suffix = streamError ? `；流式尝试：${streamError.message || "无内容"}` : "";
    throw new Error(`接口没有返回可显示内容${suffix}`);
  }
}

async function apiReplyWithToolbox({ url, headers, profile, endpoint, customHeaders, payload, assistantMessage, conversation, signal }) {
  const tools = getAvailableToolSpecs();
  if (!tools.length) {
    await apiReplyPlain({ url, headers, profile, endpoint, customHeaders, payload, assistantMessage, conversation, signal });
    return;
  }

  const apiMessages = payload.messages.map((message) => ({ ...message }));
  const toolResults = [];
  let consecutiveFailedToolRounds = 0;
  let lastToolAttemptSignature = "";
  let consecutiveRepeatedToolRounds = 0;
  if (!assistantMessage._replyingAdded) {
    assistantMessage._replyingAdded = true;
    addStatusCapsule(assistantMessage, "replying");
  }
  for (let round = 0; state.sending; round += 1) {
    if (!state.sending) throw new DOMException("Generation stopped", "AbortError");
    var roundContentLengthBefore = (assistantMessage.content || "").length;

    var roundResult = await requestToolboxRound({
      url,
      headers,
      profile,
      endpoint,
      customHeaders,
      payload,
      apiMessages,
      tools,
      assistantMessage,
      conversation,
      signal
    });
    var toolCalls = roundResult.toolCalls;

    if (!toolCalls.length) {
      if (!assistantMessage.content && !toolResults.length) {
        throw markToolboxRequestError(new Error("工具循环结束了，但模型没有返回可显示内容"));
      }
      if (toolResults.length) {
        assistantMessage.toolCallsResults = toolResults;
      }
      renderMessagesOnly(conversation);
      return;
    }

    var toolAttemptSignature = makeToolAttemptSignature(toolCalls);
    if (toolAttemptSignature && toolAttemptSignature === lastToolAttemptSignature) {
      consecutiveRepeatedToolRounds += 1;
    } else {
      lastToolAttemptSignature = toolAttemptSignature;
      consecutiveRepeatedToolRounds = 1;
    }
    if (consecutiveRepeatedToolRounds >= TOOLBOX_MAX_ROUNDS) {
      assistantMessage.toolCallsResults = [...toolResults];
      if (!hasSuccessfulToolResult(toolResults)) {
        throw new Error("工具连续重复调用同一参数，已停止以避免循环");
      }
      appendAssistantContent(assistantMessage, makeToolboxStopText(toolResults, "检测到模型连续重复同一组工具调用，我先停在这里。"));
      touchConversation(conversation);
      persistActiveConversation();
      renderMessagesOnly(conversation);
      return;
    }

    var roundContent = (assistantMessage.content || "").slice(roundContentLengthBefore);
    apiMessages.push({
      role: "assistant",
      content: roundContent || null,
      tool_calls: toolCalls,
      ...(roundResult.reasoningContent ? { reasoning_content: roundResult.reasoningContent } : {})
    });

    var terminalFileWriteSucceeded = toolCalls.length > 0 && toolCalls.every(function (call) {
      return isTerminalFileWriteTool(call.function?.name || "");
    });
    var completedFileWrites = [];
    var roundHadSuccessfulTool = false;
    for (const call of toolCalls) {
      const result = await executeToolCall(call, conversation, assistantMessage);
      if (state._resetStreamIdle) state._resetStreamIdle();
      const name = call.function?.name || "";
      const label = TOOL_REGISTRY[name]?.label || name;
      const isTerminalFileWrite = isTerminalFileWriteTool(name);
      if (isTerminalFileWrite && result.ok && !result.denied && !result.pendingApproval) {
        completedFileWrites.push({
          name,
          result: result.result || {}
        });
      }
      if (result.ok && !result.denied && !result.pendingApproval) {
        roundHadSuccessfulTool = true;
      }
      if (!isTerminalFileWrite || !result.ok || result.denied || result.pendingApproval) {
        terminalFileWriteSucceeded = false;
      }
      const arg = call.function?.arguments ? parseMaybeJson(call.function.arguments) : null;
      let toolEntry;
      if (result.pendingApproval) {
        toolEntry = { name, label, status: "pending_approval", arg, approvalId: result.pendingApproval };
        toolResults.push(toolEntry);
      } else if (result.ok && !result.denied) {
        const resData = result.result || {};
        const entryId = resData.id || "";
        const entryName = resData.name || resData.title || resData.content || "";
        const shortName = String(entryName).slice(0, 30);
        toolEntry = { name, label, status: "done", arg, result: result.result };
        toolResults.push(toolEntry);
        if (name === "create_memory") pushNotification("info", "小机子创建了 \u201C" + shortName + "\u201D", { type: "go", view: "memory", id: entryId });
        else if (name === "update_memory") pushNotification("info", "小机子编辑了 \u201C" + shortName + "\u201D", { type: "go", view: "memory", id: entryId });
        else if (name === "create_diary_entry") pushNotification("notice", "小机子写了一篇日记\u201C" + shortName + "\u201D", { type: "go", view: "diary", id: entryId });
        else if (name === "revise_diary_entry") pushNotification("notice", "小机子修订了日记\u201C" + shortName + "\u201D", { type: "go", view: "diary", id: entryId });
        else if (name === "request_delete_diary_entry") pushNotification("notice", "小机子删除了日记\u201C" + shortName + "\u201D", { type: "go", view: "diary", id: entryId });
        else if (name === "create_file") pushNotification("info", "小机子创建了文件\u201C" + shortName + "\u201D", { type: "go", view: "files", id: entryId });
        else if (name === "read_file") pushNotification("info", "小机子读取了文件\u201C" + shortName + "\u201D", { type: "go", view: "files", id: entryId });
        else if (name === "edit_file") pushNotification("info", "小机子编辑了文件\u201C" + shortName + "\u201D", { type: "go", view: "files", id: entryId });
        else if (name === "delete_file") pushNotification("info", "小机子删除了文件\u201C" + shortName + "\u201D", { type: "go", view: "files", id: entryId });
      } else {
        toolEntry = { name, label, status: result.denied ? "denied" : "error", arg, error: result.error || "" };
        toolResults.push(toolEntry);
      }
      if (toolEntry) appendToolResultPart(assistantMessage, toolEntry);
      apiMessages.push({
        role: "tool",
        tool_call_id: call.id,
        name: call.function?.name || call.name || "",
        content: JSON.stringify(result)
      });
    }
    assistantMessage.toolCallsResults = [...toolResults];
    if (roundHadSuccessfulTool) {
      consecutiveFailedToolRounds = 0;
    } else {
      consecutiveFailedToolRounds += 1;
      if (consecutiveFailedToolRounds >= TOOLBOX_MAX_ROUNDS) {
        throw new Error("工具连续调用失败，已停止以避免循环");
      }
    }
    if (terminalFileWriteSucceeded && completedFileWrites.length) {
      appendAssistantContent(assistantMessage, makeFileWriteCompletionText(completedFileWrites));
      touchConversation(conversation);
      persistActiveConversation();
      renderMessagesOnly(conversation);
      return;
    }
    renderMessagesOnly(conversation);
  }
  throw new DOMException("Generation stopped", "AbortError");
}

function snapshotAssistantForRetry(message) {
  return {
    content: message.content || "",
    thoughts: Array.isArray(message.thoughts) ? message.thoughts.map((item) => ({ ...item })) : [],
    parts: Array.isArray(message.parts) ? message.parts.map((item) => ({ ...item })) : [],
    lastStreamPart: message._lastStreamPart,
    tokens: message._tokens,
    usage: message._usage,
    usageRaw: message._usageRaw,
    requestInputEstimate: message._requestInputEstimate
  };
}

function restoreAssistantFromRetry(message, snapshot) {
  message.content = snapshot.content;
  message.thoughts = snapshot.thoughts.map((item) => ({ ...item }));
  message.parts = snapshot.parts.map((item) => ({ ...item }));
  if (snapshot.lastStreamPart == null) delete message._lastStreamPart;
  else message._lastStreamPart = snapshot.lastStreamPart;
  if (snapshot.tokens == null) delete message._tokens;
  else message._tokens = snapshot.tokens;
  if (snapshot.usage == null) delete message._usage;
  else message._usage = snapshot.usage;
  if (snapshot.usageRaw == null) delete message._usageRaw;
  else message._usageRaw = snapshot.usageRaw;
  if (snapshot.requestInputEstimate == null) delete message._requestInputEstimate;
  else message._requestInputEstimate = snapshot.requestInputEstimate;
}

async function requestToolboxRound({ url, headers, profile, endpoint, customHeaders, payload, apiMessages, tools, assistantMessage, conversation, signal }) {
  const model = getActiveModel();
  const roundPayload = { ...payload, messages: apiMessages, tools, tool_choice: "auto" };
  const roundPayloadWithoutToolChoice = { ...payload, messages: apiMessages, tools };
  let streamError = null;

  if (model.stream !== false) {
    const streamPayloads = [roundPayload, roundPayloadWithoutToolChoice];
    for (var sp = 0; sp < streamPayloads.length; sp++) {
      const snapshot = snapshotAssistantForRetry(assistantMessage);
      try {
        rememberRequestEstimate(assistantMessage, streamPayloads[sp]);
        const response = await requestStreamCompletionWithCompat({
          url,
          headers,
          profile,
          endpoint,
          customHeaders,
          payload: streamPayloads[sp],
          signal
        });
        const result = await readToolboxStream(response, assistantMessage, conversation);
        if (result.toolCalls.length || result.content) return result;
        restoreAssistantFromRetry(assistantMessage, snapshot);
        streamError = new Error("流式工具响应为空，已尝试非流式工具请求");
        break;
      } catch (error) {
        if (error.name === "AbortError") throw error;
        restoreAssistantFromRetry(assistantMessage, snapshot);
        streamError = error;
        if (!(sp === 0 && isToolChoiceCompatibilityError(error))) break;
      }
    }
  }

  const nonStreamPayloads = [roundPayload, roundPayloadWithoutToolChoice];
  for (var np = 0; np < nonStreamPayloads.length; np++) {
    const snapshot = snapshotAssistantForRetry(assistantMessage);
    rememberRequestEstimate(assistantMessage, nonStreamPayloads[np]);
    const response = await requestApiCompletion({
      url,
      headers,
      profile,
      endpoint,
      customHeaders,
      payload: nonStreamPayloads[np],
      stream: false,
      signal
    });

    if (!response.ok) {
      const errorText = await readApiHttpError(response);
      const error = makeApiResponseError(response, streamError ? `${errorText}；流式工具尝试：${streamError.message}` : errorText);
      if (np === 0 && isToolChoiceCompatibilityError(error)) continue;
      throw markToolboxRequestError(error);
    }

    const result = await readToolboxJsonResponse(response, assistantMessage, conversation);
    if (result.toolCalls.length || result.content) return result;
    restoreAssistantFromRetry(assistantMessage, snapshot);
    if (np === 0) continue;
  }

  const error = new Error(streamError ? `工具接口没有返回可显示内容；流式工具尝试：${streamError.message}` : "工具接口没有返回可显示内容");
  throw markToolboxRequestError(error);
}

function mergeToolCallDeltas(accumulated, deltas) {
  var map = {};
  if (accumulated) {
    accumulated.forEach(function (tc, idx) {
      var key = tc.index != null ? tc.index : idx;
      map[key] = {
        index: key,
        id: tc.id || "",
        type: tc.type || "function",
        function: {
          name: tc.function?.name || "",
          arguments: tc.function?.arguments || ""
        }
      };
    });
  }
  deltas.forEach(function (tc, idx) {
    var key = tc.index != null ? tc.index : idx;
    var existing = map[key];
    if (existing) {
      if (tc.id) existing.id = tc.id;
      if (tc.function?.name) existing.function.name = (existing.function.name || "") + tc.function.name;
      if (tc.function?.arguments) existing.function.arguments = (existing.function.arguments || "") + tc.function.arguments;
    } else {
      map[key] = {
        index: key,
        id: tc.id || "",
        type: tc.type || "function",
        function: {
          name: tc.function?.name || "",
          arguments: tc.function?.arguments || ""
        }
      };
    }
  });
  return Object.values(map).sort(function (a, b) { return (a.index || 0) - (b.index || 0); });
}

async function readToolboxStream(response, assistantMessage, conversation) {
  var rawText = "";
  var accumulatedToolCalls = null;
  var reasoningContent = "";
  var content = "";
  var reader = response.body.getReader();
  var decoder = new TextDecoder();
  var buffer = "";

  var onEvent = function (event) {
    if (event.type === "thought") {
      reasoningContent += event.value || "";
      appendThought(assistantMessage, event.value);
    } else if (event.type === "content") {
      content += event.value || "";
      appendAssistantContent(assistantMessage, event.value);
    } else if (event.type === "tool_calls") {
      accumulatedToolCalls = mergeToolCallDeltas(accumulatedToolCalls, event.value);
    }
    renderMessagesOnly(conversation);
  };

  while (true) {
    var read = await reader.read();
    if (read.done) break;
    if (state._resetStreamIdle) state._resetStreamIdle();
    var chunk = decoder.decode(read.value, { stream: true });
    rawText += chunk;
    buffer += chunk;
    var lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (var i = 0; i < lines.length; i++) {
      var result = consumeStreamLine(lines[i], onEvent);
      if (result === "done") break;
    }
  }
  if (buffer) consumeStreamLine(buffer, onEvent);

  var usage = extractStreamUsage(rawText);
  if (usage) setAssistantUsage(assistantMessage, usage);

  var toolCalls = (accumulatedToolCalls || []).filter(function (tc) { return tc.function?.name; }).map(function (tc) {
    return {
      id: tc.id || makeId(),
      type: "function",
      function: {
        name: tc.function.name,
        arguments: tc.function.arguments || "{}"
      }
    };
  });

  return { toolCalls: toolCalls, reasoningContent, content };
}

async function readToolboxJsonResponse(response, assistantMessage, conversation) {
  var rawText = await response.text();
  var accumulatedToolCalls = null;
  var reasoningContent = "";
  var content = "";
  var onEvent = function (event) {
    if (event.type === "thought") {
      reasoningContent += event.value || "";
      appendThought(assistantMessage, event.value);
    } else if (event.type === "content") {
      content += event.value || "";
      appendAssistantContent(assistantMessage, event.value);
    } else if (event.type === "tool_calls") {
      accumulatedToolCalls = mergeToolCallDeltas(accumulatedToolCalls, event.value);
    }
  };

  var json = parseMaybeJson(rawText);
  if (json) {
    var usage = extractApiUsage(json);
    if (usage) setAssistantUsage(assistantMessage, usage);
    var thoughtText = extractJsonThoughtText(json);
    if (thoughtText) onEvent({ type: "thought", value: thoughtText });
    var replyText = extractJsonReplyText(json);
    if (replyText) onEvent({ type: "content", value: replyText });
    var calls = extractJsonToolCalls(json).map(function (call, index) {
      return normalizeToolCallDelta(call, index);
    });
    if (calls.length) accumulatedToolCalls = mergeToolCallDeltas(accumulatedToolCalls, calls);
  } else {
    consumeStreamText(rawText, onEvent);
    var streamUsage = extractStreamUsage(rawText);
    if (streamUsage) setAssistantUsage(assistantMessage, streamUsage);
    if (!content && !accumulatedToolCalls && extractPlainTextFallback(rawText)) {
      onEvent({ type: "content", value: extractPlainTextFallback(rawText) });
    }
  }

  renderMessagesOnly(conversation);
  var toolCalls = (accumulatedToolCalls || []).filter(function (tc) { return tc.function?.name; }).map(function (tc) {
    return {
      id: tc.id || makeId(),
      type: "function",
      function: {
        name: tc.function.name,
        arguments: tc.function.arguments || "{}"
      }
    };
  });
  return { toolCalls, reasoningContent, content };
}

function shouldUseToolbox() {
  return Boolean(state.settings.toolboxEnabled && getAvailableToolSpecs().length);
}

function isToolCompatibilityError(error) {
  if (!error?.toolboxRequest) return false;
  if (!error.status) return /工具 JSON|tool|function/i.test(error.message || "");
  if (![400, 404, 422].includes(Number(error.status))) return false;
  return /tool|function|工具|函数|tool_calls|tool_choice/i.test(error.message || "");
}

function isTerminalFileWriteTool(name) {
  return name === "create_file" || name === "edit_file";
}

function makeFileWriteCompletionText(items) {
  const lines = items.map(function (item) {
    const data = item.result || {};
    const filename = data.name || "文件";
    const action = data.action === "updated" || item.name === "edit_file" ? "已更新" : "已创建";
    return action + "文件「" + filename + "」。";
  });
  return lines.join("\n");
}

function hasSuccessfulToolResult(toolResults) {
  return (toolResults || []).some(function (item) { return item.status === "done"; });
}

function makeToolAttemptSignature(toolCalls) {
  return (toolCalls || []).map(function (call) {
    const name = call.function?.name || call.name || "";
    const args = normalizeToolArgumentsForSignature(call.function?.arguments || call.arguments || "");
    return name + ":" + args.length + ":" + hashSignatureText(args);
  }).join("|");
}

function normalizeToolArgumentsForSignature(raw) {
  const parsed = typeof raw === "string" ? parseMaybeJson(raw) : raw;
  if (parsed && typeof parsed === "object") return stableStringify(parsed);
  return String(raw || "").replace(/\s+/g, " ").trim();
}

function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(function (key) {
      return JSON.stringify(key) + ":" + stableStringify(value[key]);
    }).join(",") + "}";
  }
  return JSON.stringify(value);
}

function hashSignatureText(text) {
  var hash = 0;
  var str = String(text || "");
  for (var i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return String(hash);
}

function makeToolboxStopText(toolResults, reason) {
  const done = (toolResults || []).filter(function (item) { return item.status === "done"; });
  const failed = (toolResults || []).filter(function (item) { return item.status === "error" || item.status === "denied"; });
  const parts = [];
  if (done.length) parts.push("已完成 " + done.length + " 次工具调用");
  if (failed.length) parts.push("有 " + failed.length + " 次工具调用未成功");
  const summary = parts.length ? parts.join("，") : "工具调用已停止";
  return summary + "。" + (reason || "为避免循环，我先停在这里。");
}

function extractJsonAssistantMessage(json) {
  return json.choices?.[0]?.message || {};
}

function extractJsonToolCalls(json) {
  const choice = json.choices?.[0] || {};
  const delta = choice.delta || {};
  const message = extractJsonAssistantMessage(json);
  if (Array.isArray(delta.tool_calls) && delta.tool_calls.length) {
    return delta.tool_calls.map(normalizeToolCall).filter(Boolean);
  }
  if (delta.function_call?.name) {
    return [
      normalizeToolCall({
        id: makeId(),
        type: "function",
        function: delta.function_call
      })
    ].filter(Boolean);
  }
  if (Array.isArray(message.tool_calls) && message.tool_calls.length) {
    return message.tool_calls.map(normalizeToolCall).filter(Boolean);
  }
  if (message.function_call?.name) {
    return [
      normalizeToolCall({
        id: makeId(),
        type: "function",
        function: message.function_call
      })
    ];
  }
  if (Array.isArray(message.content)) {
    return message.content
      .filter((block) => block?.type === "tool_use" && block.name)
      .map((block) =>
        normalizeToolCall({
          id: block.id || makeId(),
          type: "function",
          function: {
            name: block.name,
            arguments: JSON.stringify(block.input || {})
          }
        })
      )
      .filter(Boolean);
  }
  if (Array.isArray(json.output)) {
    return json.output
      .filter((item) => item?.type === "function_call" && item.name)
      .map((item) =>
        normalizeToolCall({
          id: item.call_id || item.id || makeId(),
          type: "function",
          function: {
            name: item.name,
            arguments: item.arguments || "{}"
          }
        })
      )
      .filter(Boolean);
  }
  if (Array.isArray(json.tool_calls) && json.tool_calls.length) {
    return json.tool_calls.map(normalizeToolCall).filter(Boolean);
  }
  if (json.function_call?.name) {
    return [
      normalizeToolCall({
        id: makeId(),
        type: "function",
        function: json.function_call
      })
    ].filter(Boolean);
  }
  return [];
}

function normalizeToolCallDelta(call, index = 0) {
  const fn = call.function || call;
  let args = fn.arguments ?? call.arguments ?? "";
  if (args && typeof args !== "string") args = JSON.stringify(args);
  return {
    index: call.index != null ? call.index : index,
    id: call.id || call.call_id || "",
    type: call.type || "function",
    function: {
      name: fn.name || call.name || "",
      arguments: args || ""
    }
  };
}

function normalizeToolCall(call) {
  const name = call.function?.name || call.name || "";
  if (!name) return null;
  return {
    id: call.id || call.call_id || makeId(),
    type: "function",
    function: {
      name,
      arguments: typeof call.function?.arguments === "string"
        ? call.function.arguments
        : JSON.stringify(call.function?.arguments || call.arguments || {})
    }
  };
}

function getToolDefinitions({ includeDisabled = false } = {}) {
  return Object.values(TOOL_REGISTRY).filter((tool) => includeDisabled || isToolAllowedInCurrentMode(tool));
}

function getAvailableToolSpecs() {
  if (!state.settings.toolboxEnabled) return [];
  return getToolDefinitions()
    .filter((tool) => tool.enabled !== false)
    .map((tool) => ({
      type: "function",
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.parameters
      }
    }));
}

function isToolAllowedInCurrentMode(tool) {
  if (tool.enabled === false) return false;
  if (!isToolEnabledBySettings(tool.name)) return false;
  if (tool.name === "web_search" && !state.settings.webSearchEnabled) return false;
  if (tool.name === "fetch_url" && !state.settings.fetchUrlEnabled) return false;
  if (!state.privateMode) return true;
  return tool.name === "get_time";
}

function isToolEnabledBySettings(name) {
  return state.settings.toolOverrides?.[name]?.enabled !== false;
}

function toggleToolEnabled(name) {
  if (!name || !TOOL_REGISTRY[name]) return;
  if (!state.settings.toolOverrides || typeof state.settings.toolOverrides !== "object") {
    state.settings.toolOverrides = {};
  }
  const current = isToolEnabledBySettings(name);
  state.settings.toolOverrides[name] = {
    ...(state.settings.toolOverrides[name] || {}),
    enabled: !current
  };
  saveSettings();
  rerenderKeepingSettingsScroll();
}

async function executeToolCall(call, conversation, assistantMessage) {
  const name = call.function?.name || "";
  const tool = TOOL_REGISTRY[name];
  if (!tool || !isToolAllowedInCurrentMode(tool)) {
    return {
      ok: false,
      error: `工具 ${name || "unknown"} 不可用`
    };
  }
  let args;
  try {
    args = parseToolArguments(call);
  } catch (error) {
    return {
      ok: false,
      error: `参数解析失败：${error.message || "invalid JSON"}`
    };
  }

  if (tool.requiresApproval) {
    const approvalId = makeId();
    const reason = tool.approvalText || `${tool.label || tool.name} 需要用户审批`;
    requestToolApproval(tool, args, approvalId);
    state.pendingApprovalMap[approvalId] = {
      id: approvalId,
      toolName: name,
      label: tool.label || name,
      args,
      reason
    };
    return {
      ok: true,
      pendingApproval: approvalId,
      label: tool.label || name
    };
  }

  try {
    const result = await tool.executor(args, {
      conversation,
      assistantMessage
    });
    return {
      ok: true,
      tool: name,
      result
    };
  } catch (error) {
    return {
      ok: false,
      tool: name,
      error: error.message || "工具执行失败"
    };
  }
}

function parseToolArguments(call) {
  const raw = call.function?.arguments || "{}";
  if (typeof raw === "object") return raw || {};
  const text = String(raw || "{}").trim();
  return text ? JSON.parse(text) : {};
}

function pushNotification(type, text, action, data) {
  state.notifications = [{ id: makeId(), type, text, action, data, time: Date.now() }, ...state.notifications].slice(0, 20);
  state.notifications.sort((a, b) => {
    const aHasAction = a.action ? 0 : 1;
    const bHasAction = b.action ? 0 : 1;
    if (aHasAction !== bHasAction) return aHasAction - bHasAction;
    return a.time - b.time;
  });
}

function requestToolApproval(tool, args, approvalId) {
  const notif = {
    id: approvalId,
    toolName: tool.name,
    label: tool.label || tool.name,
    reason: tool.approvalText || "这个工具会修改本地数据，需要你确认。",
    arguments: args
  };
  const entryName = args.name || args.title || "";
  const shortName = entryName ? "\u201C" + String(entryName).slice(0, 30) + "\u201D" : "";
  if (tool.name === "delete_memory") {
    const memory = state.memories.find((item) => item.id === args.id);
    const memoryContent = String(args.content || memory?.content || "").slice(0, 30);
    pushNotification("danger", "小机子请求删除记忆" + (shortName || "\u201C" + memoryContent + "\u201D" || ""), { type: "approve" }, notif.id);
  } else if (tool.name === "delete_file") {
    pushNotification("danger", "小机子请求删除文件" + (shortName || ""), { type: "approve" }, notif.id);
  } else {
    pushNotification("danger", "小机子请求删除" + (shortName || "一条内容"), { type: "approve" }, notif.id);
  }
  if (state.activeView === "chat") {
    updateNoticeBarDom();
  }
}

async function toolGetTime() {
  const now = new Date();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  const hour = now.getHours();
  const period = hour < 6 ? "凌晨" : hour < 11 ? "早上" : hour < 14 ? "中午" : hour < 18 ? "下午" : "晚上";
  return {
    iso: now.toISOString(),
    local: new Intl.DateTimeFormat("zh-CN", {
      dateStyle: "full",
      timeStyle: "medium"
    }).format(now),
    timeZone,
    period
  };
}

async function toolSearchMemory(args) {
  await ensureLocalBrainReady();
  const query = String(args.query || "").trim().toLowerCase();
  const levels = normalizeToolStringList(args.levels).filter((level) => MEMORY_LEVELS.includes(level));
  const tags = normalizeToolStringList(args.tags).map((tag) => tag.toLowerCase());
  const limit = Math.max(1, Math.min(20, Number(args.limit) || 8));
  const scored = state.memories
    .filter((item) => !item.deletedAt)
    .filter((item) => !levels.length || levels.includes(item.level))
    .filter((item) => !tags.length || tags.every((tag) => item.tags.map((value) => value.toLowerCase()).includes(tag)))
    .map((item) => ({
      item,
      score: scoreMemoryMatch(item, query, tags)
    }))
    .filter((entry) => !query || entry.score > 0)
    .sort((a, b) => b.score - a.score || String(b.item.last_accessed || "").localeCompare(String(a.item.last_accessed || "")))
    .slice(0, limit);

  const now = new Date().toISOString();
  await Promise.all(
    scored.map(({ item }) =>
      saveMemoryRecord({
        ...item,
        last_accessed: now,
        use_frequency: (Number(item.use_frequency) || 0) + 1
      })
    )
  );

  return {
    matches: scored.map(({ item }) => publicMemory(item)),
    total: scored.length
  };
}

async function toolCreateMemory(args) {
  await ensureLocalBrainReady();
  const content = String(args.content || "").trim();
  if (!content) throw new Error("content 不能为空");
  const now = new Date().toISOString();
  const record = await saveMemoryRecord({
    id: makeId(),
    content,
    level: MEMORY_LEVELS.includes(args.level) ? args.level : "daily",
    tags: normalizeTags(args.tags),
    sourceConversationId: state.activeId || "",
    createdAt: now,
    updatedAt: now,
    source: "ai"
  });
  if (record.level === "critical") state._systemPromptDirty = true;
  return publicMemory(record);
}

async function toolUpdateMemory(args) {
  await ensureLocalBrainReady();
  const item = state.memories.find((memory) => memory.id === args.id && !memory.deletedAt);
  if (!item) throw new Error("没有找到这条可用记忆");
  const updated = await saveMemoryRecord({
    ...item,
    content: typeof args.content === "string" && args.content.trim() ? args.content.trim() : item.content,
    level: MEMORY_LEVELS.includes(args.level) ? args.level : item.level,
    tags: Array.isArray(args.tags) || typeof args.tags === "string" ? normalizeTags(args.tags) : item.tags,
    updatedAt: new Date().toISOString(),
    source: item.source || "ai"
  });
  if (item.level === "critical" || updated.level === "critical") state._systemPromptDirty = true;
  return publicMemory(updated);
}

async function toolDeleteMemory(args) {
  await ensureLocalBrainReady();
  const id = String(args.id || "").trim();
  if (!id) throw new Error("请提供记忆UUID");
  const reason = String(args.reason || "").trim();
  if (!reason) throw new Error("删除记忆必须提供删除原因");
  const item = state.memories.find((memory) => memory.id === id && !memory.deletedAt);
  if (!item) throw new Error("没有找到这条可用记忆");
  const updated = await saveMemoryRecord({
    ...item,
    deletedAt: new Date().toISOString(),
    deleteReason: reason,
    updatedAt: new Date().toISOString()
  });
  if (item.level === "critical") state._systemPromptDirty = true;
  return publicMemory(updated);
}

async function toolCreateDiaryEntry(args) {
  await ensureLocalBrainReady();
  const title = String(args.title || "").trim();
  const content = String(args.content || "").trim();
  if (!title || !content) throw new Error("title 和 content 不能为空");
  const now = new Date().toISOString();
  const diaryId = makeId();
  const version = await saveDiaryVersion({
    id: makeId(),
    diaryId,
    title,
    content,
    reason: "创建日记",
    mood: args.mood || "",
    tags: normalizeTags(args.tags),
    createdAt: now,
    operation: "create",
    sourceConversationId: state.activeId || ""
  });
  const entry = await saveDiaryEntry({
    id: diaryId,
    title,
    status: "active",
    latestVersionId: version.id,
    mood: args.mood || "",
    tags: normalizeTags(args.tags),
    createdAt: now,
    updatedAt: now,
    sourceConversationId: state.activeId || ""
  });
  return publicDiaryEntry(entry);
}

async function toolReviseDiaryEntry(args) {
  await ensureLocalBrainReady();
  const entry = state.diaryEntries.find((item) => item.id === args.id);
  if (!entry) throw new Error("没有找到这篇日记");
  if (entry.status === "deleted") throw new Error("已删除的日记不能继续修订");
  const latest = getDiaryLatestVersion(entry);
  const title = String(args.title || entry.title || "").trim() || entry.title;
  const content = typeof args.content === "string" && args.content.trim() ? args.content.trim() : latest?.content || "";
  if (!content) throw new Error("修订后的正文不能为空");
  const now = new Date().toISOString();
  const version = await saveDiaryVersion({
    id: makeId(),
    diaryId: entry.id,
    title,
    content,
    reason: String(args.reason || "AI 修订了这篇日记").trim(),
    mood: args.mood || entry.mood || "",
    tags: Array.isArray(args.tags) || typeof args.tags === "string" ? normalizeTags(args.tags) : entry.tags,
    createdAt: now,
    operation: "revise",
    sourceConversationId: state.activeId || ""
  });
  const updated = await saveDiaryEntry({
    ...entry,
    title,
    latestVersionId: version.id,
    mood: args.mood || entry.mood || "",
    tags: Array.isArray(args.tags) || typeof args.tags === "string" ? normalizeTags(args.tags) : entry.tags,
    updatedAt: now
  });
  return publicDiaryEntry(updated);
}

async function toolRequestDeleteDiaryEntry(args) {
  await ensureLocalBrainReady();
  const entry = state.diaryEntries.find((item) => item.id === args.id);
  if (!entry) throw new Error("没有找到这篇日记");
  if (entry.status === "deleted") return publicDiaryEntry(entry);
  const latest = getDiaryLatestVersion(entry);
  const reason = String(args.reason || "AI 请求删除").trim();
  const now = new Date().toISOString();
  const version = await saveDiaryVersion({
    id: makeId(),
    diaryId: entry.id,
    title: entry.title,
    content: latest?.content || "",
    reason,
    mood: entry.mood || "",
    tags: entry.tags,
    createdAt: now,
    operation: "delete",
    sourceConversationId: state.activeId || ""
  });
  const updated = await saveDiaryEntry({
    ...entry,
    status: "deleted",
    latestVersionId: version.id,
    deletedAt: now,
    deleteReason: reason,
    updatedAt: now
  });
  return publicDiaryEntry(updated);
}

async function toolSearchDiaryEntries(args) {
  await ensureLocalBrainReady();
  const query = String(args.query || "").trim().toLowerCase();
  const status = ["active", "deleted", "all"].includes(args.status) ? args.status : "all";
  const tags = normalizeToolStringList(args.tags).map((tag) => tag.toLowerCase());
  const limit = Math.max(1, Math.min(20, Number(args.limit) || 8));
  const matches = state.diaryEntries
    .filter((entry) => status === "all" || entry.status === status)
    .filter((entry) => !tags.length || tags.every((tag) => entry.tags.map((value) => value.toLowerCase()).includes(tag)))
    .map((entry) => ({
      entry,
      score: scoreDiaryMatch(entry, query, tags)
    }))
    .filter((item) => !query || item.score > 0)
    .sort((a, b) => b.score - a.score || String(b.entry.updatedAt).localeCompare(String(a.entry.updatedAt)))
    .slice(0, limit);
  return {
    matches: matches.map(({ entry }) => publicDiaryEntry(entry)),
    total: matches.length
  };
}

async function toolReadDiaryEntry(args) {
  await ensureLocalBrainReady();
  const entry = state.diaryEntries.find((item) => item.id === args.id);
  if (!entry) throw new Error("没有找到这篇日记");
  const latest = getDiaryLatestVersion(entry);
  const includeVersions = args.includeVersions !== false;
  return {
    ...publicDiaryEntry(entry),
    content: latest?.content || "",
    latestReason: latest?.reason || "",
    versions: includeVersions ? getDiaryVersions(entry.id).map(publicDiaryVersion) : []
  };
}

async function toolWebSearch(args) {
  const query = String(args.query || "").trim();
  if (!query) throw new Error("请输入搜索关键词");
  try {
    const response = await fetch("/api/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    if (!response.ok) {
      const err = await response.text();
      throw new Error(err || "搜索失败");
    }
    const data = await response.json();
    return { query, results: data.results || [] };
  } catch (error) {
    throw new Error(`网络搜索未成功：${error.message}`);
  }
}

async function toolFetchUrl(args) {
  const url = String(args.url || "").trim();
  if (!url) throw new Error("请提供要抓取的 URL");
  if (!/^https?:\/\//i.test(url)) throw new Error("仅支持 http/https 链接");
  try {
    const response = await fetch("/api/fetch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url })
    });
    if (!response.ok) {
      const err = await response.text();
      throw new Error(err || "抓取失败");
    }
    const data = await response.json();
    return { url, title: data.title || "", content: data.content || "" };
  } catch (error) {
    throw new Error(`网页抓取未成功：${error.message}`);
  }
}

async function toolCreateFile(args) {
  const name = String(args.name || "").trim();
  if (!name) throw new Error("请提供文件名");
  const content = String(args.content || "");
  const type = String(args.type || guessFileType(name)).trim() || "text";
  const now = new Date().toISOString();
  const existingIdx = state.userFiles.findIndex((f) => f.name === name && f.status === "active");
  if (existingIdx >= 0) {
    const file = state.userFiles[existingIdx];
    saveUserFileVersion(file.id, {
      id: makeId(),
      content: file.content,
      type: file.type,
      reason: "编辑前自动保存旧版本",
      createdAt: now
    });
    file.content = content;
    file.type = type;
    file.updatedAt = now;
    saveUserFiles();
    return { id: file.id, name, type, size: content.length, action: "updated" };
  }
  const id = makeId();
  state.userFiles.push({
    id,
    name,
    content,
    type,
    status: "active",
    createdAt: now,
    updatedAt: now,
    deleteReason: "",
    versions: [{
      id: makeId(),
      content,
      type,
      reason: "创建文件",
      createdAt: now
    }]
  });
  saveUserFiles();
  return { id, name, type, size: content.length, action: "created" };
}

function guessFileType(name) {
  const ext = String(name).split(".").pop().toLowerCase();
  const map = { html: "html", htm: "html", svg: "svg", js: "js", css: "css", json: "json", md: "md" };
  return map[ext] || "text";
}

async function toolSearchFiles(args) {
  const query = String(args.query || "").trim().toLowerCase();
  const limit = Math.max(1, Math.min(30, Number(args.limit) || 8));
  const matches = state.userFiles
    .filter(function (f) { return f.status !== "deleted"; })
    .filter(function (f) {
      if (!query) return true;
      return (f.name || "").toLowerCase().includes(query) ||
        (f.content || "").slice(0, 2000).toLowerCase().includes(query);
    })
    .sort(function (a, b) { return String(b.updatedAt).localeCompare(String(a.updatedAt)); })
    .slice(0, limit);
  return {
    matches: matches.map(function (f) { return publicFileEntry(f); }),
    total: matches.length
  };
}

async function toolReadFile(args) {
  const id = String(args.id || "").trim();
  if (!id) throw new Error("请提供文件UUID");
  const file = state.userFiles.find(function (f) { return f.id === id; });
  if (!file) throw new Error("没有找到该文件，请用 search_files 先获取id");
  if (file.status === "deleted") throw new Error("已删除的文件不能读取");
  return {
    id: file.id,
    name: file.name,
    type: file.type || guessFileType(file.name),
    status: file.status || "active",
    size: (file.content || "").length,
    content: file.content || "",
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
    versionCount: Array.isArray(file.versions) ? file.versions.length : 0
  };
}

async function toolSetGreeting(args) {
  const greeting = String(args.greeting || "").trim();
  if (!greeting) throw new Error("请输入欢迎语");
  state.settings.greeting = greeting;
  saveSettings();
  return { greeting };
}

async function toolSetSplashPhrases(args) {
  const phrases = String(args.phrases || "").trim();
  if (!phrases) throw new Error("请输入开屏语");
  state.settings.splashPhrases = phrases;
  state.splashPhrase = chooseSplashPhrase();
  saveSettings();
  return { phrases };
}

async function toolEditFile(args) {
  const id = String(args.id || "").trim();
  if (!id) throw new Error("请提供文件UUID");
  const file = state.userFiles.find(function (f) { return f.id === id; });
  if (!file) throw new Error("没有找到该文件，请用 search_files 先获取id");
  if (file.status === "deleted") throw new Error("已删除的文件不能编辑");
  const content = String(args.content || "");
  const type = String(args.type || guessFileType(file.name)).trim() || "text";
  const now = new Date().toISOString();
  saveUserFileVersion(file.id, {
    id: makeId(),
    content: file.content,
    type: file.type,
    reason: String(args.reason || "AI 编辑").trim(),
    createdAt: now
  });
  file.content = content;
  file.type = type;
  file.updatedAt = now;
  saveUserFiles();
  return { id, name: file.name, type, size: content.length, action: "updated" };
}

async function toolDeleteFile(args) {
  const id = String(args.id || "").trim();
  if (!id) throw new Error("请提供文件UUID");
  const file = state.userFiles.find(function (f) { return f.id === id; });
  if (!file) throw new Error("没有找到该文件，请用 search_files 先获取id");
  if (file.status === "deleted") return { id, name: file.name, action: "already_deleted" };
  const reason = String(args.reason || "AI 请求删除").trim();
  const now = new Date().toISOString();
  saveUserFileVersion(file.id, {
    id: makeId(),
    content: file.content,
    type: file.type,
    reason: "删除：" + reason,
    createdAt: now
  });
  file.status = "deleted";
  file.deleteReason = reason;
  file.updatedAt = now;
  saveUserFiles();
  return { id, name: file.name, action: "deleted", reason };
}

async function toolCreateWorkspaceFile(args) {
  const ws = state.workspaces.find((w) => w.id === state.workspaceDetailId);
  if (!ws) throw new Error("当前没有打开的工作区");
  const name = String(args.name || "").trim();
  if (!name) throw new Error("请提供文件名");
  const content = String(args.content || "");
  const type = String(args.type || guessFileType(name)).trim() || "text";
  const now = new Date().toISOString();
  if (!Array.isArray(ws.files)) ws.files = [];
  const existingIdx = ws.files.findIndex((f) => f.name === name);
  if (existingIdx >= 0) {
    ws.files[existingIdx].content = content;
    ws.files[existingIdx].type = type;
    ws.files[existingIdx].updatedAt = now;
  } else {
    ws.files.push({ id: makeId(), name, content, type, createdAt: now, updatedAt: now });
  }
  ws.updatedAt = now;
  saveWorkspaces();
  return { name, type, size: content.length, action: existingIdx >= 0 ? "updated" : "created" };
}

async function toolEditWorkspaceFile(args) {
  const ws = state.workspaces.find((w) => w.id === state.workspaceDetailId);
  if (!ws) throw new Error("当前没有打开的工作区");
  const name = String(args.name || "").trim();
  if (!name) throw new Error("请提供文件名");
  const content = String(args.content || "");
  const type = String(args.type || guessFileType(name)).trim() || "text";
  if (!Array.isArray(ws.files)) throw new Error(`没有找到"${name}"`);
  const idx = ws.files.findIndex((f) => f.name === name);
  if (idx < 0) throw new Error(`没有找到"${name}"，请用 create_workspace_file 先创建`);
  ws.files[idx].content = content;
  ws.files[idx].type = type;
  ws.files[idx].updatedAt = new Date().toISOString();
  ws.updatedAt = new Date().toISOString();
  saveWorkspaces();
  return { name, type, size: content.length, action: "updated" };
}

function normalizeToolStringList(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") return normalizeTags(value);
  return [];
}

function scoreMemoryMatch(item, query, tags) {
  if (!query && !tags.length) return Date.parse(item.updatedAt || item.createdAt || "") || 1;
  const haystack = `${item.content} ${item.tags.join(" ")}`.toLowerCase();
  let score = 0;
  if (query && haystack.includes(query)) score += 10;
  query
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word) => {
      if (haystack.includes(word)) score += 2;
    });
  tags.forEach((tag) => {
    if (item.tags.map((value) => value.toLowerCase()).includes(tag)) score += 4;
  });
  if (item.level === "critical") score += 3;
  if (item.level === "important") score += 2;
  return score;
}

function scoreDiaryMatch(entry, query, tags) {
  const versions = getDiaryVersions(entry.id);
  const haystack = [
    entry.title,
    entry.mood,
    entry.deleteReason,
    entry.tags.join(" "),
    ...versions.map((version) => `${version.title} ${version.content} ${version.reason}`)
  ].join(" ").toLowerCase();
  if (!query && !tags.length) return Date.parse(entry.updatedAt || entry.createdAt || "") || 1;
  let score = 0;
  if (query && haystack.includes(query)) score += 10;
  query
    .split(/\s+/)
    .filter(Boolean)
    .forEach((word) => {
      if (haystack.includes(word)) score += 2;
    });
  tags.forEach((tag) => {
    if (entry.tags.map((value) => value.toLowerCase()).includes(tag)) score += 4;
  });
  if (entry.status === "active") score += 1;
  return score;
}

function publicMemory(item) {
  return {
    id: item.id,
    content: item.content,
    level: item.level,
    tags: item.tags,
    source: item.source,
    sourceConversationId: item.sourceConversationId,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    last_accessed: item.last_accessed,
    use_frequency: item.use_frequency,
    deletedAt: item.deletedAt,
    deleteReason: item.deleteReason
  };
}

function publicDiaryEntry(entry) {
  const latest = getDiaryLatestVersion(entry);
  const isDeleted = entry.status === "deleted";
  return {
    id: entry.id,
    title: entry.title,
    status: entry.status,
    mood: entry.mood,
    tags: entry.tags,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
    deletedAt: entry.deletedAt,
    deleteReason: entry.deleteReason,
    sourceConversationId: entry.sourceConversationId || "",
    latestVersionId: entry.latestVersionId,
    versionCount: getDiaryVersions(entry.id).length,
    latestContentPreview: isDeleted && entry.deleteReason
      ? `已删除，原因为：${entry.deleteReason}`
      : (latest?.content?.slice(0, 240) || "")
  };
}

function publicDiaryVersion(version) {
  return {
    id: version.id,
    diaryId: version.diaryId,
    title: version.title,
    content: version.content,
    reason: version.reason,
    mood: version.mood,
    tags: version.tags,
    createdAt: version.createdAt,
    operation: version.operation,
    sourceConversationId: version.sourceConversationId || ""
  };
}

function publicFileEntry(file) {
  return {
    id: file.id,
    name: file.name,
    type: file.type,
    status: file.status || "active",
    size: (file.content || "").length,
    preview: (file.content || "").slice(0, 200),
    createdAt: file.createdAt,
    updatedAt: file.updatedAt,
    deleteReason: file.deleteReason || "",
    versionCount: Array.isArray(file.versions) ? file.versions.length : 0
  };
}

async function requestApiCompletion({ url, headers, profile, endpoint, customHeaders, payload, stream, signal, includeStreamUsage = true }) {
  if (state._resetStreamIdle) state._resetStreamIdle();
  const requestPayload = { ...payload, stream };
  if (stream && includeStreamUsage) {
    const streamOptions =
      payload.stream_options && typeof payload.stream_options === "object" && !Array.isArray(payload.stream_options)
        ? payload.stream_options
        : {};
    requestPayload.stream_options = { ...streamOptions, include_usage: true };
  }
  const body = profile.useProxy
    ? {
        endpoint,
        apiKey: profile.apiKey.trim(),
        customHeaders,
        payload: requestPayload
      }
    : requestPayload;

  let fetchSignal = signal;
  if (!stream) {
    const reqTimeout = AbortSignal.timeout ? AbortSignal.timeout(300000) : null;
    fetchSignal = reqTimeout ? AbortSignal.any([signal, reqTimeout]) : signal;
  }

  return fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: fetchSignal
  });
}

async function consumeCompletionResponse(response, assistantMessage, conversation, preferStream) {
  const contentType = response.headers.get("content-type") || "";
  const isJsonResponse = /application\/json|application\/problem\+json/i.test(contentType);
  const isHtmlResponse = /text\/html/i.test(contentType);

  if (preferStream && response.body && !isJsonResponse && !isHtmlResponse) {
    const before = countAssistantOutput(assistantMessage);
    const rawStreamText = await readOpenAIStream(response, (event) => {
      applyStreamEvent(assistantMessage, event);
      renderMessagesOnly(conversation);
    });
    if (countAssistantOutput(assistantMessage) > before) {
      var streamUsage = extractStreamUsage(rawStreamText);
      if (streamUsage) setAssistantUsage(assistantMessage, streamUsage);
      return true;
    }

    const fallbackJson = parseMaybeJson(rawStreamText);
    if (fallbackJson) return applyJsonReply(assistantMessage, fallbackJson);

    const plainText = extractPlainTextFallback(rawStreamText);
    if (plainText) {
      appendAssistantContent(assistantMessage, plainText);
      renderMessagesOnly(conversation);
      return true;
    }
    return false;
  }

  const rawText = await response.text();
  const json = parseMaybeJson(rawText);
  if (json) return applyJsonReply(assistantMessage, json);

  const before = countAssistantOutput(assistantMessage);
  consumeStreamText(rawText, (event) => applyStreamEvent(assistantMessage, event));
  if (countAssistantOutput(assistantMessage) > before) {
    var fallbackUsage = extractStreamUsage(rawText);
    if (fallbackUsage) setAssistantUsage(assistantMessage, fallbackUsage);
    return true;
  }

  const plainText = isHtmlResponse ? "" : extractPlainTextFallback(rawText);
  if (plainText) {
    appendAssistantContent(assistantMessage, plainText);
    return true;
  }

  if (rawText) {
    throw new Error(`接口返回的不是 OpenAI-compatible JSON 或 SSE 内容：${stripResponsePreview(rawText, 120)}`);
  }
  return false;
}

function applyStreamEvent(assistantMessage, event) {
  resetStreamIdleTimeout();
  if (!assistantMessage._replyingAdded) {
    assistantMessage._replyingAdded = true;
    addStatusCapsule(assistantMessage, "replying");
  }
  if (event.type === "thought") {
    appendThought(assistantMessage, event.value);
  } else {
    appendAssistantContent(assistantMessage, event.value);
  }
}

function resetStreamIdleTimeout() {
  if (state._streamIdleTimeout) {
    window.clearTimeout(state._streamIdleTimeout);
  }
  state._streamIdleTimeout = window.setTimeout(() => {
    state.stopReason = "timeout";
    state.abortController?.abort();
  }, API_TIMEOUT_MS);
}

function countAssistantOutput(message) {
  const thoughtSize = Array.isArray(message.thoughts)
    ? message.thoughts.reduce((total, item) => total + String(item.content || "").length, 0)
    : 0;
  return String(message.content || "").length + thoughtSize;
}

function resetAssistantDraft(message) {
  message.content = "";
  message.thoughts = [];
  message.parts = [];
  delete message._lastStreamPart;
}

async function readApiHttpError(response) {
  const text = await response.text().catch(() => "");
  return formatApiHttpError(response, text);
}

function applyJsonReply(assistantMessage, json) {
  resetStreamIdleTimeout();
  if (!assistantMessage._replyingAdded) {
    assistantMessage._replyingAdded = true;
    addStatusCapsule(assistantMessage, "replying");
  }
  var usage = extractApiUsage(json);
  if (usage) setAssistantUsage(assistantMessage, usage);
  const thoughtText = extractJsonThoughtText(json);
  if (thoughtText) appendThought(assistantMessage, thoughtText);
  const replyText = extractJsonReplyText(json);
  if (replyText) {
    appendAssistantContent(assistantMessage, replyText);
    return true;
  }
  const apiError = extractJsonErrorText(json);
  if (apiError) throw new Error(apiError);
  if (thoughtText) return true;
  appendAssistantContent(assistantMessage, "API 返回了空内容。");
  return true;
}

function extractJsonThoughtText(json) {
  var choice = json.choices?.[0] || {};
  var message = choice.message || {};

  var contentThought = "";
  if (Array.isArray(message.content)) {
    contentThought = message.content
      .filter(function (block) { return block && (block.type === "thinking" || block.type === "reasoning"); })
      .map(function (block) { return normalizeTextContent(block.thinking || block.reasoning || block.text); })
      .filter(Boolean)
      .join("");
  }

  var outputThought = "";
  if (Array.isArray(json.output)) {
    outputThought = json.output
      .filter(function (block) { return block && block.type === "thinking"; })
      .map(function (block) { return normalizeTextContent(block.text || block.content); })
      .filter(Boolean)
      .join("");
  }

  return firstString(
    contentThought,
    outputThought,
    normalizeTextContent(message.reasoning_content),
    normalizeTextContent(message.reasoning),
    normalizeTextContent(message.thought),
    normalizeTextContent(message.thinking),
    normalizeTextContent(choice.reasoning),
    normalizeTextContent(json.reasoning_content),
    normalizeTextContent(json.reasoning),
    normalizeTextContent(json.thinking)
  );
}

function extractJsonReplyText(json) {
  const choice = json.choices?.[0] || {};
  const message = choice.message || {};
  return firstString(
    normalizeTextContent(message.content),
    normalizeTextContent(choice.text),
    normalizeTextContent(json.output_text),
    normalizeTextContent(json.content),
    extractResponseOutputText(json)
  );
}

function extractJsonErrorText(json) {
  if (!json?.error) return "";
  if (typeof json.error === "string") return json.error;
  return firstString(json.error.message, json.error.type, json.error.code, "API 返回了错误对象");
}

function extractResponseOutputText(json) {
  if (!Array.isArray(json.output)) return "";
  return json.output
    .filter(function (item) { return !item || item.type !== "thinking"; })
    .flatMap(function (item) { return Array.isArray(item.content) ? item.content : [item]; })
    .map(function (item) { return normalizeTextContent(item); })
    .filter(Boolean)
    .join("");
}

function extractApiUsage(json) {
  if (!json || typeof json !== "object") return null;
  var usage = null;
  [
    json.usage,
    json.message?.usage,
    json.response?.usage,
    json.usage_metadata,
    json.usageMetadata
  ].forEach(function (candidate) {
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      usage = mergeUsageObjects(usage, candidate);
    }
  });
  if (usage) return usage;
  return isUsageLikeObject(json) ? json : null;
}

function flattenUsage(usage) {
  if (!usage) return "";
  var summary = formatUsageSummary(usage);
  if (summary) return summary;
  var parts = [];
  function walk(obj, prefix) {
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      var key = prefix ? prefix + "." + k : k;
      if (typeof v === "number" && !isNaN(v)) {
        parts.push(shortUsageKey(key) + ":" + formatUsageNumber(v));
      } else if (v && typeof v === "object" && !Array.isArray(v)) {
        walk(v, key);
      }
    });
  }
  walk(usage, "");
  return parts.slice(0, 8).join(", ");
}

function mergeUsageObjects(base, next) {
  if (!next || typeof next !== "object" || Array.isArray(next)) return base;
  var merged = base && typeof base === "object" && !Array.isArray(base) ? { ...base } : {};
  Object.keys(next).forEach(function (key) {
    var value = next[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      merged[key] = mergeUsageObjects(merged[key], value);
    } else if (value !== undefined && value !== null) {
      merged[key] = value;
    }
  });
  return merged;
}

function isUsageLikeObject(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return false;
  return [
    "prompt_tokens",
    "completion_tokens",
    "total_tokens",
    "input_tokens",
    "output_tokens",
    "prompt_cache_hit_tokens",
    "prompt_cache_miss_tokens",
    "cache_read_input_tokens",
    "cache_creation_input_tokens",
    "prompt_token_count",
    "candidates_token_count",
    "total_token_count",
    "cached_content_token_count",
    "thoughts_token_count",
    "promptTokenCount",
    "candidatesTokenCount",
    "inputTokenCount",
    "outputTokenCount",
    "totalTokenCount",
    "cachedContentTokenCount",
    "thoughtsTokenCount"
  ].some(function (key) { return getUsageNumber(obj, key) != null; });
}

function formatUsageSummary(usage) {
  var input = firstUsageNumber(usage, [
    "prompt_tokens",
    "input_tokens",
    "prompt_token_count",
    "promptTokenCount",
    "inputTokenCount"
  ]);
  var output = firstUsageNumber(usage, [
    "completion_tokens",
    "output_tokens",
    "candidates_token_count",
    "outputTokenCount",
    "candidatesTokenCount"
  ]);
  var total = firstUsageNumber(usage, [
    "total_tokens",
    "total_token_count",
    "totalTokenCount"
  ]);
  var reasoning = firstUsageNumber(usage, [
    "completion_tokens_details.reasoning_tokens",
    "output_tokens_details.reasoning_tokens",
    "reasoning_tokens",
    "thoughts_token_count",
    "thoughtsTokenCount"
  ]);
  var cacheHit = firstUsageNumber(usage, [
    "prompt_tokens_details.cached_tokens",
    "input_tokens_details.cached_tokens",
    "prompt_cache_hit_tokens",
    "cache_read_input_tokens",
    "cached_tokens",
    "cached_content_token_count",
    "cachedContentTokenCount"
  ]);
  var cacheMiss = firstUsageNumber(usage, [
    "prompt_cache_miss_tokens",
    "cache_miss_input_tokens",
    "cache_miss_tokens"
  ]);
  var cacheWrite = firstUsageNumber(usage, [
    "cache_creation_input_tokens",
    "cache_write_input_tokens",
    "cache_creation_tokens"
  ]);
  var parts = [];
  if (input != null) parts.push("输入:" + formatUsageNumber(input));
  if (output != null) parts.push("输出:" + formatUsageNumber(output));
  if (total != null) parts.push("总计:" + formatUsageNumber(total));
  if (reasoning != null) parts.push("思考:" + formatUsageNumber(reasoning));
  if (cacheHit != null) {
    var cacheDenominator = cacheMiss != null
      ? cacheHit + cacheMiss
      : input != null && cacheHit <= input
        ? input
        : input != null
          ? input + cacheHit + (cacheWrite || 0)
          : null;
    var rate = formatUsageRate(cacheHit, cacheDenominator);
    parts.push("缓存:" + formatUsageNumber(cacheHit) + (rate ? "(" + rate + ")" : ""));
  }
  if (cacheMiss != null && cacheHit == null) {
    parts.push("未命中:" + formatUsageNumber(cacheMiss));
  }
  if (cacheWrite != null) parts.push("写缓存:" + formatUsageNumber(cacheWrite));
  return parts.join(", ");
}

function getUsageInputTokenCount(usage) {
  return firstUsageNumber(usage, [
    "prompt_tokens",
    "input_tokens",
    "prompt_token_count",
    "promptTokenCount",
    "inputTokenCount"
  ]);
}

function getUsageOutputTokenCount(usage) {
  return firstUsageNumber(usage, [
    "completion_tokens",
    "output_tokens",
    "candidates_token_count",
    "outputTokenCount",
    "candidatesTokenCount"
  ]);
}

function estimateRequestPayloadInputTokens(payload) {
  var total = estimateApiMessagesTokens(payload?.messages || []);
  if (payload?.tools) total += estimateTokens(JSON.stringify(payload.tools));
  if (payload?.tool_choice) total += estimateTokens(JSON.stringify(payload.tool_choice));
  return total;
}

function rememberRequestEstimate(assistantMessage, payload) {
  if (!assistantMessage || !payload) return;
  assistantMessage._requestInputEstimate = estimateRequestPayloadInputTokens(payload);
}

function setAssistantUsage(assistantMessage, usage) {
  if (!assistantMessage || !usage) return;
  assistantMessage._usage = mergeUsageObjects(assistantMessage._usage, usage);
  assistantMessage._usageRaw = JSON.stringify(assistantMessage._usage, null, 2);
}

function updateTokenEstimateCalibration(assistantMessage) {
  var usage = assistantMessage?._usage;
  var estimated = Number(assistantMessage?._requestInputEstimate || 0);
  var actual = getUsageInputTokenCount(usage);
  if (!actual || !estimated || actual <= 0 || estimated <= 0) return;
  var correction = actual / estimated;
  if (!Number.isFinite(correction) || correction <= 0) return;
  var current = getTokenEstimateRatio();
  var next = current * (0.85 + correction * 0.15);
  state.settings.tokenEstimateRatio = Math.max(0.5, Math.min(2.5, next));
  saveSettings();
}

function buildUsageSuccessDetail(usage, elapsed, assistantMessage) {
  var summary = usage ? formatUsageSummary(usage) : "";
  if (!summary) {
    var estimatedOutput = estimateMessageTokens(assistantMessage);
    summary = "输出:~" + formatUsageNumber(estimatedOutput) + "(估算)";
  }
  summary = summary.replace(/:/g, "：").replace(/, /g, "，");
  var raw = usage ? (assistantMessage._usageRaw || JSON.stringify(usage, null, 2)) : "未返回 usage，已使用本地估算。";
  return "消息返回成功，" + summary + "，响应：" + elapsed + "秒。\n返回原文：usage " + raw;
}

function firstUsageNumber(obj, paths) {
  for (var i = 0; i < paths.length; i++) {
    var value = getUsageNumber(obj, paths[i]);
    if (value != null) return value;
  }
  return null;
}

function getUsageNumber(obj, path) {
  if (!obj || typeof obj !== "object") return null;
  var cur = obj;
  var parts = String(path || "").split(".");
  for (var i = 0; i < parts.length; i++) {
    if (!cur || typeof cur !== "object" || !(parts[i] in cur)) return null;
    cur = cur[parts[i]];
  }
  if (typeof cur === "number" && Number.isFinite(cur)) return cur;
  if (typeof cur === "string" && cur.trim() && Number.isFinite(Number(cur))) return Number(cur);
  return null;
}

function formatUsageNumber(value) {
  var num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  var abs = Math.abs(num);
  if (abs >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (abs >= 1000) return (num / 1000).toFixed(1) + "K";
  return String(num);
}

function formatUsageRate(value, total) {
  if (value == null || total == null || total <= 0) return "";
  return Math.round((value / total) * 100) + "%";
}

function shortUsageKey(key) {
  var map = {
    prompt_tokens: "输入",
    completion_tokens: "输出",
    total_tokens: "总计",
    input_tokens: "输入",
    output_tokens: "输出",
    reasoning_tokens: "思考",
    cached_tokens: "缓存",
    prompt_cache_hit_tokens: "缓存",
    prompt_cache_miss_tokens: "未命中",
    cache_read_input_tokens: "读缓存",
    cache_creation_input_tokens: "写缓存",
    cached_content_token_count: "缓存",
    thoughts_token_count: "思考"
  };
  var last = String(key || "").split(".").pop();
  return map[last] || last;
}

function extractStreamUsage(rawText) {
  if (!rawText) return null;
  var usage = null;
  String(rawText || "")
    .split(/\r?\n/)
    .forEach(function (line) {
      var trimmed = String(line || "").trim();
      if (!trimmed) return;
      var payload = trimmed.startsWith("data:")
        ? trimmed.slice(5).trim()
        : trimmed.startsWith("{")
          ? trimmed
          : "";
      if (!payload || payload === "[DONE]") return;
      var json = parseMaybeJson(payload);
      var found = json ? extractApiUsage(json) : null;
      if (found) usage = mergeUsageObjects(usage, found);
    });
  if (usage) return usage;

  var json = parseMaybeJson(rawText);
  if (json) return extractApiUsage(json);

  var idx = String(rawText).lastIndexOf('"usage"');
  if (idx < 0) return null;
  for (var start = idx; start >= 0; start--) {
    if (rawText[start] !== "{") continue;
    var depth = 0;
    var end = -1;
    for (var i = start; i < rawText.length; i++) {
      if (rawText[i] === "{") depth++;
      else if (rawText[i] === "}") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end < 0) continue;
    try {
      var obj = JSON.parse(rawText.slice(start, end + 1));
      var scannedUsage = extractApiUsage(obj);
      if (scannedUsage) return scannedUsage;
    } catch (e) {}
  }
  return null;
}

function normalizeTextContent(value) {
  if (typeof value === "string") return value;
  if (!value) return "";
  if (Array.isArray(value)) {
    return value.map((item) => normalizeTextContent(item)).filter(Boolean).join("");
  }
  if (typeof value === "object") {
    return firstString(
      value.text,
      value.value,
      value.content,
      value.output_text,
      value.input_text
    );
  }
  return "";
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.length) return value;
  }
  return "";
}

function parseMaybeJson(text) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function formatApiHttpError(response, text) {
  const parsed = parseMaybeJson(text);
  const jsonError = parsed ? extractJsonErrorText(parsed) : "";
  const preview = jsonError || stripResponsePreview(text, 180);
  const code = response.status;
  if (code === 401) {
    return `401 认证失败，请检查 API Key 是否正确或已过期${preview ? `：${preview}` : ""}`;
  }
  if (code === 403) {
    return `403 访问被拒绝，可能是 API Key 没有权限，或接口需要额外授权${preview ? `：${preview}` : ""}`;
  }
  if (code === 404) {
    return `404 接口地址不存在。请检查 endpoint 是否填到 OpenAI-compatible 的 /v1 基础地址；当前请求会自动补 /chat/completions${preview ? `：${preview}` : ""}`;
  }
  if (code === 429) {
    return `429 请求太频繁或超出配额，请稍后再试${preview ? `：${preview}` : ""}`;
  }
  if (code >= 500 && code < 600) {
    return `${code} 模型服务端错误，可能是服务暂时不可用${preview ? `：${preview}` : ""}`;
  }
  return `${code} ${response.statusText || ""}${preview ? `：${preview}` : ""}`;
}

function stripResponsePreview(text, limit = 180) {
  return String(text || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

function appendThought(message, text) {
  const content = String(text || "");
  if (!content.trim()) return;
  const cleanTitle = "思维链";
  if (!Array.isArray(message.parts)) message.parts = [];
  if (!content) return;
  if (!Array.isArray(message.thoughts)) message.thoughts = [];
  const last = message.thoughts[message.thoughts.length - 1];
  const lastPart = message.parts[message.parts.length - 1];
  if (message._lastStreamPart === "thought" && last && lastPart?.type === "thought") {
    last.content += content;
    lastPart.content += content;
  } else {
    const thought = {
      id: makeId(),
      title: cleanTitle,
      content
    };
    message.thoughts.push(thought);
    message.parts.push({ ...thought, type: "thought" });
  }
  message._lastStreamPart = "thought";
  delete message._tokens;
}

function appendAssistantContent(message, text) {
  const previousPart = message._lastStreamPart;
  let content = String(text || "");
  if (previousPart !== "content") {
    content = content.replace(/^(?:[ \t]*\r?\n)+/, "");
  }
  if (!content) return;
  message.content = `${message.content || ""}${content}`;
  if (!Array.isArray(message.parts)) message.parts = [];
  const lastPart = message.parts[message.parts.length - 1];
  if (message._lastStreamPart === "content" && lastPart?.type === "content") {
    lastPart.content += content;
  } else {
    message.parts.push({
      id: makeId(),
      type: "content",
      content
    });
  }
  message._lastStreamPart = "content";
  delete message._tokens;
}

async function buildApiMessages(messages, options = {}) {
  const includeTools = options.includeTools ?? state.settings.toolboxEnabled;
  const model = options.model || getActiveModel();
  const contextTokenBudget = getModelContextTokenBudget(model);
  const result = [];
  const systemParts = [];
  var truncationNote = "";
  var activeConversation = getActiveConversation();
  if (activeConversation && !activeConversation.isDraft && !state.privateMode) {
    activeConversation._truncatedCount = 0;
  }

  var effectiveMessages = getVisibleContextMessages(activeConversation, messages);
  if (activeConversation && activeConversation._accumulatedSummary) {
    truncationNote = "对话历史摘要：\n" + activeConversation._accumulatedSummary + "\n\n较早对话已折叠进摘要。请基于摘要、关键记忆和保留的近期消息继续。";
  }

  if (contextTokenBudget != null) {
    var reserve = estimateStaticRequestTokens(includeTools) + estimateTokens(truncationNote);
    var trim = trimMessagesToTokenBudget(effectiveMessages, contextTokenBudget, reserve);
    effectiveMessages = trim.messages;
    if (trim.dropped > 0) {
      var emergencyNote = "为避免超出上下文预算，另有 " + trim.dropped + " 条较早消息被临时省略。";
      truncationNote = truncationNote ? truncationNote + "\n\n" + emergencyNote : emergencyNote;
      if (activeConversation && !activeConversation.isDraft && !state.privateMode) {
        activeConversation._truncatedCount = trim.dropped;
      }
    }
  }

  if (state._systemPromptDirty || !state._cachedSystemPrompt) {
    var sp = "";
    if (state.settings.systemPrompt.trim()) {
      sp = state.settings.systemPrompt.trim();
    }
    if (includeTools) {
      sp = sp ? sp + "\n\n" + getToolboxSystemPrompt() : getToolboxSystemPrompt();
    }
    var critPrompt = await getCriticalMemoryPrompt();
    if (critPrompt) {
      sp = sp ? sp + "\n\n" + critPrompt : critPrompt;
    }
    state._cachedSystemPrompt = sp;
    state._systemPromptDirty = false;
  }

  if (state._cachedSystemPrompt) {
    systemParts.push(state._cachedSystemPrompt);
  }

  if (truncationNote) {
    systemParts.push(truncationNote);
  }

  if (systemParts.length) {
    result.push({ role: "system", content: systemParts.join("\n\n") });
  }

  const isReasoningModel = isModelReasoningMode();
  effectiveMessages.forEach((message) => {
    if (message.role === "user" && message.content) {
      if (message._images && message._images.length) {
        const parts = [{ type: "text", text: message.content }];
        message._images.forEach(function (img) {
          parts.push({ type: "image_url", image_url: { url: img.content } });
        });
        result.push({ role: "user", content: parts });
      } else {
        result.push({ role: "user", content: message.content });
      }
      return;
    }
    if (message.role === "assistant") {
      if (isReasoningModel && hasCachedReasoning(message)) {
        const lastThought = getLastReasoningContent(message);
        result.push({
          role: "assistant",
          content: message.content || " ",
          reasoning_content: lastThought
        });
      } else if (message.content) {
        result.push({ role: "assistant", content: message.content });
      }
    }
  });

  const approvalCtx = consumeResolvedApprovals();
  if (approvalCtx) {
    result.push({ role: "user", content: approvalCtx });
  }

  return result;
}

function getToolboxSystemPrompt() {
  if (state.privateMode) {
    return "当前是私密对话。你只能使用 get_time 获取当前时间。";
  }
  return [
    "你可以按需使用内部工具箱。不要为了展示工具而调用工具；只有当工具能明显帮助回答或维护长期上下文时再用。",
    "关键记忆会自动出现在系统上下文中；important、daily、trivial、archived 等其它记忆默认不注入，需要你主动用 search_memory 搜索。",
    "记忆的ID是UUID（形如 a1b2c3d4-... 的长字符串），不是搜索结果列表中的数字序号。对记忆做 update_memory 或 delete_memory 之前，必须先用 search_memory 查出目标记忆的确切UUID，确认内容无误后再操作。绝对不要凭空构造ID。",
    "只有具有长期价值、用户明确表达的偏好、稳定事实或重要关系信息才适合 create_memory / update_memory。不要把每轮普通聊天都写成记忆。",
    "AI 日记是你自己的日记区：你可以 create_diary_entry 或 revise_diary_entry；需要回看时用 search_diary_entries / read_diary_entry。用户不能编辑正文。删除日记使用 request_delete_diary_entry 并提供删除原因。",
    "编辑文件请用 search_files 获取文件UUID；需要查看完整内容时用 read_file；然后用 edit_file 编辑、delete_file 删除（需提供UUID和删除原因）。"
  ].join("\n");
}

async function getCriticalMemoryPrompt() {
  if (state.privateMode) return "";
  await ensureLocalBrainReady();
  const critical = state.memories
    .filter((item) => !item.deletedAt && item.level === "critical")
    .slice(0, 24);
  if (!critical.length) return "";
  return [
    "以下是用户标记为“关键”的本地记忆，会默认参与上下文。请自然使用，不要逐条复述：",
    ...critical.map((item, index) => `${index + 1}. [${item.id}] ${item.content}${item.tags.length ? ` #${item.tags.join(" #")}` : ""}`)
  ].join("\n");
}

function isModelReasoningMode() {
  if (!state.settings.thinking) return false;
  const model = getActiveModel();
  const name = (model.apiName || model.label || "").toLowerCase();
  return /r1|reasoner|reasoning|o1|o3|deep.?seek/.test(name);
}

function hasCachedReasoning(message) {
  if (!Array.isArray(message.thoughts)) return false;
  return message.thoughts.some(function (t) { return t && t.content; });
}

function getLastReasoningContent(message) {
  if (!Array.isArray(message.thoughts)) return "";
  const thought = message.thoughts.filter(function (t) { return t && t.content; }).pop();
  return thought ? String(thought.content) : "";
}

function consumeResolvedApprovals() {
  if (!state.resolvedApprovals.length) return "";
  const items = [...state.resolvedApprovals];
  state.resolvedApprovals = [];
  const lines = items.map(function (a) {
    const name = a.label || a.toolName;
    if (a.approved) {
      const res = a.executedResult ? JSON.stringify(a.executedResult) : "已执行";
      return `系统通知：你之前请求的"${name}"操作已被用户批准（审批ID: ${a.id}）。执行结果：${res}`;
    }
    return `系统通知：你之前请求的"${name}"操作已被用户拒绝（审批ID: ${a.id}），请不要再重复此操作。`;
  });
  return lines.join("\n");
}

function parseCustomHeaders(value) {
  const text = value.trim();
  if (!text) return {};
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      showToast("Custom headers 需要是 JSON 对象");
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).map(([key, val]) => [key, String(val)])
    );
  } catch {
    showToast("Custom headers JSON 解析失败");
    return {};
  }
}

async function readOpenAIStream(response, onEvent) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let rawText = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    rawText += chunk;
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (consumeStreamLine(line, onEvent) === "done") return rawText;
    }
  }
  if (buffer) consumeStreamLine(buffer, onEvent);
  return rawText;
}

function consumeStreamText(text, onEvent) {
  let consumed = false;
  String(text || "")
    .split(/\r?\n/)
    .forEach((line) => {
      if (consumeStreamLine(line, (event) => {
        consumed = true;
        onEvent(event);
      }) === "done") {
        consumed = true;
      }
    });
  return consumed;
}

function consumeStreamLine(line, onEvent) {
  const trimmed = String(line || "").trim();
  if (!trimmed) return "";
  const payload = trimmed.startsWith("data:")
    ? trimmed.slice(5).trim()
    : trimmed.startsWith("{")
      ? trimmed
      : "";
  if (!payload) return "";
  if (payload === "[DONE]") return "done";
  const json = parseMaybeJson(payload);
  if (!json) return "";
  const errorText = extractJsonErrorText(json);
  if (errorText) throw new Error(errorText);
  const event = extractStreamEvent(json);
  if (event.thought) onEvent({ type: "thought", value: event.thought });
  if (event.content) onEvent({ type: "content", value: event.content });
  if (event.toolCalls) onEvent({ type: "tool_calls", value: event.toolCalls });
  return event.thought || event.content || event.toolCalls ? "content" : "";
}

function extractStreamEvent(json) {
  const choice = json.choices?.[0] || {};
  const delta = choice.delta || {};
  const message = choice.message || {};
  let thought = firstString(
    normalizeTextContent(delta.reasoning_content),
    normalizeTextContent(delta.reasoning),
    normalizeTextContent(delta.thought),
    normalizeTextContent(delta.thinking),
    normalizeTextContent(json.reasoning_content),
    normalizeTextContent(json.reasoning),
    normalizeTextContent(json.thinking)
  );
  let content = firstString(
    normalizeTextContent(delta.content),
    normalizeTextContent(delta.text),
    normalizeTextContent(choice.message?.content),
    normalizeTextContent(choice.text),
    normalizeTextContent(json.text),
    normalizeTextContent(json.output_text)
  );

  var toolCalls = null;
  if (json.type === "content_block_start" || json.type === "content_block_delta") {
    var blockDelta = json.delta || {};
    var blockType = blockDelta.type || json.content_block?.type || "";
    if (blockType === "thinking_delta" || blockType === "thinking") {
      thought = firstString(thought, normalizeTextContent(blockDelta.thinking), normalizeTextContent(blockDelta.text));
    } else if (blockType === "text_delta" || blockType === "text") {
      content = firstString(content, normalizeTextContent(blockDelta.text));
    } else if (blockType === "tool_use") {
      toolCalls = [normalizeToolCallDelta({
        index: json.index || 0,
        id: json.content_block?.id || "",
        type: "function",
        function: {
          name: json.content_block?.name || "",
          arguments: ""
        }
      }, json.index || 0)];
    } else if (blockType === "input_json_delta") {
      toolCalls = [normalizeToolCallDelta({
        index: json.index || 0,
        type: "function",
        function: {
          name: "",
          arguments: blockDelta.partial_json || ""
        }
      }, json.index || 0)];
    }
  }
  if (json.type === "response.output_text.delta") {
    content = firstString(content, normalizeTextContent(json.delta));
  }
  if (/reasoning|thinking/i.test(json.type || "")) {
    thought = firstString(thought, normalizeTextContent(json.delta), normalizeTextContent(json.text));
  }

  if (!toolCalls && Array.isArray(delta.tool_calls) && delta.tool_calls.length) {
    toolCalls = delta.tool_calls.map((call, index) => normalizeToolCallDelta(call, index));
  } else if (!toolCalls && delta.function_call) {
    toolCalls = [normalizeToolCallDelta({ type: "function", function: delta.function_call }, 0)];
  } else if (!toolCalls && Array.isArray(message.tool_calls) && message.tool_calls.length) {
    toolCalls = message.tool_calls.map((call, index) => normalizeToolCallDelta(call, index));
  } else if (!toolCalls && message.function_call) {
    toolCalls = [normalizeToolCallDelta({ type: "function", function: message.function_call }, 0)];
  } else if (!toolCalls && Array.isArray(json.tool_calls) && json.tool_calls.length) {
    toolCalls = json.tool_calls.map((call, index) => normalizeToolCallDelta(call, index));
  } else if (!toolCalls && json.function_call) {
    toolCalls = [normalizeToolCallDelta({ type: "function", function: json.function_call }, 0)];
  } else if (!toolCalls && Array.isArray(json.output)) {
    var outputCalls = json.output
      .filter((item) => item?.type === "function_call" && item.name)
      .map((item, index) => normalizeToolCallDelta({
        index,
        id: item.call_id || item.id || "",
        type: "function",
        function: {
          name: item.name,
          arguments: item.arguments || "{}"
        }
      }, index));
    if (outputCalls.length) toolCalls = outputCalls;
  }

  return { thought, content, toolCalls };
}

function extractPlainTextFallback(text) {
  const raw = String(text || "").trim();
  if (!raw || /^\s*data:/m.test(raw) || /^event:/m.test(raw)) return "";
  return raw === "[DONE]" ? "" : raw;
}

let _rmoRaf = null;
let _rmoConv = null;

function renderMessagesOnly(conversation) {
  _rmoConv = conversation;
  if (_rmoRaf) return;
  _rmoRaf = requestAnimationFrame(() => {
    _rmoRaf = null;
    const messagesEl = app.querySelector("#messages");
    if (!messagesEl) return;
    const distanceToBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight;
    const shouldStickToBottom = distanceToBottom < 96;
    messagesEl.classList.add("has-content");
    messagesEl.innerHTML = renderMessages(conversation.messages);
    if (shouldStickToBottom) scrollMessagesToBottom();
  });
}

function stopSending() {
  state.stopReason = "manual";
  state.abortController?.abort();
  if (_rmoRaf) { cancelAnimationFrame(_rmoRaf); _rmoRaf = null; }
  state.sending = false;
  render();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function simulateStreamOutput(assistantMessage, conversation) {
  const fullText = assistantMessage.content;
  if (!fullText || fullText.length < 20) return;
  const thoughts = (assistantMessage.parts || []).filter(function (p) { return p && p.type === "thought"; });
  const parts = splitForStreaming(fullText);
  assistantMessage.content = "";
  assistantMessage.parts = [...thoughts];
  for (const chunk of parts) {
    if (!state.sending) break;
    appendAssistantContent(assistantMessage, chunk);
    renderMessagesOnly(conversation);
    await sleep(18 + Math.random() * 20);
  }
}

function splitForStreaming(text) {
  const CHUNK_SIZE = 4;
  const chunks = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + CHUNK_SIZE, text.length);
    if (end < text.length && end - i > 1) {
      const lookAhead = text.slice(i, end + 3);
      const codeBlockStart = lookAhead.indexOf("```");
      if (codeBlockStart >= 0) {
        end = i + codeBlockStart;
        if (end <= i) end = i + 1;
      }
    }
    chunks.push(text.slice(i, end));
    i = end;
  }
  return chunks;
}

async function handleAttachmentFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 30_000_000) {
    showToast("文件有点大，先限制在 30MB 内");
    return;
  }
  const content = await file.text();
  state.attachments = [{ name: file.name, content, type: "file" }];
  state.actionSheetOpen = false;
  render();
  showToast("已添加到下一条消息");
}

async function handleAttachmentImage(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  event.target.value = "";
  if (!file.type.startsWith("image/")) {
    showToast("请选择图片文件");
    return;
  }
  if (file.size > 30_000_000) {
    showToast("图片有点大，先限制在 30MB 内");
    return;
  }
  try {
    const dataUrl = await readFileAsDataURL(file);
    state.attachments.push({ name: file.name, content: dataUrl, type: "image" });
    state.actionSheetOpen = false;
    render();
    showToast("图片已添加");
  } catch {
    showToast("图片读取失败，换一张图片试试");
  }
}

async function handleAppIconFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  event.target.value = "";
  if (!file.type.startsWith("image/")) {
    showToast("请选择图片文件");
    return;
  }
  if (file.size > 30_000_000) {
    showToast("图片有点大，先限制在 30MB 内");
    return;
  }
  try {
    state.settings.customIcon = await makeSquareIcon(file);
    saveSettings();
    rerenderKeepingSettingsScroll();
    showToast("图标已保存到本地");
  } catch {
    showToast("图标处理失败，换一张图片试试");
  }
}

async function handleFontFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  event.target.value = "";
  const name = file.name.toLowerCase();
  if (!name.endsWith(".ttf")) {
    showToast("先支持上传 .ttf 字体");
    return;
  }
  if (file.size > 2_500_000) {
    showToast("字体文件有点大，先限制在 2.5MB 内");
    return;
  }
  try {
    state.settings.customFontSrc = await readFileAsDataURL(file);
    state.settings.customFontName = file.name.replace(/\.ttf$/i, "");
    state.settings.fontFamily = "custom";
    saveSettings();
    rerenderKeepingSettingsScroll();
    showToast("字体已保存到本地");
  } catch {
    showToast("字体读取失败，换一个 TTF 试试");
  }
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", reject);
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", reject);
    image.src = src;
  });
}

async function makeSquareIcon(file) {
  const source = await readFileAsDataURL(file);
  const image = await loadImage(source);
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#cf7650";
  context.fillRect(0, 0, size, size);
  const scale = Math.max(size / image.width, size / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  const x = (size - width) / 2;
  const y = (size - height) / 2;
  context.drawImage(image, x, y, width, height);
  return canvas.toDataURL("image/png");
}

function restoreAppDefaults() {
  if (!confirm("恢复默认应用名称、图标、开屏语和欢迎语？API 和聊天记录会保留。")) return;
  if (!confirm("再次确认：恢复到默认设置后，你当前的修改将会丢失。")) return;
  state.settings.appName = DEFAULT_SETTINGS.appName;
  state.settings.customIcon = DEFAULT_SETTINGS.customIcon;
  state.settings.splashPhrases = DEFAULT_SETTINGS.splashPhrases;
  state.settings.splashRandom = DEFAULT_SETTINGS.splashRandom;
  state.settings.greeting = DEFAULT_SETTINGS.greeting;
  state.splashPhrase = chooseSplashPhrase();
  saveSettings();
  rerenderKeepingSettingsScroll();
  showToast("已恢复默认设置");
}

async function exportAllData() {
  await ensureLocalBrainReady();
  const settings = { ...state.settings, apiKey: "" };
  downloadJSON(`Chat_${formatExportTimestamp()}.json`, {
    version: 2,
    exportedAt: new Date().toISOString(),
    settings,
    conversations: state.conversations,
    memories: state.memories,
    diaryEntries: state.diaryEntries,
    diaryVersions: state.diaryVersions
  });
  showToast("已导出，本次不包含 API Key");
}

function exportCurrentConversation() {
  const conversation = getActiveConversation();
  downloadJSON(`Chat_${formatExportTimestamp()}.json`, {
    version: 1,
    exportedAt: new Date().toISOString(),
    conversation
  });
  state.actionSheetOpen = false;
  render();
}

function formatExportTimestamp() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json"
  });
  downloadBlob(filename, blob);
}

function downloadText(filename, text) {
  downloadBlob(
    filename,
    new Blob([text], {
      type: "text/plain;charset=utf-8"
    })
  );
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.replace(/[\\/:*?"<>|]/g, "_");
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function handleImportFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data.conversations)) {
      state.conversations = data.conversations.filter(function (c) {
        return c && c.id && !c.isDraft;
      });
    }
    if (data.settings && typeof data.settings === "object") {
      state.settings = {
        ...DEFAULT_SETTINGS,
        ...data.settings,
        apiKey: state.settings.apiKey || data.settings.apiKey || ""
      };
      if (!state.settings.appName || state.settings.appName === "Aster") {
        state.settings.appName = DEFAULT_SETTINGS.appName;
      }
      if (typeof state.settings.splashPhrases !== "string" || !state.settings.splashPhrases.trim()) {
        state.settings.splashPhrases = DEFAULT_SETTINGS.splashPhrases;
      }
      if (typeof state.settings.splashRandom !== "boolean") {
        state.settings.splashRandom = DEFAULT_SETTINGS.splashRandom;
      }
      if (typeof state.settings.greeting !== "string" || !state.settings.greeting.trim()) {
        state.settings.greeting = DEFAULT_SETTINGS.greeting;
      }
      if (typeof state.settings.customIcon !== "string") {
        state.settings.customIcon = "";
      }
      if (typeof state.settings.useProxy !== "boolean") {
        state.settings.useProxy = DEFAULT_SETTINGS.useProxy;
      }
      if (typeof state.settings.fontSize !== "string") {
        state.settings.fontSize = DEFAULT_SETTINGS.fontSize;
      }
      if (typeof state.settings.fontFamily !== "string") {
        state.settings.fontFamily = DEFAULT_SETTINGS.fontFamily;
      }
      if (typeof state.settings.typographyVersion !== "number") {
        state.settings.typographyVersion = DEFAULT_SETTINGS.typographyVersion;
      }
      if (typeof state.settings.customFontName !== "string") {
        state.settings.customFontName = "";
      }
      if (typeof state.settings.customFontSrc !== "string") {
        state.settings.customFontSrc = "";
      }
      if (!Number.isFinite(Number(state.settings.tokenEstimateRatio)) || Number(state.settings.tokenEstimateRatio) <= 0) {
        state.settings.tokenEstimateRatio = DEFAULT_SETTINGS.tokenEstimateRatio;
      } else {
        state.settings.tokenEstimateRatio = Math.max(0.5, Math.min(2.5, Number(state.settings.tokenEstimateRatio)));
      }
      if (typeof state.settings.thinking !== "boolean") {
        state.settings.thinking = DEFAULT_SETTINGS.thinking;
      }
      state.settings.codeFoldLines = Math.max(0, Math.min(50, Number(state.settings.codeFoldLines) || DEFAULT_SETTINGS.codeFoldLines));
      if (typeof state.settings.toolboxEnabled !== "boolean") {
        state.settings.toolboxEnabled = DEFAULT_SETTINGS.toolboxEnabled;
      }
      if (typeof state.settings.webSearchEnabled !== "boolean") {
        state.settings.webSearchEnabled = DEFAULT_SETTINGS.webSearchEnabled;
      }
      if (typeof state.settings.fetchUrlEnabled !== "boolean") {
        state.settings.fetchUrlEnabled = DEFAULT_SETTINGS.fetchUrlEnabled;
      }
      if (!state.settings.toolOverrides || typeof state.settings.toolOverrides !== "object" || Array.isArray(state.settings.toolOverrides)) {
        state.settings.toolOverrides = {};
      }
      if (typeof state.settings.showAssistantAvatar !== "boolean") {
        state.settings.showAssistantAvatar = DEFAULT_SETTINGS.showAssistantAvatar;
      }
      if (typeof state.settings.showUserAvatar !== "boolean") {
        state.settings.showUserAvatar = DEFAULT_SETTINGS.showUserAvatar;
      }
      if (typeof state.settings.diaryViewMode !== "string" || !["grid", "list"].includes(state.settings.diaryViewMode)) {
        state.settings.diaryViewMode = DEFAULT_SETTINGS.diaryViewMode;
      }
      if (!state.settings.language || typeof state.settings.language !== "string") {
        state.settings.language = DEFAULT_SETTINGS.language;
      }
      if (!state.settings.systemPrompt || typeof state.settings.systemPrompt !== "string") {
        state.settings.systemPrompt = DEFAULT_SETTINGS.systemPrompt;
      }
      if (!Array.isArray(state.settings.apiProfiles) || !state.settings.apiProfiles.length) {
        state.settings.apiProfiles = [
          {
            id: "api-default",
            name: "默认接口",
            endpoint: state.settings.endpoint || "",
            apiKey: state.settings.apiKey || "",
            customHeaders: state.settings.customHeaders || "",
            useProxy: Boolean(state.settings.useProxy),
            models: []
          }
        ];
      }
      state.settings.apiProfiles = state.settings.apiProfiles.map(function (profile, index) {
        return {
          id: profile.id || "api-" + Date.now() + "-" + index,
          name: profile.name || "接口 " + (index + 1),
          endpoint: profile.endpoint || "",
          apiKey: profile.apiKey || "",
          customHeaders: profile.customHeaders || "",
          useProxy: Boolean(profile.useProxy),
          models: Array.isArray(profile.models) ? profile.models : []
        };
      });
      if (!state.settings.activeApiId || !state.settings.apiProfiles.some(function (profile) { return profile.id === state.settings.activeApiId; })) {
        state.settings.activeApiId = state.settings.apiProfiles[0].id;
      }
      if (!state.settings.activeModelId || !state.settings.models.some(function (m) { return m.id === state.settings.activeModelId; })) {
        state.settings.activeModelId = DEFAULT_SETTINGS.activeModelId;
      }
      var storedModels = Array.isArray(data.settings.models) ? data.settings.models : [];
      state.settings.models = DEFAULT_MODELS.map(function (model, index) {
        var stored = storedModels[index] || {};
        return {
          id: model.id,
          label: "label" in stored ? String(stored.label || "") : model.label,
          apiProfileId: "apiProfileId" in stored ? String(stored.apiProfileId || "") : (model.apiProfileId || ""),
          apiName: "apiName" in stored ? String(stored.apiName || "") : model.apiName,
          description: "description" in stored ? String(stored.description || "") : model.description,
          mode: "mode" in stored ? String(stored.mode || "") : model.mode,
          stream: "stream" in stored ? Boolean(stored.stream) : model.stream,
          temperature: toggleNullParam(stored, "temperature", model.temperature),
          topP: toggleNullParam(stored, "topP", model.topP),
          frequencyPenalty: toggleNullParam(stored, "frequencyPenalty", model.frequencyPenalty),
          presencePenalty: toggleNullParam(stored, "presencePenalty", model.presencePenalty),
          maxTokens: toggleNullParam(stored, "maxTokens", model.maxTokens),
          contextTokens: toggleNullParam(stored, "contextTokens", model.contextTokens)
        };
      });
    }
    if (Array.isArray(data.memories)) {
      await Promise.all(data.memories.map(function (item) { return saveMemoryRecord(normalizeMemoryRecord(item)); }));
    }
    if (Array.isArray(data.diaryEntries)) {
      await Promise.all(data.diaryEntries.map(function (item) { return saveDiaryEntry(normalizeDiaryEntry(item)); }));
    }
    if (Array.isArray(data.diaryVersions)) {
      await Promise.all(data.diaryVersions.map(function (item) { return saveDiaryVersion(normalizeDiaryVersion(item)); }));
    }
    await reloadLocalBrain();
    if (state.conversations.length) {
      state.activeId = state.conversations[0].id;
    } else {
      state.activeId = "";
      createConversation(true);
    }
    state.activeDraft = null;
    state.splashPhrase = chooseSplashPhrase();
    saveSettings();
    saveConversations();
    rerenderKeepingSettingsScroll();
    showToast("导入完成");
  } catch (e) {
    showToast("导入失败，文件不是有效 JSON");
  }
}

function clearHistory() {
  if (!confirm("清空所有普通对话历史？设置会保留。")) return;
  state.conversations = [];
  state.activeId = "";
  state.activeDraft = null;
  createConversation(true);
  saveConversations();
  state.settingsOpen = false;
  render();
  showToast("历史已清空");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2200);
}
