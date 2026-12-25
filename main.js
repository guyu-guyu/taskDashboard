const {
  Plugin,
  ItemView,
  PluginSettingTab,
  Setting,
  Notice,
  Menu,
  setIcon,
  addIcon,
  TFile,
  MarkdownRenderer,
  MarkdownRenderChild,
  parseYaml,
  stringifyYaml,
} = require("obsidian");

const VIEW_TYPE = "tasks-dashboard-view";
const CUSTOM_ICON_ID = "tasks-dashboard-icon";
const CUSTOM_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">
  <rect x="10" y="12" width="80" height="76" rx="18" stroke="currentColor" stroke-width="9"/>
  <path d="M27 36.5l6 6 12-12" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M54 36h20" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>
  <path d="M27 62l6 6 12-12" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M54 62h20" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>
</svg>`;

const DEFAULT_INBOX = "";
const DEFAULT_PROJECT_BOARD_BASE = "项目看板.base";

const PRIORITY_LABELS = {
  "0": "🔺 最高",
  "1": "⏫ 高",
  "2": "🔼 中",
  "4": "🔽 低",
  "5": "⏬ 最低",
};

const TASKS_STATUS_NAME_ZH = {
  Todo: "未完成",
  "In Progress": "进行中",
  Cancelled: "取消",
  Done: "完成",
  "On Hold": "搁置中",
};

const DEFAULT_STATUS_OPTIONS = [
  { symbol: " ", label: "未完成", type: "TODO", nextStatusSymbol: "x" },
  { symbol: "x", label: "完成", type: "DONE", nextStatusSymbol: " " },
  { symbol: "/", label: "进行中", type: "IN_PROGRESS", nextStatusSymbol: "x" },
  { symbol: "-", label: "取消", type: "CANCELLED", nextStatusSymbol: " " },
  { symbol: "h", label: "搁置中", type: "ON_HOLD", nextStatusSymbol: " " },
];

const PRIORITY_OPTIONS = [
  { value: "3", symbol: "", label: "无" },
  { value: "5", symbol: "⏬", label: "最低" },
  { value: "4", symbol: "🔽", label: "低" },
  { value: "2", symbol: "🔼", label: "中" },
  { value: "1", symbol: "⏫", label: "高" },
  { value: "0", symbol: "🔺", label: "最高" },
];

const PRIORITY_SYMBOLS = {
  "0": "🔺",
  "1": "⏫",
  "2": "🔼",
  "4": "🔽",
  "5": "⏬",
};

const VIEW_OPTIONS = [
  { value: "list", label: "列表", icon: "list" },
  { value: "calendar", label: "日历", icon: "calendar" },
  { value: "timeline", label: "时间线", icon: "clock" },
];

const TIMELINE_COLOR_OPTIONS = [
  { value: "project", label: "所属项目", icon: "folder" },
  { value: "status", label: "任务状态", icon: "list-checks" },
  { value: "priority", label: "优先级", icon: "flag" },
];

const STATUS_TYPE_COLORS = {
  TODO: "--color-blue",
  IN_PROGRESS: "--color-green",
  ON_HOLD: "--color-yellow",
  DONE: "--color-purple",
  CANCELLED: "--color-red",
  NON_TASK: "--color-cyan",
  EMPTY: "--color-cyan",
};

const PRIORITY_COLORS = {
  "0": "--color-red",
  "1": "--color-orange",
  "2": "--color-yellow",
  "3": "--color-cyan",
  "4": "--color-blue",
  "5": "--color-purple",
};

function hashStringToIndex(str, length) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % Math.max(1, length);
}

const TASK_FILTER_FIELDS = [
  { value: "description", label: "描述", icon: "text" },
  { value: "path", label: "路径", icon: "folder" },
  { value: "folder", label: "文件夹", icon: "folder-open" },
  { value: "tags", label: "标签", icon: "tags" },
  { value: "priority", label: "优先级", icon: "flag" },
  { value: "status", label: "状态", icon: "list-checks" },
  { value: "due", label: "截止时间", icon: "calendar" },
  { value: "scheduled", label: "计划时间", icon: "hourglass" },
];

const TASK_TEXT_OPERATORS = [
  { value: "contains", label: "包含" },
  { value: "notContains", label: "不包含" },
];

const TASK_PRIORITY_OPERATORS = [
  { value: "is", label: "是" },
  { value: "isNot", label: "不是" },
  { value: "above", label: "高于" },
  { value: "below", label: "低于" },
];

const TASK_STATUS_OPERATORS = [
  { value: "is", label: "是" },
  { value: "isNot", label: "不是" },
];

const TASK_DATE_OPERATORS = [
  { value: "on", label: "是" },
  { value: "before", label: "早于" },
  { value: "onOrBefore", label: "早于等于" },
  { value: "after", label: "晚于" },
  { value: "onOrAfter", label: "晚于等于" },
  { value: "hasDate", label: "存在" },
  { value: "noDate", label: "不存在" },
];

const DATE_BASE_OPTIONS = [
  { value: "absolute", label: "具体日期", icon: "calendar" },
  { value: "今天", label: "今天" },
  { value: "明天", label: "明天" },
  { value: "昨天", label: "昨天" },
];

const DATE_OFFSET_UNITS = [
  { value: "天", label: "天" },
  { value: "周", label: "周" },
  { value: "月", label: "月" },
];

for (const wd of ["一", "二", "三", "四", "五", "六", "日"]) {
  DATE_BASE_OPTIONS.push({
    value: `本周${wd}`,
    label: `本周${wd}`,
  });
}
for (const prefix of ["本", "下", "上"]) {
  for (const edge of ["初", "末"]) {
    DATE_BASE_OPTIONS.push({
      value: `${prefix}月${edge}`,
      label: `${prefix}月${edge}`,
    });
  }
}

const TASK_PRIORITY_VALUES = [
  { value: "highest", label: "🔺 最高" },
  { value: "high", label: "⏫ 高" },
  { value: "medium", label: "🔼 中" },
  { value: "low", label: "🔽 低" },
  { value: "lowest", label: "⏬ 最低" },
  { value: "none", label: "无" },
];

const TASK_LIST_ICONS = [
  "inbox",
  "star",
  "flame",
  "zap",
  "target",
  "bookmark",
  "briefcase",
  "heart",
  "flag",
  "list-todo",
  "calendar-days",
  "search",
  "telescope",
  "rocket",
  "bug",
  "wrench",
  "lightbulb",
  "git-branch",
];

function computeRelativeBaseDate(base) {
  const weekdayMap = {
    一: 1,
    二: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    日: 7,
    天: 7,
  };
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  if (/初|末/.test(base)) {
    const m = base.match(/(本|下|上)月(初|末)/);
    if (!m) return null;
    const now = new Date();
    let y = now.getFullYear();
    let mo = now.getMonth();
    if (m[1] === "下") mo += 1;
    else if (m[1] === "上") mo -= 1;
    if (m[2] === "初") {
      date.setFullYear(y);
      date.setMonth(mo, 1);
    } else {
      date.setFullYear(y);
      date.setMonth(mo + 1, 0);
    }
    return date;
  }
  if (/周|星期/.test(base)) {
    const m = base.match(/(本|下|上)(?:周|星期)(.)/);
    if (!m) return null;
    const wd = weekdayMap[m[2]] || 1;
    const mondayOffset = (date.getDay() + 6) % 7;
    date.setDate(date.getDate() - mondayOffset);
    if (m[1] === "下") date.setDate(date.getDate() + 7);
    else if (m[1] === "上") date.setDate(date.getDate() - 7);
    date.setDate(date.getDate() + (wd - 1));
    return date;
  }
  if (base === "明天" || base === "明日") {
    date.setDate(date.getDate() + 1);
    return date;
  }
  if (base === "昨天" || base === "昨日") {
    date.setDate(date.getDate() - 1);
    return date;
  }
  if (base === "今天" || base === "今日") {
    return date;
  }
  return null;
}

function parseRelativeDateExpr(expr) {
  if (!expr) return null;
  const text = String(expr).trim();
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return { mode: "absolute", date: text };
  }
  let base = null;
  let rest = text;
  const baseTerms = [
    "本周一","本周二","本周三","本周四","本周五","本周六","本周日","本周天",
    "下周一","下周二","下周三","下周四","下周五","下周六","下周日","下周天",
    "上周一","上周二","上周三","上周四","上周五","上周六","上周日","上周天",
    "本月初","本月末","下月初","下月末","上月初","上月末",
    "今天","今日","明天","明日","昨天","昨日",
  ];
  for (const term of baseTerms) {
    if (text.startsWith(term)) {
      base = term;
      rest = text.slice(term.length);
      break;
    }
  }
  const offsetMatch = rest.match(
    /^\s*([+-])\s*(\d+)\s*(天|日|周|星期|月)$/
  );
  if (!base && !offsetMatch) return null;
  if (!base) {
    const sign = offsetMatch[1] === "-" ? -1 : 1;
    const amount =
      sign * parseInt(offsetMatch[2], 10);
    const unit =
      offsetMatch[3] === "星期"
        ? "周"
        : offsetMatch[3] === "日"
        ? "天"
        : offsetMatch[3];
    return { mode: "relative", base: "今天", amount, unit };
  }
  let amount = 0;
  let unit = "天";
  if (offsetMatch) {
    const sign = offsetMatch[1] === "-" ? -1 : 1;
    amount = sign * parseInt(offsetMatch[2], 10);
    unit =
      offsetMatch[3] === "星期"
        ? "周"
        : offsetMatch[3] === "日"
        ? "天"
        : offsetMatch[3];
  }
  return { mode: "relative", base, amount, unit };
}

function resolveRelativeDate(expr) {
  const parts = parseRelativeDateExpr(expr);
  if (!parts) return null;
  if (parts.mode === "absolute") return parts.date;
  const date = computeRelativeBaseDate(parts.base);
  if (!date) return null;
  const n = parseInt(parts.amount, 10) || 0;
  if (n) {
    if (parts.unit === "月") {
      date.setMonth(date.getMonth() + n);
    } else if (parts.unit === "周") {
      date.setDate(date.getDate() + n * 7);
    } else {
      date.setDate(date.getDate() + n);
    }
  }
  if (isNaN(date.getTime())) return null;
  return dateToYmd(date);
}

function serializeTaskCondition(cond) {
  if (!cond || !cond.field) return null;
  const field = cond.field;
  const op = cond.operator || "contains";
  const rawValue =
    cond.value === undefined || cond.value === null
      ? ""
      : String(cond.value).trim();
  if (field === "due" || field === "scheduled") {
    if (op === "hasDate") return `(has ${field} date)`;
    if (op === "noDate") return `(no ${field} date)`;
    const resolved = resolveRelativeDate(rawValue);
    if (!resolved) return null;
    if (op === "on") return `(${field} on ${resolved})`;
    if (op === "before") return `(${field} before ${resolved})`;
    if (op === "onOrBefore") {
      return `(${field} on or before ${resolved})`;
    }
    if (op === "after") return `(${field} after ${resolved})`;
    if (op === "onOrAfter") {
      return `(${field} on or after ${resolved})`;
    }
    return null;
  }
  if (field === "priority") {
    if (!rawValue) return null;
    if (op === "is") return `(priority is ${rawValue})`;
    if (op === "isNot") return `(priority is not ${rawValue})`;
    if (op === "above") return `(priority above ${rawValue})`;
    if (op === "below") return `(priority below ${rawValue})`;
    return null;
  }
  if (field === "status") {
    if (!rawValue) return null;
    if (op === "is") return `(status.type is ${rawValue})`;
    if (op === "isNot") return `(status.type is not ${rawValue})`;
    return null;
  }
  if (!rawValue) return null;
  const fieldNames = {
    description: "description",
    path: "path",
    folder: "folder",
    tags: "tag",
  };
  const fn = fieldNames[field] || field;
  const value =
    field === "tags" && !rawValue.startsWith("#")
      ? `#${rawValue}`
      : rawValue;
  if (op === "contains") return `(${fn} includes ${value})`;
  if (op === "notContains") {
    return `(${fn} does not include ${value})`;
  }
  return null;
}

function serializeTaskNodeToExpr(node) {
  if (!node) return null;
  if (node.type === "condition") {
    return serializeTaskCondition(node);
  }
  const exprs = (node.children || [])
    .map((child) => serializeTaskNodeToExpr(child))
    .filter(Boolean);
  if (!exprs.length) return null;
  const joiner = node.conjunction === "or" ? " OR " : " AND ";
  if (node.conjunction === "not") {
    return `NOT (${exprs.join(" OR ")})`;
  }
  return `(${exprs.join(joiner)})`;
}

function serializeTaskNodeToLines(node) {
  if (!node) return [];
  if (node.type === "condition") {
    const expr = serializeTaskCondition(node);
    return expr ? [expr] : [];
  }
  const children = node.children || [];
  if (node.conjunction === "or" || node.conjunction === "not") {
    const exprs = children
      .map((child) => serializeTaskNodeToExpr(child))
      .filter(Boolean);
    if (!exprs.length) return [];
    const joined = exprs.join(" OR ");
    return [node.conjunction === "not" ? `NOT (${joined})` : `(${joined})`];
  }
  const lines = [];
  for (const child of children) {
    lines.push(...serializeTaskNodeToLines(child));
  }
  return lines;
}

const GROUP_OPTIONS = [
  { value: "none", label: "无", icon: "minus" },
  { value: "project", label: "项目", icon: "folder" },
  { value: "priority", label: "优先级", icon: "flag" },
  { value: "status", label: "状态", icon: "list-checks" },
  { value: "due", label: "截止时间", icon: "calendar" },
  { value: "scheduled", label: "计划时间", icon: "hourglass" },
  { value: "name", label: "名称", icon: "type" },
];

const SORT_OPTIONS = [
  { value: "default", label: "默认顺序", icon: "list" },
  { value: "project", label: "项目", icon: "folder" },
  { value: "priority", label: "优先级", icon: "flag" },
  { value: "status", label: "状态", icon: "list-checks" },
  { value: "due", label: "截止时间", icon: "calendar" },
  { value: "scheduled", label: "计划时间", icon: "hourglass" },
  { value: "name", label: "名称", icon: "type" },
];

const PRIORITY_ORDER = { "0": 0, "1": 1, "2": 2, "3": 3, "4": 4, "5": 5 };
const PRIORITY_GROUP_LABELS = {
  "0": "🔺 最高",
  "1": "⏫ 高",
  "2": "🔼 中",
  "3": "无优先级",
  "4": "🔽 低",
  "5": "⏬ 最低",
};
const STATUS_ORDER = {
  IN_PROGRESS: 0,
  TODO: 1,
  ON_HOLD: 2,
  DONE: 3,
  CANCELLED: 4,
  NON_TASK: 5,
  EMPTY: 6,
};
const STATUS_TYPE_LABELS = {
  IN_PROGRESS: "进行中",
  TODO: "未完成",
  ON_HOLD: "搁置中",
  DONE: "完成",
  CANCELLED: "取消",
  NON_TASK: "非任务",
  EMPTY: "空状态",
};

const FILE_FILTER_FIELDS = [
  { value: "path", label: "路径", icon: "folder" },
  { value: "name", label: "文件名", icon: "file-text" },
  { value: "folder", label: "文件夹", icon: "folder-open" },
  { value: "tags", label: "标签", icon: "tags" },
  { value: "taskStatus", label: "任务状态", icon: "list-checks" },
];

const TASK_STATUS_ANY = "any";

const FILE_FILTER_OPERATORS = [
  { value: "is", label: "是" },
  { value: "isNot", label: "不是" },
  { value: "startsWith", label: "以…开头" },
  { value: "endsWith", label: "以…结尾" },
  { value: "contains", label: "包含" },
  { value: "notContains", label: "不包含" },
  { value: "isEmpty", label: "为空" },
  { value: "isNotEmpty", label: "不为空" },
];

const TASK_STATUS_FILTER_OPERATORS = [
  { value: "contains", label: "包含" },
  { value: "notContains", label: "不包含" },
];

const STATUS_TYPE_ICONS = {
  TODO: "circle",
  IN_PROGRESS: "loader",
  ON_HOLD: "pause",
  DONE: "check",
  CANCELLED: "x",
  NON_TASK: "minus",
  EMPTY: "minus",
};

function getFileFilterOperators(field) {
  if (field === "taskStatus") return TASK_STATUS_FILTER_OPERATORS;
  return FILE_FILTER_OPERATORS;
}

const FILTER_CONJUNCTIONS = [
  { value: "and", label: "满足以下所有条件" },
  { value: "or", label: "满足以下任一条件" },
  { value: "not", label: "均不满足以下条件" },
];

function normalizeFilterPropValue(value) {
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) {
    return value
      .map((item) =>
        item !== null && typeof item === "object"
          ? JSON.stringify(item)
          : String(item)
      )
      .join(" ");
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

let filterTabIdSeq = 0;

function createFilterTabId() {
  filterTabIdSeq++;
  return `filter-tab-${Date.now()}-${filterTabIdSeq}`;
}

function createEmptyFilterTree() {
  return {
    type: "group",
    conjunction: "and",
    children: [],
  };
}

function createDefaultProjectFilters() {
  return createEmptyFilterTree();
}

function isFilterConditionComplete(cond) {
  if (!cond || cond.type !== "condition" || !cond.field) return false;
  const op = cond.operator || "is";
  if (op === "isEmpty" || op === "isNotEmpty") return true;
  if (cond.field === "taskStatus") {
    return (
      cond.value !== undefined &&
      cond.value !== null &&
      String(cond.value) !== ""
    );
  }
  return (
    cond.value !== undefined &&
    cond.value !== null &&
    String(cond.value).trim() !== ""
  );
}

function countActiveFilterConditions(node) {
  if (!node) return 0;
  if (node.type === "condition") {
    return isFilterConditionComplete(node) ? 1 : 0;
  }
  let count = 0;
  for (const child of node.children || []) {
    count += countActiveFilterConditions(child);
  }
  return count;
}

function evaluateFileFilterCondition(props, condition) {
  if (!condition || !condition.field) return null;
  let actualValue;
  if (condition.field.startsWith("note.")) {
    const propName = condition.field.slice(5);
    actualValue =
      props.noteProps &&
      Object.prototype.hasOwnProperty.call(props.noteProps, propName)
        ? props.noteProps[propName]
        : "";
  } else {
    actualValue = props[condition.field];
    if (actualValue === undefined) return null;
  }
  const op = condition.operator || "is";
  const value =
    condition.value === undefined || condition.value === null
      ? ""
      : String(condition.value);
  if (condition.field === "taskStatus") {
    if (value === "") return null;
    const statusSet =
      actualValue instanceof Set
        ? actualValue
        : new Set(Array.isArray(actualValue) ? actualValue : []);
    const has = statusSet.has(value);
    return op === "notContains" ? !has : has;
  }
  const actual = String(actualValue || "");
  if (op === "isEmpty") return actual.trim() === "";
  if (op === "isNotEmpty") return actual.trim() !== "";
  if (value.trim() === "") return null;
  const a = actual.toLowerCase();
  const v = value.toLowerCase();
  switch (op) {
    case "is":
      return a === v;
    case "isNot":
      return a !== v;
    case "startsWith":
      return a.startsWith(v);
    case "endsWith":
      return a.endsWith(v);
    case "contains":
      return a.includes(v);
    case "notContains":
      return !a.includes(v);
    default:
      return null;
  }
}

function evaluateFileFilterNode(props, node) {
  if (!node) return null;
  if (node.type === "condition") {
    return evaluateFileFilterCondition(props, node);
  }
  const results = [];
  for (const child of node.children || []) {
    const result = evaluateFileFilterNode(props, child);
    if (result !== null) results.push(result);
  }
  if (!results.length) return null;
  if (node.conjunction === "or") return results.some(Boolean);
  if (node.conjunction === "not") return !results.some(Boolean);
  return results.every(Boolean);
}

// Tasks 插件任务行的元数据符号顺序
const META_ORDER = [
  "🔺",
  "⏫",
  "🔼",
  "🔽",
  "⏬",
  "🔁",
  "🏁",
  "➕",
  "🛫",
  "⏳",
  "📅",
  "❌",
  "✅",
  "🆔",
  "⛔",
];

const PRIORITY_RE = /[ \t]*(?:🔺|⏫|🔼|🔽|⏬)(?:️)?/g;
const DUE_RE = /[ \t]*📅[ \t]*\d{4}-\d{2}-\d{2}/g;
const SCHEDULED_RE = /[ \t]*⏳[ \t]*\d{4}-\d{2}-\d{2}/g;
const DONE_RE = /[ \t]*✅[ \t]*\d{4}-\d{2}-\d{2}/g;
const CANCELLED_RE = /[ \t]*❌[ \t]*\d{4}-\d{2}-\d{2}/g;
const STATUS_PREFIX_RE = /^(\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s*\[)(.)(\])/;

function localizeStatusName(name, symbol, type) {
  if (name && TASKS_STATUS_NAME_ZH[name]) return TASKS_STATUS_NAME_ZH[name];
  if (name && name !== "Unknown") return name;
  if (type && STATUS_TYPE_LABELS[type]) return STATUS_TYPE_LABELS[type];
  if (symbol === " ") return "未完成";
  return symbol || "未知";
}

function locateTaskLine(lines, task, allowFuzzy) {
  const idStr = task && task.id ? String(task.id).trim() : "";
  if (idStr) {
    let pattern = null;
    try {
      const escaped = idStr.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );
      pattern = new RegExp("🆔\\s*" + escaped + "(?![\\w-])");
    } catch {
      pattern = null;
    }
    if (pattern) {
      const byId = lines.findIndex((line) => pattern.test(line));
      if (byId >= 0) return byId;
    }
  }
  if (
    typeof task.lineNumber === "number" &&
    task.lineNumber >= 0 &&
    task.lineNumber < lines.length &&
    lines[task.lineNumber] === task.originalMarkdown
  ) {
    return task.lineNumber;
  }
  const candidates = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] === task.originalMarkdown) candidates.push(i);
  }
  if (candidates.length === 1) return candidates[0];
  if (candidates.length > 1 && typeof task.lineNumber === "number") {
    candidates.sort(
      (a, b) =>
        Math.abs(a - task.lineNumber) -
        Math.abs(b - task.lineNumber)
    );
    return candidates[0];
  }
  if (
    allowFuzzy &&
    task.description &&
    typeof task.lineNumber === "number"
  ) {
    const desc = task.description;
    const taskLineRe = /^\s*(?:[-*+]|\d+[.)])\s*\[.\]/;
    const fuzzyCandidates = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!taskLineRe.test(line)) continue;
      if (line.includes(desc)) fuzzyCandidates.push(i);
    }
    if (fuzzyCandidates.length) {
      fuzzyCandidates.sort(
        (a, b) =>
          Math.abs(a - task.lineNumber) -
          Math.abs(b - task.lineNumber)
      );
      return fuzzyCandidates[0];
    }
  }
  return -1;
}

function stripTrailingSpaces(line) {
  return line.replace(/[ \t]+$/g, "");
}

// 按 Tasks 元数据顺序把新 token 插入合适位置
function insertMetaToken(line, token, tokenSymbol) {
  const rank = META_ORDER.indexOf(tokenSymbol);
  let insertIndex = -1;
  for (let i = rank + 1; i < META_ORDER.length; i++) {
    const idx = line.indexOf(META_ORDER[i]);
    if (idx !== -1 && (insertIndex === -1 || idx < insertIndex)) {
      insertIndex = idx;
    }
  }
  if (insertIndex === -1) {
    const blockLinkMatch = line.match(/[ \t]+\^[A-Za-z0-9-]+[ \t]*$/);
    if (blockLinkMatch) insertIndex = blockLinkMatch.index;
  }
  if (insertIndex === -1) {
    return `${stripTrailingSpaces(line)} ${token}`;
  }
  const before = stripTrailingSpaces(line.slice(0, insertIndex));
  const after = line.slice(insertIndex).replace(/^[ \t]+/, "");
  return `${before} ${token} ${after}`;
}

function applyStatusChange(line, symbol, statusType) {
  const m = line.match(STATUS_PREFIX_RE);
  if (!m) return line;
  const oldSymbol = m[2];
  if (oldSymbol === symbol) return line;

  let result = line.replace(
    STATUS_PREFIX_RE,
    (match, prefix, old, close) => prefix + symbol + close
  );
  const today = todayString();
  const targetType =
    statusType ||
    (symbol === "x" || symbol === "X"
      ? "DONE"
      : symbol === "-"
      ? "CANCELLED"
      : "TODO");

  if (targetType === "DONE") {
    result = result.replace(DONE_RE, "").replace(CANCELLED_RE, "");
    result = stripTrailingSpaces(result);
    result = insertMetaToken(result, `✅ ${today}`, "✅");
  } else if (targetType === "CANCELLED") {
    result = result.replace(CANCELLED_RE, "").replace(DONE_RE, "");
    result = stripTrailingSpaces(result);
    result = insertMetaToken(result, `❌ ${today}`, "❌");
  } else {
    result = result.replace(DONE_RE, "").replace(CANCELLED_RE, "");
    result = stripTrailingSpaces(result);
  }
  return result;
}

function applyPriorityChange(line, priority) {
  let result = line.replace(PRIORITY_RE, "");
  result = stripTrailingSpaces(result);
  const symbol = PRIORITY_SYMBOLS[priority];
  if (symbol) {
    result = insertMetaToken(result, symbol, symbol);
  }
  return result;
}

function applyDateChange(line, symbol, dateStr) {
  const re = symbol === "📅" ? DUE_RE : SCHEDULED_RE;
  let result = line.replace(re, "");
  result = stripTrailingSpaces(result);
  if (dateStr) {
    result = insertMetaToken(result, `${symbol} ${dateStr}`, symbol);
  }
  return result;
}

function getIndentWidth(line) {
  const match = (line || "").match(/^[ \t]*/);
  let width = 0;
  for (const ch of match ? match[0] : "") {
    width += ch === "\t" ? 4 : 1;
  }
  return width;
}

function getTaskKey(task) {
  return task.id || `${task.path}:${task.lineNumber}:${task.description || ""}`;
}

// 按文件内行号和缩进构建任务-子任务树
function buildTaskForest(tasks) {
  const byPath = new Map();
  for (const task of tasks) {
    if (!byPath.has(task.path)) byPath.set(task.path, []);
    byPath.get(task.path).push(task);
  }
  const roots = [];
  const sortedPaths = [...byPath.keys()].sort((a, b) =>
    a.localeCompare(b, "zh")
  );
  for (const path of sortedPaths) {
    const list = byPath
      .get(path)
      .sort((a, b) => a.lineNumber - b.lineNumber);
    const stack = [];
    for (const task of list) {
      const indent = getIndentWidth(task.originalMarkdown);
      while (stack.length && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      const node = {
        task,
        indent,
        parent: stack[stack.length - 1] || null,
        children: [],
      };
      if (node.parent) node.parent.children.push(node);
      else roots.push(node);
      stack.push(node);
    }
  }
  return roots;
}

function compareLocale(a, b) {
  return String(a || "").localeCompare(String(b || ""), "zh", {
    numeric: true,
    sensitivity: "base",
  });
}

function getTaskGroupInfo(task, groupBy) {
  switch (groupBy) {
    case "project": {
      const path = task.path || "";
      return {
        key: `project:${path}`,
        label: basename(path) || "(未知项目)",
        title: path,
        sortKey: path,
      };
    }
    case "priority": {
      const p = task.priority || "3";
      return {
        key: `priority:${p}`,
        label: PRIORITY_GROUP_LABELS[p] || "无优先级",
        title: "优先级",
        sortKey: PRIORITY_ORDER[p] ?? 3,
      };
    }
    case "status": {
      const status = task.status || {};
      const type = status.type || "TODO";
      const symbol = status.symbol != null ? status.symbol : " ";
      const label = localizeStatusName(status.name, symbol, type);
      return {
        key: `status:${symbol}:${type}`,
        label,
        title: `${label} [${symbol}]`,
        sortKey: STATUS_ORDER[type] ?? 99,
      };
    }
    case "due": {
      const date = formatDate(task.due) || "";
      return {
        key: `due:${date || "none"}`,
        label: date ? `📅 ${date}` : "无截止时间",
        title: "截止时间",
        sortKey: date,
      };
    }
    case "scheduled": {
      const date = formatDate(task.scheduled) || "";
      return {
        key: `scheduled:${date || "none"}`,
        label: date ? `⏳ ${date}` : "无计划时间",
        title: "计划时间",
        sortKey: date,
      };
    }
    case "name": {
      const name = (task.description || "").trim();
      const first = name ? name.charAt(0).toUpperCase() : "#";
      return {
        key: `name:${first}`,
        label: first,
        title: "名称首字符",
        sortKey: first,
      };
    }
    default:
      return { key: "all", label: "", title: "", sortKey: "" };
  }
}

function getTaskSortKey(task, sortBy) {
  switch (sortBy) {
    case "project":
      return task.path || "";
    case "priority":
      return PRIORITY_ORDER[task.priority || "3"] ?? 3;
    case "status":
      return (
        STATUS_ORDER[(task.status && task.status.type) || "TODO"] ?? 99
      );
    case "due":
      return formatDate(task.due) || "";
    case "scheduled":
      return formatDate(task.scheduled) || "";
    case "name":
      return (task.description || "").trim();
    default:
      return "";
  }
}

function compareTaskNodes(sortBy, sortDir) {
  const mul = sortDir === "desc" ? -1 : 1;
  return (a, b) => {
    const av = getTaskSortKey(a.task, sortBy);
    const bv = getTaskSortKey(b.task, sortBy);
    const aEmpty = av === "";
    const bEmpty = bv === "";
    let cmp = 0;
    if (aEmpty && bEmpty) cmp = 0;
    else if (aEmpty) cmp = 1;
    else if (bEmpty) cmp = -1;
    else if (typeof av === "number" && typeof bv === "number") {
      cmp = (av - bv) * mul;
    } else {
      cmp = compareLocale(av, bv) * mul;
    }
    if (cmp !== 0) return cmp;
    const pathCmp = compareLocale(a.task.path, b.task.path);
    if (pathCmp !== 0) return pathCmp;
    return a.task.lineNumber - b.task.lineNumber;
  };
}

function sortTaskForest(nodes, compareFn) {
  nodes.sort(compareFn);
  for (const node of nodes) {
    if (node.children && node.children.length) {
      sortTaskForest(node.children, compareFn);
    }
  }
}

function compareGroups(a, b, sortDir) {
  const mul = sortDir === "desc" ? -1 : 1;
  const aEmpty =
    a.sortKey === "" ||
    a.sortKey === null ||
    a.sortKey === undefined;
  const bEmpty =
    b.sortKey === "" ||
    b.sortKey === null ||
    b.sortKey === undefined;
  if (aEmpty && bEmpty) return compareLocale(a.label, b.label);
  if (aEmpty) return 1;
  if (bEmpty) return -1;
  let cmp;
  if (
    typeof a.sortKey === "number" &&
    typeof b.sortKey === "number"
  ) {
    cmp = (a.sortKey - b.sortKey) * mul;
  } else {
    cmp = compareLocale(a.sortKey, b.sortKey) * mul;
  }
  if (cmp !== 0) return cmp;
  return compareLocale(a.label, b.label);
}

function buildTaskGroups(tasks, groupBy, sortBy, sortDir) {
  const isNone = !groupBy || groupBy === "none";
  const map = new Map();
  for (const task of tasks) {
    const info = isNone
      ? { key: "all", label: "", title: "", sortKey: "" }
      : getTaskGroupInfo(task, groupBy);
    if (!map.has(info.key)) {
      map.set(info.key, { ...info, tasks: [] });
    }
    map.get(info.key).tasks.push(task);
  }
  const groups = [...map.values()];
  if (!isNone) {
    groups.sort((a, b) => compareGroups(a, b, sortDir));
  }
  for (const group of groups) {
    group.forest = buildTaskForest(group.tasks);
    if (sortBy && sortBy !== "default") {
      sortTaskForest(group.forest, compareTaskNodes(sortBy, sortDir));
    }
  }
  return groups;
}

// 获取任务行后的缩进块（子任务 + 详情），返回结束行下标（不含）
function getTaskBlockEnd(lines, startIndex) {
  const baseIndent = getIndentWidth(lines[startIndex]);
  let end = startIndex + 1;
  let lastIncluded = startIndex;
  while (end < lines.length) {
    const line = lines[end];
    if (line.trim() === "") {
      end++;
      continue;
    }
    if (getIndentWidth(line) > baseIndent) {
      lastIncluded = end;
      end++;
      continue;
    }
    break;
  }
  return lastIncluded + 1;
}

// 把移动的块整体去掉基础缩进，避免子任务移动到新文件后仍挂在别的列表下
function dedentBlock(blockLines) {
  if (!blockLines.length) return blockLines;
  const baseMatch = (blockLines[0] || "").match(/^[ \t]*/);
  const baseIndent = baseMatch ? baseMatch[0] : "";
  if (!baseIndent) return blockLines;
  return blockLines.map((line) => {
    if (line.trim() === "") return line;
    if (line.startsWith(baseIndent)) {
      return line.slice(baseIndent.length);
    }
    let i = 0;
    while (i < baseIndent.length && i < line.length) {
      const ch = line[i];
      if (ch !== " " && ch !== "\t") break;
      i++;
    }
    return line.slice(i);
  });
}

function getLeadingWhitespace(line) {
  const match = (line || "").match(/^[ \t]*/);
  return match ? match[0] : "";
}

function detectIndentUnit(lines) {
  for (const line of lines) {
    if (line.startsWith("\t")) return "\t";
  }
  let minSpaces = 0;
  for (const line of lines) {
    const match = line.match(/^( +)/);
    if (match && match[1].length > 0) {
      if (!minSpaces || match[1].length < minSpaces) {
        minSpaces = match[1].length;
      }
    }
  }
  if (minSpaces > 0) return " ".repeat(minSpaces);
  return "\t";
}

function indentBlockAsChild(blockLines, childIndent) {
  return dedentBlock(blockLines).map((line) =>
    line.trim() === "" ? line : childIndent + line
  );
}

function basename(path) {
  const parts = path.split("/");
  return parts[parts.length - 1].replace(/\.md$/i, "");
}

function dirname(path) {
  const idx = path.lastIndexOf("/");
  return idx === -1 ? "" : path.slice(0, idx);
}

function formatDate(date) {
  if (!date) return null;
  if (typeof date.format === "function") {
    const s = date.format("YYYY-MM-DD");
    return s || null;
  }
  if (date._date) {
    const m = window.moment ? window.moment(date._date) : null;
    return m ? m.format("YYYY-MM-DD") : String(date._date);
  }
  return String(date);
}

function todayString() {
  if (window.moment) return window.moment().format("YYYY-MM-DD");
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function dateToYmd(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}`;
}

function addDaysToYmd(dateStr, days) {
  const date = new Date(`${dateStr}T00:00:00`);
  date.setDate(date.getDate() + days);
  return dateToYmd(date);
}

function tomorrowString() {
  if (window.moment) return window.moment().add(1, "day").format("YYYY-MM-DD");
  return null;
}

// 与每日笔记一致：计划今天（scheduled on today）或今日到期/已逾期（due before tomorrow）
function isTodayTask(task) {
  const today = todayString();
  const tomorrow = tomorrowString();
  const scheduled = formatDate(task.scheduled);
  const due = formatDate(task.due);
  const scheduledToday = scheduled === today;
  const dueBeforeTomorrow =
    !!due && (tomorrow ? due < tomorrow : due <= today);
  return scheduledToday || dueBeforeTomorrow;
}

class TasksDashboardView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.searchText = "";
    this.scope = "all"; // "all" | "today" | "file"
    this.selectedPath = null;
    this.projectCollapsed = false;
    this.collapsedTasks = new Set();
    this.bodyEl = null;
    this.searchInput = null;
    this.ctxMenu = null;
    this.ctxCleanup = null;
    this.ctxMenuSeq = 0;
    this.selectedTaskKeys = new Set();
    this.selectionAnchorKey = null;
    this.taskByKey = new Map();
    this.projectBoardOpen = false;
    this.projectBoardChild = null;
    this.addBtn = null;
    this.addPopover = null;
    this.filterPanel = null;
    this.timelineScrollAnchor = null;
    this.activeTimelineDragCleanup = null;
    this.timelineDragActive = false;
    this.pendingTimelineRender = false;
    this.listPopover = null;
    this.groupBy = (plugin.settings && plugin.settings.groupBy) || "none";
    this.sortBy = (plugin.settings && plugin.settings.sortBy) || "default";
    this.sortDir = (plugin.settings && plugin.settings.sortDir) || "asc";
    this.collapsedDetailGroups = new Set();
    this.groupSelect = null;
    this.sortSelect = null;
    this.sortDirBtn = null;
    this.activeDropdownClose = null;
    this.showCompleted = !!(
      plugin.settings && plugin.settings.showCompleted
    );
    this.completedBtn = null;
    this.viewMode = (plugin.settings && plugin.settings.viewMode) || "list";
    this.calendarDateField =
      (plugin.settings && plugin.settings.calendarDateField) || "due";
    const now = new Date();
    this.calendarMonth = {
      year: now.getFullYear(),
      month: now.getMonth(),
    };
    this.calendarSelectedDate = todayString();
    this.timelineRowHeight = Number(
      plugin.settings && plugin.settings.timelineRowHeight
    ) || 36;
    if (this.timelineRowHeight < 18) this.timelineRowHeight = 18;
    if (this.timelineRowHeight > 80) this.timelineRowHeight = 80;
    this.timelineColorBy =
      (plugin.settings && plugin.settings.timelineColorBy) ||
      "project";
    this.viewSelect = null;
    this.colorSelect = null;
    this.groupWrap = null;
    this.sortWrap = null;
    this.panesSwapped = !!(
      plugin.settings && plugin.settings.panesSwapped
    );
    this.swapBtn = null;
  }

  getViewType() {
    return VIEW_TYPE;
  }

  getDisplayText() {
    return "任务看板";
  }

  getIcon() {
    return CUSTOM_ICON_ID;
  }

  async onOpen() {
    const root = this.contentEl;
    root.empty();
    root.addClass("tasks-dashboard");

    const header = root.createDiv({ cls: "td-header" });

    const searchRow = header.createDiv({ cls: "td-search-row" });
    const addBtn = searchRow.createEl("button", {
      cls: "td-add-btn",
      attr: { "aria-label": "添加任务", title: "添加任务" },
    });
    setIcon(addBtn, "plus");
    addBtn.createSpan({ text: "添加任务" });
    addBtn.addEventListener("click", () => this.openAddTaskModal());
    this.addBtn = addBtn;

    this.searchInput = searchRow.createEl("input", {
      cls: "td-search",
      attr: { type: "search", placeholder: "筛选任务（描述 / 文件 / 标签）…" },
    });
    this.searchInput.value = this.searchText;
    this.searchInput.addEventListener("input", () => {
      this.searchText = this.searchInput.value;
      this.renderBody();
    });

    this.swapBtn = searchRow.createEl("button", {
      cls:
        "td-swap-btn" + (this.panesSwapped ? " is-active" : ""),
      attr: {
        type: "button",
        "aria-pressed": this.panesSwapped ? "true" : "false",
        title: this.panesSwapped
          ? "清单列在右侧，任务列在左侧（点击切换）"
          : "清单列在左侧，任务列在右侧（点击切换）",
      },
    });
    setIcon(this.swapBtn, "arrow-left-right");
    this.swapBtn.addEventListener("click", () => {
      this.panesSwapped = !this.panesSwapped;
      this.plugin.settings.panesSwapped = this.panesSwapped;
      this.updateSwapButton();
      Promise.resolve(this.plugin.saveSettings()).catch(() => {});
      this.renderBody();
    });
    this.updateSwapButton();

    const refreshBtn = searchRow.createEl("button", {
      cls: "td-icon-btn",
      attr: { "aria-label": "刷新", title: "刷新" },
    });
    setIcon(refreshBtn, "refresh-cw");
    refreshBtn.addEventListener("click", () => this.render());

    this.applyViewSettings();

    this.bodyEl = root.createDiv({ cls: "td-body" });
    this.render();
  }

  getContextId() {
    if (this.scope === "today") return "today";
    if (this.scope === "file" && this.selectedPath) {
      return `file:${this.selectedPath}`;
    }
    if (this.scope.startsWith("custom:")) return this.scope;
    return "all";
  }

  applyViewSettings() {
    const contextId = this.getContextId();
    const settings = this.plugin.settings;
    const map = (settings.viewSettingsMap =
      settings.viewSettingsMap && typeof settings.viewSettingsMap === "object"
        ? settings.viewSettingsMap
        : {});
    const stored = map[contextId] || {};
    const globalFallback = map.all || {};
    this.viewMode =
      stored.viewMode ||
      globalFallback.viewMode ||
      settings.viewMode ||
      "list";
    this.groupBy = stored.groupBy || settings.groupBy || "none";
    this.sortBy = stored.sortBy || settings.sortBy || "default";
    this.sortDir = stored.sortDir || settings.sortDir || "asc";
    this.showCompleted =
      stored.showCompleted !== undefined
        ? !!stored.showCompleted
        : globalFallback.showCompleted !== undefined
        ? !!globalFallback.showCompleted
        : !!settings.showCompleted;
    this.calendarDateField =
      stored.calendarDateField ||
      globalFallback.calendarDateField ||
      settings.calendarDateField ||
      "due";
    this.timelineColorBy =
      stored.timelineColorBy ||
      globalFallback.timelineColorBy ||
      settings.timelineColorBy ||
      "project";
    settings.showCompleted = this.showCompleted;
  }

  buildToolbar(parent) {
    const toolbar = parent.createDiv({ cls: "td-toolbar" });
    this.viewSelect = this.createToolbarSelect(
      toolbar,
      "list",
      "视图",
      VIEW_OPTIONS,
      this.viewMode,
      (value) => {
        this.viewMode = value;
        this.clearTaskSelection();
        this.updateToolbarMode();
        this.persistViewOptions();
        this.renderBody();
      }
    );
    this.groupSelect = this.createToolbarSelect(
      toolbar,
      "layers",
      "分组",
      GROUP_OPTIONS,
      this.groupBy,
      (value) => {
        this.groupBy = value;
        this.persistViewOptions();
        this.renderBody();
      }
    );
    this.sortSelect = this.createToolbarSelect(
      toolbar,
      "arrow-up-down",
      "排序",
      SORT_OPTIONS,
      this.sortBy,
      (value) => {
        this.sortBy = value;
        this.updateSortDirButton();
        this.persistViewOptions();
        this.renderBody();
      }
    );
    this.groupWrap = this.groupSelect ? this.groupSelect.wrap : null;
    this.sortWrap = this.sortSelect ? this.sortSelect.wrap : null;
    this.colorSelect = this.createToolbarSelect(
      toolbar,
      "palette",
      "颜色",
      TIMELINE_COLOR_OPTIONS,
      this.timelineColorBy,
      (value) => {
        this.timelineColorBy = value;
        this.persistViewOptions();
        this.renderBody();
      }
    );
    this.sortDirBtn = toolbar.createEl("button", {
      cls: "td-sort-dir",
      attr: { type: "button" },
    });
    this.sortDirBtn.addEventListener("click", () => {
      this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
      this.updateSortDirButton();
      this.persistViewOptions();
      this.renderBody();
    });
    this.updateSortDirButton();

    this.completedBtn = toolbar.createEl("button", {
      cls:
        "td-completed-toggle" +
        (this.showCompleted ? " is-active" : ""),
      attr: {
        type: "button",
        "aria-pressed": this.showCompleted ? "true" : "false",
        title: this.showCompleted
          ? "隐藏已完成与已取消"
          : "显示已完成与已取消",
      },
    });
    setIcon(this.completedBtn, "check");
    this.completedBtn.createSpan({ text: "显示已完成" });
    this.completedBtn.addEventListener("click", () => {
      this.showCompleted = !this.showCompleted;
      this.completedBtn.classList.toggle(
        "is-active",
        this.showCompleted
      );
      this.completedBtn.setAttribute(
        "aria-pressed",
        this.showCompleted ? "true" : "false"
      );
      this.completedBtn.title = this.showCompleted
        ? "隐藏已完成与已取消"
        : "显示已完成与已取消";
      this.persistViewOptions();
      this.renderBody();
    });

    this.updateToolbarMode();
  }

  createToolbarSelect(parent, iconName, label, options, value, onChange) {
    const wrap = parent.createDiv({ cls: "td-select-wrap" });
    const trigger = wrap.createEl("button", {
      cls: "td-select-trigger",
      attr: {
        type: "button",
        "aria-haspopup": "listbox",
        "aria-expanded": "false",
        title: label,
      },
    });
    const icon = trigger.createSpan({ cls: "td-select-icon" });
    setIcon(icon, iconName);
    const valueEl = trigger.createSpan({ cls: "td-select-value" });
    const chevron = trigger.createSpan({ cls: "td-select-chevron" });
    setIcon(chevron, "chevron-down");

    let currentValue = value;
    const optionMap = new Map(options.map((o) => [o.value, o]));
    const updateDisplay = () => {
      const opt = optionMap.get(currentValue) || options[0];
      valueEl.setText(`${label}：${opt ? opt.label : currentValue}`);
    };
    updateDisplay();

    let menu = null;
    let cleanup = null;

    const closeMenu = () => {
      if (cleanup) {
        cleanup();
        cleanup = null;
      }
      if (menu) {
        menu.remove();
        menu = null;
      }
      trigger.setAttribute("aria-expanded", "false");
      wrap.removeClass("is-open");
      if (this.activeDropdownClose === closeMenu) {
        this.activeDropdownClose = null;
      }
    };

    const openMenu = () => {
      if (this.activeDropdownClose) this.activeDropdownClose();
      const m = document.body.createDiv({ cls: "td-dropdown-menu" });
      menu = m;
      wrap.addClass("is-open");
      trigger.setAttribute("aria-expanded", "true");
      m.style.visibility = "hidden";

      for (const opt of options) {
        const active = opt.value === currentValue;
        const item = m.createEl("button", {
          cls: "td-dropdown-item" + (active ? " is-active" : ""),
          attr: {
            type: "button",
            role: "option",
            "aria-selected": active ? "true" : "false",
          },
        });
        const itemIcon = item.createSpan({
          cls: "td-dropdown-item-icon",
        });
        if (opt.icon) setIcon(itemIcon, opt.icon);
        item.createSpan({
          cls: "td-dropdown-label",
          text: opt.label,
        });
        const check = item.createSpan({ cls: "td-dropdown-check" });
        if (active) setIcon(check, "check");
        item.addEventListener("click", () => {
          currentValue = opt.value;
          updateDisplay();
          closeMenu();
          onChange(opt.value);
        });
      }

      // 定位在触发器下方（或上方）
      const rect = trigger.getBoundingClientRect();
      const menuWidth = Math.max(150, Math.min(240, rect.width));
      m.style.width = `${menuWidth}px`;
      const mrect = m.getBoundingClientRect();
      const margin = 8;
      let left = rect.left;
      if (left + mrect.width > window.innerWidth - margin) {
        left = window.innerWidth - mrect.width - margin;
      }
      if (left < margin) left = margin;
      let top = rect.bottom + 4;
      if (top + mrect.height > window.innerHeight - margin) {
        const above = rect.top - mrect.height - 4;
        top =
          above >= margin
            ? above
            : Math.max(
                margin,
                window.innerHeight - mrect.height - margin
              );
      }
      m.style.left = `${left}px`;
      m.style.top = `${top}px`;
      m.style.visibility = "";

      const onPointerDown = (e) => {
        if (
          menu &&
          !menu.contains(e.target) &&
          !trigger.contains(e.target)
        ) {
          closeMenu();
        }
      };
      const onKeyDown = (e) => {
        if (e.key === "Escape") {
          closeMenu();
          trigger.focus();
        }
      };
      const onResize = () => closeMenu();
      window.addEventListener("pointerdown", onPointerDown, true);
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("resize", onResize);
      cleanup = () => {
        window.removeEventListener("pointerdown", onPointerDown, true);
        window.removeEventListener("keydown", onKeyDown, true);
        window.removeEventListener("resize", onResize);
      };
      this.activeDropdownClose = closeMenu;
    };

    trigger.addEventListener("click", () => {
      if (menu) closeMenu();
      else openMenu();
    });

    return { trigger, close: closeMenu, wrap };
  }

  updateSwapButton() {
    if (!this.swapBtn) return;
    this.swapBtn.classList.toggle("is-active", this.panesSwapped);
    this.swapBtn.setAttribute(
      "aria-pressed",
      this.panesSwapped ? "true" : "false"
    );
    this.swapBtn.title = this.panesSwapped
      ? "清单列在右侧，任务列在左侧（点击切换）"
      : "清单列在左侧，任务列在右侧（点击切换）";
  }

  updateToolbarMode() {
    const timeline = this.viewMode === "timeline";
    const show = (el) => {
      if (el) el.style.display = "";
    };
    const hide = (el) => {
      if (el) el.style.display = "none";
    };
    if (timeline) {
      hide(this.groupWrap);
      hide(this.sortWrap);
      hide(this.sortDirBtn);
      show(this.colorSelect ? this.colorSelect.wrap : null);
    } else {
      show(this.groupWrap);
      show(this.sortWrap);
      show(this.sortDirBtn);
      hide(this.colorSelect ? this.colorSelect.wrap : null);
    }
  }

  async onClose() {
    this.closeContextMenu();
    this.destroyProjectBoard();
    if (this.activeTimelineDragCleanup) {
      this.activeTimelineDragCleanup();
    }
    if (this.activeDropdownClose) {
      this.activeDropdownClose();
      this.activeDropdownClose = null;
    }
    if (this.addPopover) {
      this.addPopover.close();
      this.addPopover = null;
    }
    if (this.filterPanel) {
      this.filterPanel.close();
      this.filterPanel = null;
    }
    this.contentEl.empty();
  }

  async render() {
    this.renderBody();
  }

  renderBody() {
    if (!this.bodyEl) return;
    this.closeContextMenu();
    if (this.activeDropdownClose) {
      this.activeDropdownClose();
      this.activeDropdownClose = null;
    }
    if (this.timelineDragActive) {
      this.pendingTimelineRender = true;
      return;
    }
    const body = this.bodyEl;
    this.destroyProjectBoard();
    body.empty();

    let allTasks;
    try {
      allTasks = this.plugin.queryTasks();
    } catch (err) {
      body.createDiv({
        cls: "td-error",
        text: `无法获取任务：${err && err.message ? err.message : String(err)}`,
      });
      return;
    }

    const projectFiles = this.plugin
      .getProjectFiles()
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path, "zh"));
    const projectPaths = projectFiles.map((f) => f.path);
    const projectPathSet = new Set(projectPaths);

    const keyword = this.searchText.trim().toLowerCase();
    const tasks = allTasks
      .filter((t) => projectPathSet.has(t.path))
      .filter((t) => {
        if (!keyword) return true;
        const haystack = [
          t.description || "",
          t.path || "",
          ...(t.tags || []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(keyword);
      });

    const groups = new Map();
    for (const task of tasks) {
      if (!groups.has(task.path)) groups.set(task.path, []);
      groups.get(task.path).push(task);
    }

    if (
      this.scope === "file" &&
      (!this.selectedPath || !projectPathSet.has(this.selectedPath))
    ) {
      this.scope = "all";
      this.selectedPath = null;
    }

    const customLists = Array.isArray(this.plugin.settings.customLists)
      ? this.plugin.settings.customLists
      : [];
    if (this.scope.startsWith("custom:")) {
      const activeId = this.scope.slice("custom:".length);
      if (!customLists.some((l) => l.id === activeId)) {
        this.scope = "all";
      }
    }
    const customListTaskMap = new Map();
    for (const list of customLists) {
      const listTasks = this.plugin
        .getCustomListTasks(list)
        .filter((t) => projectPathSet.has(t.path));
      customListTaskMap.set(list.id, listTasks);
    }

    const todayTasks = tasks.filter(isTodayTask);
    const today = todayString();
    const columns = body.createDiv({
      cls:
        "td-columns has-detail" +
        (this.panesSwapped ? " is-swapped" : ""),
    });

    const filePane = columns.createDiv({ cls: "td-file-pane" });

    const nav = filePane.createDiv({ cls: "td-nav" });
    this.renderScopeItem(nav, "all", "所有", "inbox", tasks.length);
    this.renderScopeItem(
      nav,
      "today",
      "今天",
      "calendar",
      todayTasks.length
    );

    this.renderCustomListsSection(filePane, customLists, customListTaskMap);

    this.renderProjectBoardEntry(filePane);

    this.renderProjectSection(filePane, projectPaths, groups);

    this.taskByKey = new Map();
    const detailPane = columns.createDiv({ cls: "td-detail-pane" });
    if (this.projectBoardOpen) {
      detailPane.addClass("is-project-board");
      this.renderProjectBoard(detailPane);
      this.pruneTaskSelection();
      return;
    }
    if (this.viewMode === "timeline") {
      detailPane.addClass("is-timeline");
    }
    this.buildToolbar(detailPane);
    let contextTasks;
    let emptyText;
    let showFile = true;
    if (this.scope === "all") {
      contextTasks = tasks;
      emptyText = keyword
        ? "没有匹配的任务"
        : "🎉 没有未完成的任务";
      showFile = true;
    } else if (this.scope === "today") {
      contextTasks = todayTasks;
      emptyText = keyword
        ? "没有匹配的任务"
        : "🎉 今天没有待办任务";
      showFile = true;
    } else if (this.scope.startsWith("custom:")) {
      const activeId = this.scope.slice("custom:".length);
      const list = customLists.find((l) => l.id === activeId);
      contextTasks = list
        ? customListTaskMap.get(list.id) || []
        : [];
      contextTasks = contextTasks.filter((t) => {
        if (!keyword) return true;
        const haystack = [
          t.description || "",
          t.path || "",
          ...(t.tags || []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(keyword);
      });
      emptyText = keyword
        ? "没有匹配的任务"
        : "🎉 清单中没有任务";
      showFile = true;
    } else {
      const path = this.selectedPath;
      contextTasks = groups.get(path) || [];
      emptyText = keyword ? "没有匹配的任务" : "该文件暂无任务";
      showFile = false;
    }

    if (this.viewMode === "calendar") {
      this.renderCalendarView(detailPane, contextTasks, today, showFile);
    } else if (this.viewMode === "timeline") {
      this.renderTimelineView(detailPane, contextTasks, today, showFile);
    } else {
      this.renderDetailPane(detailPane, {
        tasks: contextTasks,
        today,
        showFile,
        emptyText,
      });
    }
    this.pruneTaskSelection();
  }

  renderScopeItem(parent, scope, label, iconName, count) {
    const item = parent.createDiv({
      cls: "td-scope-item" + (this.scope === scope ? " is-active" : ""),
    });
    item.addEventListener("click", () => {
      this.scope = scope;
      if (scope !== "file") this.selectedPath = null;
      this.projectBoardOpen = false;
      this.clearTaskSelection();
      this.applyViewSettings();
      this.renderBody();
    });
    const icon = item.createSpan({ cls: "td-scope-icon" });
    setIcon(icon, iconName);
    item.createSpan({ cls: "td-scope-label", text: label });
    item.createSpan({ cls: "td-group-count", text: String(count) });
  }

  renderCustomListsSection(parent, customLists, customListTaskMap) {
    if (customLists.length) {
      parent.createDiv({ cls: "td-nav-divider" });
    }
    for (const list of customLists) {
      const scope = `custom:${list.id}`;
      const count = (customListTaskMap.get(list.id) || []).length;
      const item = parent.createDiv({
        cls:
          "td-scope-item td-custom-item" +
          (this.scope === scope ? " is-active" : ""),
      });
      item.addEventListener("click", () => {
        this.scope = scope;
        this.selectedPath = null;
        this.projectBoardOpen = false;
        this.clearTaskSelection();
        this.applyViewSettings();
        this.renderBody();
      });
      item.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.toggleCustomListPanel(item, list);
      });
      const icon = item.createSpan({ cls: "td-scope-icon" });
      setIcon(icon, list.icon || "inbox");
      item.createSpan({ cls: "td-scope-label", text: list.name });
      item.createSpan({
        cls: "td-group-count",
        text: String(count),
      });
    }

    const addBtn = parent.createEl("button", {
      cls: "td-add-list-btn",
      attr: {
        type: "button",
        "aria-label": "新建自定义清单",
        title: "新建自定义清单",
      },
    });
    setIcon(addBtn, "plus");
    addBtn.createSpan({ text: "新建清单" });
    addBtn.addEventListener("click", () =>
      this.toggleCustomListPanel(addBtn)
    );
  }

  async toggleCustomListPanel(anchor, existingList) {
    if (this.listPopover) {
      this.listPopover.close();
      return;
    }
    try {
      await this.plugin.getStatusOptions();
    } catch {
      // 无法读取 Tasks 状态时使用内置默认状态
    }
    if (this.listPopover) return;
    this.listPopover = new CustomListPopover(
      this.app,
      this,
      anchor,
      () => {
        this.listPopover = null;
      },
      existingList || null
    );
    this.listPopover.open();
  }

  renderProjectBoardEntry(parent) {
    const wrap = parent.createDiv({ cls: "td-project-board-entry" });
    const btn = wrap.createEl("button", {
      cls:
        "td-project-board-entry-btn" +
        (this.projectBoardOpen ? " is-active" : ""),
      attr: {
        type: "button",
        "aria-pressed": this.projectBoardOpen ? "true" : "false",
        title: this.projectBoardOpen
          ? "返回任务列表"
          : "在任务列表区域打开原生 Base 项目看板",
      },
    });
    const icon = btn.createSpan({ cls: "td-scope-icon" });
    setIcon(icon, "kanban");
    btn.createSpan({ cls: "td-scope-label", text: "项目看板" });
    btn.addEventListener("click", () => this.toggleProjectBoard());

    const openBtn = wrap.createEl("button", {
      cls: "td-project-board-open",
      attr: {
        type: "button",
        "aria-label": "打开 Base 文件",
        title: "打开 Base 文件",
      },
    });
    setIcon(openBtn, "external-link");
    openBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.openProjectBoardBaseFile();
    });
  }

  async openProjectBoardBaseFile() {
    try {
      await this.plugin.syncProjectBoardBase(true);
    } catch (err) {
      new Notice(
        `同步项目看板 Base 失败：${
          err && err.message ? err.message : String(err)
        }`
      );
    }
    const basePath = this.plugin.getProjectBoardBasePath();
    const file = this.app.vault.getAbstractFileByPath(basePath);
    if (!(file instanceof TFile)) {
      new Notice(`未找到项目看板 Base 文件：${basePath}`);
      return;
    }
    await this.app.workspace.getLeaf(false).openFile(file, { active: true });
  }

  renderProjectSection(parent, projectPaths, groups) {
    const section = parent.createDiv({
      cls: "td-section" + (this.projectCollapsed ? "" : " is-open"),
    });
    const header = section.createDiv({ cls: "td-section-header" });
    const chevron = header.createSpan({ cls: "td-section-chevron" });
    setIcon(chevron, "chevron-right");
    header.createSpan({ cls: "td-section-label", text: "项目" });
    header.createSpan({
      cls: "td-group-count",
      text: String(projectPaths.length),
    });
    const activeFilters = countActiveFilterConditions(
      this.plugin.getActiveProjectFilters()
    );
    const filterBtn = header.createEl("button", {
      cls:
        "td-project-filter-btn" + (activeFilters > 0 ? " is-active" : ""),
      attr: {
        type: "button",
        "aria-label": "筛选项目",
        title:
          activeFilters > 0
            ? `筛选项目（${activeFilters} 条条件）`
            : "筛选项目",
      },
    });
    setIcon(filterBtn, "filter");
    filterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.toggleProjectFilterPanel(filterBtn);
    });
    header.addEventListener("click", () => {
      this.projectCollapsed = !this.projectCollapsed;
      this.renderBody();
    });

    if (this.projectCollapsed) return;

    const items = section.createDiv({ cls: "td-section-items" });
    for (const path of projectPaths) {
      this.renderFileItem(items, path, groups.get(path) || []);
    }
  }

  renderFileItem(parent, path, tasks) {
    const active = this.scope === "file" && this.selectedPath === path;
    const item = parent.createDiv({
      cls: "td-file-item" + (active ? " is-active" : ""),
    });
    item.addEventListener("click", () => {
      this.scope = "file";
      this.selectedPath = path;
      this.projectBoardOpen = false;
      this.clearTaskSelection();
      this.applyViewSettings();
      this.renderBody();
    });
    item.addEventListener("dragenter", (ev) => {
      if (!this.isTaskDrag(ev)) return;
      ev.preventDefault();
      item.addClass("is-drop-target");
    });
    item.addEventListener("dragover", (ev) => {
      if (!this.isTaskDrag(ev)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = "move";
      item.addClass("is-drop-target");
    });
    item.addEventListener("dragleave", (ev) => {
      if (!item.contains(ev.relatedTarget)) {
        item.removeClass("is-drop-target");
      }
    });
    item.addEventListener("drop", async (ev) => {
      ev.preventDefault();
      item.removeClass("is-drop-target");
      const raw =
        ev.dataTransfer &&
        ev.dataTransfer.getData("application/x-tasks-dashboard-task");
      if (!raw) return;
      let task;
      try {
        task = JSON.parse(raw);
      } catch {
        return;
      }
      await this.moveTaskToFile(task, path);
    });

    const icon = item.createSpan({ cls: "td-file-icon" });
    setIcon(icon, "file-text");

    const info = item.createDiv({ cls: "td-file-info" });
    info.createSpan({ cls: "td-group-name", text: basename(path) });
    const dir = dirname(path);
    if (dir) {
      info.createSpan({ cls: "td-group-path", text: dir });
    }

    item.createSpan({ cls: "td-group-count", text: String(tasks.length) });

    const openBtn = item.createEl("button", {
      cls: "td-open-file",
      attr: { "aria-label": "打开文件", title: "打开文件" },
    });
    setIcon(openBtn, "external-link");
    openBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.openFileAt(path, 0);
    });
  }

  renderCalendarView(parent, tasks, today, showFile) {
    const dateField =
      this.calendarDateField === "scheduled" ? "scheduled" : "due";
    const counts = new Map();
    let maxCount = 0;
    for (const task of tasks) {
      const date = formatDate(
        dateField === "due" ? task.due : task.scheduled
      );
      if (!date) continue;
      const next = (counts.get(date) || 0) + 1;
      counts.set(date, next);
      if (next > maxCount) maxCount = next;
    }

    const { year, month } = this.calendarMonth;
    const calendar = parent.createDiv({ cls: "td-calendar" });
    const header = calendar.createDiv({ cls: "td-calendar-header" });
    const nav = header.createDiv({ cls: "td-calendar-nav" });
    const prevBtn = nav.createEl("button", {
      cls: "td-cal-nav-btn",
      attr: { type: "button", "aria-label": "上个月", title: "上个月" },
    });
    setIcon(prevBtn, "chevron-left");
    prevBtn.addEventListener("click", () => this.changeCalendarMonth(-1));
    nav.createSpan({
      cls: "td-calendar-month-title",
      text: `${year}年${month + 1}月`,
    });
    const nextBtn = nav.createEl("button", {
      cls: "td-cal-nav-btn",
      attr: { type: "button", "aria-label": "下个月", title: "下个月" },
    });
    setIcon(nextBtn, "chevron-right");
    nextBtn.addEventListener("click", () => this.changeCalendarMonth(1));
    const todayBtn = nav.createEl("button", {
      cls: "td-cal-today-btn",
      text: "今天",
      attr: { type: "button" },
    });
    todayBtn.addEventListener("click", () => {
      const now = new Date();
      this.calendarMonth = {
        year: now.getFullYear(),
        month: now.getMonth(),
      };
      this.calendarSelectedDate = todayString();
      this.renderBody();
    });

    const fieldToggle = header.createDiv({
      cls: "td-calendar-date-toggle",
    });
    const dateOptions = [
      { value: "due", label: "📅 截止日期" },
      { value: "scheduled", label: "⏳ 计划时间" },
    ];
    for (const opt of dateOptions) {
      const btn = fieldToggle.createEl("button", {
        cls:
          "td-cal-toggle-btn" +
          (dateField === opt.value ? " is-active" : ""),
        text: opt.label,
        attr: { type: "button" },
      });
      btn.addEventListener("click", () => {
        if (this.calendarDateField === opt.value) return;
        this.calendarDateField = opt.value;
        this.persistViewOptions();
        this.renderBody();
      });
    }

    const weekdays = calendar.createDiv({ cls: "td-calendar-weekdays" });
    for (const wd of ["一", "二", "三", "四", "五", "六", "日"]) {
      weekdays.createDiv({ cls: "td-calendar-weekday", text: wd });
    }

    const grid = calendar.createDiv({ cls: "td-calendar-grid" });
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - startOffset);
    const todayStr = todayString();
    for (let i = 0; i < 42; i++) {
      const date = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i
      );
      const dateStr = dateToYmd(date);
      const inMonth =
        date.getFullYear() === year && date.getMonth() === month;
      const count = counts.get(dateStr) || 0;
      const cell = grid.createDiv({
        cls:
          "td-calendar-cell" +
          (inMonth ? "" : " is-outside") +
          (dateStr === todayStr ? " is-today" : "") +
          (dateStr === this.calendarSelectedDate ? " is-selected" : "") +
          (count > 0 ? " has-tasks" : ""),
      });
      if (count > 0) {
        const ratio = maxCount > 0 ? count / maxCount : 0;
        const alpha = 0.14 + 0.5 * ratio;
        cell.style.setProperty("--td-heat-alpha", alpha.toFixed(2));
        cell.title = `${dateStr}：${count} 个任务`;
      } else {
        cell.title = dateStr;
      }
      cell.createSpan({
        cls: "td-calendar-day",
        text: String(date.getDate()),
      });
      if (count > 0) {
        cell.createSpan({
          cls: "td-calendar-count",
          text: String(count),
        });
      }
      cell.addEventListener("dragenter", (ev) => {
        if (!this.isTaskDrag(ev)) return;
        ev.preventDefault();
        cell.addClass("is-drop-target");
      });
      cell.addEventListener("dragover", (ev) => {
        if (!this.isTaskDrag(ev)) return;
        ev.preventDefault();
        ev.dataTransfer.dropEffect = "move";
        cell.addClass("is-drop-target");
      });
      cell.addEventListener("dragleave", (ev) => {
        if (!cell.contains(ev.relatedTarget)) {
          cell.removeClass("is-drop-target");
        }
      });
      cell.addEventListener("drop", (ev) => {
        if (!this.isTaskDrag(ev)) return;
        ev.preventDefault();
        ev.stopPropagation();
        cell.removeClass("is-drop-target");
        const raw =
          ev.dataTransfer &&
          ev.dataTransfer.getData(
            "application/x-tasks-dashboard-task"
          );
        if (!raw) return;
        let dragged;
        try {
          dragged = JSON.parse(raw);
        } catch {
          return;
        }
        void this.moveCalendarTaskToDate(
          dragged,
          dateStr,
          dateField
        );
      });
      cell.addEventListener("click", () => {
        this.calendarSelectedDate = dateStr;
        if (!inMonth) {
          this.calendarMonth = {
            year: date.getFullYear(),
            month: date.getMonth(),
          };
        }
        this.renderBody();
      });
    }

    const selected = this.calendarSelectedDate;
    const section = parent.createDiv({ cls: "td-calendar-tasks" });
    if (!selected) {
      section.createDiv({
        cls: "td-empty td-empty-inline",
        text: "请选择一个日期查看当天任务",
      });
      return;
    }
    const dayTasks = tasks.filter((task) => {
      const d = formatDate(
        dateField === "due" ? task.due : task.scheduled
      );
      return d === selected;
    });
    const selectedHeader = section.createDiv({
      cls: "td-calendar-selected-header",
    });
    selectedHeader.createSpan({
      cls: "td-calendar-selected-date",
      text: selected,
    });
    selectedHeader.createSpan({
      cls: "td-group-count",
      text: String(dayTasks.length),
    });
    if (!dayTasks.length) {
      section.createDiv({
        cls: "td-empty td-empty-inline",
        text: "这一天没有任务",
      });
      return;
    }
    this.renderTaskContent(section, dayTasks, today, showFile);
  }

  async moveCalendarTaskToDate(task, dateStr, dateField) {
    if (!task || !dateStr) return;
    const currentDate = formatDate(
      dateField === "due" ? task.due : task.scheduled
    );
    if (currentDate === dateStr) {
      return;
    }
    try {
      await this.plugin.updateTask(task, { [dateField]: dateStr });
      new Notice(
        `已将${dateField === "due" ? "截止日期" : "计划时间"}调整为 ${dateStr}`
      );
      this.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `调整日期失败：${
          err && err.message ? err.message : String(err)
        }`
      );
    }
  }

  changeCalendarMonth(delta) {
    const next = new Date(
      this.calendarMonth.year,
      this.calendarMonth.month + delta,
      1
    );
    this.calendarMonth = {
      year: next.getFullYear(),
      month: next.getMonth(),
    };
    if (this.calendarSelectedDate) {
      const prefix = `${next.getFullYear()}-${String(
        next.getMonth() + 1
      ).padStart(2, "0")}`;
      if (!this.calendarSelectedDate.startsWith(prefix)) {
        this.calendarSelectedDate = null;
      }
    }
    this.renderBody();
  }

  renderTimelineView(parent, tasks, today, showFile) {
    const view = this;
    const items = [];
    for (const task of tasks) {
      const due = formatDate(task.due);
      const scheduled = formatDate(task.scheduled);
      const dates = [due, scheduled].filter(Boolean).sort();
      if (!dates.length) continue;
      items.push({
        task,
        start: dates[0],
        end: dates[dates.length - 1],
        dueStr: due || null,
        scheduledStr: scheduled || null,
      });
    }

    if (!items.length) {
      parent.createDiv({
        cls: "td-empty td-empty-inline",
        text: "没有带截止日期或计划时间的任务",
      });
      return;
    }

    items.sort((a, b) => {
      const pathCmp = compareLocale(a.task.path, b.task.path);
      if (pathCmp !== 0) return pathCmp;
      const lnCmp =
        (a.task.lineNumber || 0) - (b.task.lineNumber || 0);
      if (lnCmp !== 0) return lnCmp;
      const idCmp = compareLocale(a.task.id || "", b.task.id || "");
      if (idCmp !== 0) return idCmp;
      return compareLocale(
        a.task.description || "",
        b.task.description || ""
      );
    });
    const minStart = items[0].start;
    let maxEnd = items[0].end;
    for (const item of items) {
      if (item.end > maxEnd) maxEnd = item.end;
    }

    const initialRowHeight = Math.max(
      18,
      Math.min(80, Number(this.timelineRowHeight) || 36)
    );
    const estimateViewportHeight = Math.max(
      300,
      (parent.clientHeight || 800) - 80
    );
    const initialBufferDays = Math.max(
      8,
      Math.ceil(estimateViewportHeight / initialRowHeight)
    );
    const startDate = new Date(`${minStart}T00:00:00`);
    startDate.setDate(startDate.getDate() - initialBufferDays);
    const endDate = new Date(`${maxEnd}T00:00:00`);
    endDate.setDate(endDate.getDate() + initialBufferDays + 1);
    const savedAnchor = this.timelineScrollAnchor;
    if (savedAnchor && savedAnchor.date) {
      const anchorDate = new Date(`${savedAnchor.date}T00:00:00`);
      if (!isNaN(anchorDate.getTime())) {
        if (anchorDate < startDate) {
          startDate.setTime(anchorDate.getTime());
          startDate.setDate(startDate.getDate() - 2);
        }
        if (anchorDate > endDate) {
          endDate.setTime(anchorDate.getTime());
          endDate.setDate(endDate.getDate() + 2);
        }
      }
    }
    const dateList = [];
    for (
      let d = new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate()
      );
      d <= endDate;
      d.setDate(d.getDate() + 1)
    ) {
      dateList.push(dateToYmd(d));
    }
    const dateIndex = new Map();
    const rebuildDateIndex = () => {
      dateIndex.clear();
      dateList.forEach((date, index) => dateIndex.set(date, index));
    };
    rebuildDateIndex();

    const container = parent.createDiv({ cls: "td-timeline" });
    const header = container.createDiv({ cls: "td-timeline-header" });
    const headerIcon = header.createSpan({
      cls: "td-timeline-header-icon",
    });
    setIcon(headerIcon, "clock");
    header.createSpan({
      cls: "td-timeline-summary",
      text: `${minStart} → ${maxEnd}`,
    });
    const undatedCount = tasks.length - items.length;
    if (undatedCount > 0) {
      header.createSpan({
        cls: "td-timeline-note",
        text: `· ${undatedCount} 个无日期任务已隐藏`,
      });
    }

    const scroll = container.createDiv({ cls: "td-vgantt-scroll" });
    const grid = scroll.createDiv({ cls: "td-vgantt-grid" });
    grid.style.gridTemplateColumns = `82px repeat(${items.length}, minmax(96px, 1fr))`;
    grid.style.minWidth = `${82 + items.length * 96}px`;

    const corner = grid.createDiv({
      cls: "td-vgantt-corner",
      text: "日期",
    });
    corner.style.gridColumn = "1";
    corner.style.gridRow = "1";

    const colorVars = [
      "--color-blue",
      "--color-red",
      "--color-green",
      "--color-orange",
      "--color-purple",
      "--color-cyan",
      "--color-yellow",
      "--color-pink",
    ];
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    const barEntries = [];

    // 按当前"颜色依据"计算每个任务的时间块颜色
    const projectPaths = [
      ...new Set(items.map((item) => item.task.path || "")),
    ].sort((a, b) => compareLocale(a, b));
    const projectColorMap = new Map(
      projectPaths.map((path, i) => [
        path,
        colorVars[i % colorVars.length],
      ])
    );
    const getBarColorVar = (task) => {
      const mode = this.timelineColorBy || "project";
      if (mode === "status") {
        const type = (task.status && task.status.type) || "TODO";
        return STATUS_TYPE_COLORS[type] || colorVars[0];
      }
      if (mode === "priority") {
        const p = task.priority || "3";
        return PRIORITY_COLORS[p] || colorVars[3];
      }
      return (
        projectColorMap.get(task.path || "") ||
        colorVars[hashStringToIndex(task.path || "", colorVars.length)]
      );
    };

    items.forEach((item, index) => {
      const column = index + 2;
      const headerEl = grid.createDiv({
        cls: "td-vgantt-task-header",
        attr: {
          title: `${item.task.description || "(无描述)"}\n${item.start} → ${item.end}\n点击定位到该时间段`,
        },
      });
      headerEl.style.gridColumn = String(column);
      headerEl.style.gridRow = "1";
      headerEl.createSpan({
        cls: "td-vgantt-task-title",
        text: item.task.description || "(无描述)",
      });
      const rangeEl = headerEl.createSpan({
        cls: "td-vgantt-task-range",
        text:
          item.start === item.end
            ? item.start
            : `${item.start} → ${item.end}`,
      });
      item._rangeEl = rangeEl;
      headerEl.addEventListener("click", () => {
        scrollToDateIndex(dateIndex.get(item.start));
      });

      const startIdx = dateIndex.get(item.start) || 0;
      const endIdx = dateIndex.has(item.end)
        ? dateIndex.get(item.end)
        : dateList.length - 1;
      const bar = grid.createDiv({
        cls: "td-vgantt-bar",
        attr: {
          title: `${item.task.description || "(无描述)"}\n${item.start} → ${item.end}\n拖动调整时间段 · 点击打开任务原文`,
        },
      });
      bar.style.gridColumn = String(column);
      bar.style.gridRow = `${2 + startIdx} / ${2 + endIdx + 1}`;
      const colorVar = getBarColorVar(item.task);
      bar.style.setProperty(
        "--td-bar-color",
        `var(${colorVar}, var(--interactive-accent))`
      );
      const topHandle = bar.createDiv({
        cls: "td-vgantt-bar-handle top",
        attr: { title: "拖动调整开始日期" },
      });
      const bottomHandle = bar.createDiv({
        cls: "td-vgantt-bar-handle bottom",
        attr: { title: "拖动调整结束日期" },
      });
      topHandle.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        startTimelineDrag(bar, item, "start", e);
      });
      bottomHandle.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        startTimelineDrag(bar, item, "end", e);
      });
      topHandle.addEventListener("click", (e) => {
        e.stopPropagation();
      });
      bottomHandle.addEventListener("click", (e) => {
        e.stopPropagation();
      });
      bar.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        if (
          e.target &&
          e.target.classList &&
          e.target.classList.contains("td-vgantt-bar-handle")
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        startTimelineDrag(bar, item, "move", e);
      });
      bar.addEventListener("click", (e) => {
        if (bar._tdSuppressClick) {
          bar._tdSuppressClick = false;
          e.preventDefault();
          e.stopPropagation();
          return;
        }
        e.stopPropagation();
        this.openFileAt(item.task.path, item.task.lineNumber);
      });
      bar.addEventListener("contextmenu", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        this.openContextMenu(item.task, ev);
      });
      const entry = {
        bar,
        start: item.start,
        end: item.end,
      };
      barEntries.push(entry);
      item._barEntry = entry;
    });

    const createDateRowEls = (dateStr, row) => {
      const date = new Date(`${dateStr}T00:00:00`);
      const dayOfWeek = date.getDay();
      const dateCell = grid.createDiv({
        cls:
          "td-vgantt-date" +
          (dateStr === today ? " is-today" : "") +
          (dayOfWeek === 0 || dayOfWeek === 6 ? " is-weekend" : ""),
        attr: { title: dateStr },
      });
      dateCell.style.gridColumn = "1";
      dateCell.style.gridRow = String(row);
      dateCell.createSpan({
        cls: "td-vgantt-date-day",
        text: dateStr.slice(5),
      });
      dateCell.createSpan({
        cls: "td-vgantt-date-weekday",
        text: `周${weekdays[dayOfWeek]}`,
      });

      const rowLine = grid.createDiv({ cls: "td-vgantt-rowline" });
      rowLine.style.gridColumn = `2 / span ${items.length}`;
      rowLine.style.gridRow = String(row);
      return { dateCell, rowLine };
    };

    const dateRows = dateList.map((dateStr, index) =>
      createDateRowEls(dateStr, 2 + index)
    );

    let rowHeight = initialRowHeight;
    const setGridRows = () => {
      grid.style.gridTemplateRows = `auto repeat(${dateList.length}, ${rowHeight}px)`;
    };

    const appendDays = (count) => {
      for (let k = 0; k < count; k++) {
        const lastDate = dateList[dateList.length - 1];
        const nextDate = new Date(`${lastDate}T00:00:00`);
        nextDate.setDate(nextDate.getDate() + 1);
        const dateStr = dateToYmd(nextDate);
        dateList.push(dateStr);
        dateRows.push(
          createDateRowEls(dateStr, 2 + dateList.length - 1)
        );
      }
      setGridRows();
    };

    const prependDays = (count) => {
      const newDates = [];
      const cursor = new Date(`${dateList[0]}T00:00:00`);
      for (let k = 0; k < count; k++) {
        cursor.setDate(cursor.getDate() - 1);
        newDates.unshift(dateToYmd(cursor));
      }
      const oldCount = dateRows.length;
      for (let i = 0; i < oldCount; i++) {
        const row = dateRows[i];
        const newRow = 2 + count + i;
        row.dateCell.style.gridRow = String(newRow);
        row.rowLine.style.gridRow = String(newRow);
      }
      const newRows = newDates.map((dateStr, index) =>
        createDateRowEls(dateStr, 2 + index)
      );
      dateList.unshift(...newDates);
      dateRows.unshift(...newRows);
      rebuildDateIndex();
      for (const entry of barEntries) {
        const startIdx = dateIndex.get(entry.start);
        const endIdx = dateIndex.get(entry.end);
        if (startIdx !== undefined && endIdx !== undefined) {
          entry.bar.style.gridRow = `${2 + startIdx} / ${
            2 + endIdx + 1
          }`;
        }
      }
      setGridRows();
    };

    let initialScrollDone = false;
    const applyInitialScroll = () => {
      if (initialScrollDone) return;
      if (!scroll.clientHeight) return;
      const saved = view.timelineScrollAnchor;
      if (saved && saved.date && dateIndex.has(saved.date)) {
        scroll.scrollTop = Math.max(
          0,
          dateIndex.get(saved.date) * rowHeight + (saved.offset || 0)
        );
      } else {
        const minStartIdx = dateIndex.get(minStart);
        if (minStartIdx !== undefined) {
          scroll.scrollTop = minStartIdx * rowHeight;
        }
      }
      initialScrollDone = true;
      rememberScrollAnchor();
      updateTodayButton();
    };

    const updateTimelineZoom = (value) => {
      rowHeight = Math.max(18, Math.min(80, Number(value) || 36));
      setGridRows();
      if (!scroll.clientHeight) return;
      const threshold = Math.max(40, rowHeight * 3);
      let guard = 0;
      while (
        guard < 120 &&
        scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight <
          threshold
      ) {
        appendDays(12);
        guard++;
      }
      if (scroll.scrollTop < threshold) {
        const need = Math.max(
          12,
          Math.ceil((threshold - scroll.scrollTop) / rowHeight) + 1
        );
        prependDays(need);
        scroll.scrollTop += need * rowHeight;
      }
      rememberScrollAnchor();
      updateTodayButton();
    };

    let todayBtn = null;

    function rememberScrollAnchor() {
      if (!scroll.clientHeight || !dateList.length) return;
      const index = Math.max(
        0,
        Math.min(
          dateList.length - 1,
          Math.floor(scroll.scrollTop / rowHeight)
        )
      );
      const date = dateList[index];
      if (!date) return;
      view.timelineScrollAnchor = {
        date,
        offset: Math.max(
          0,
          scroll.scrollTop - index * rowHeight
        ),
      };
    }

    function getTimelineHeaderHeight() {
      const headerEl = grid.querySelector(
        ".td-vgantt-task-header, .td-vgantt-corner"
      );
      return headerEl
        ? headerEl.getBoundingClientRect().height || 48
        : 48;
    }

    function scrollToDateIndex(index) {
      if (index === undefined || index < 0) return;
      scroll.scrollTo({
        top: Math.max(0, index * rowHeight),
        behavior: "smooth",
      });
    }

    function updateTodayButton() {
      if (!todayBtn) return;
      const viewportHeight = scroll.clientHeight;
      if (!viewportHeight) {
        todayBtn.style.display = "none";
        return;
      }
      const headerHeight = getTimelineHeaderHeight();
      const index = dateIndex.get(today);
      let visible = false;
      if (index !== undefined) {
        const rowTop = headerHeight + index * rowHeight;
        const rowBottom = rowTop + rowHeight;
        const viewTop = scroll.scrollTop + headerHeight;
        const viewBottom = scroll.scrollTop + viewportHeight;
        visible = rowBottom > viewTop && rowTop < viewBottom;
      }
      todayBtn.style.display = visible ? "none" : "";
    }

    function scrollToToday() {
      let index = dateIndex.get(today);
      if (index === undefined && dateList.length) {
        const todayDate = new Date(`${today}T00:00:00`);
        const first = new Date(`${dateList[0]}T00:00:00`);
        const last = new Date(
          `${dateList[dateList.length - 1]}T00:00:00`
        );
        const utcDay = (d) =>
          Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
        const dayMs = 24 * 60 * 60 * 1000;
        if (todayDate < first) {
          const days =
            Math.ceil((utcDay(first) - utcDay(todayDate)) / dayMs) + 1;
          prependDays(days);
          scroll.scrollTop += days * rowHeight;
        } else if (todayDate > last) {
          const days =
            Math.ceil((utcDay(todayDate) - utcDay(last)) / dayMs) + 1;
          appendDays(days);
        }
        index = dateIndex.get(today);
      }
      if (index !== undefined) {
        scroll.scrollTo({
          top: Math.max(0, index * rowHeight),
          behavior: "smooth",
        });
      }
    }

    let scrollBusy = false;
    scroll.addEventListener("scroll", () => {
      if (scrollBusy) return;
      const viewportHeight = scroll.clientHeight;
      if (!viewportHeight) return;
      const threshold = Math.max(40, rowHeight * 3);
      const chunk = Math.max(
        14,
        Math.ceil(viewportHeight / rowHeight) + 2
      );
      if (scroll.scrollTop < threshold) {
        scrollBusy = true;
        prependDays(chunk);
        scroll.scrollTop += chunk * rowHeight;
        scrollBusy = false;
      } else if (
        scroll.scrollHeight - scroll.scrollTop - viewportHeight <
        threshold
      ) {
        scrollBusy = true;
        appendDays(chunk);
        scrollBusy = false;
      }
      updateTodayButton();
      rememberScrollAnchor();
    });

    function startTimelineDrag(bar, item, mode, event) {
      if (event.button !== 0) return;
      if (view.activeTimelineDragCleanup) {
        view.activeTimelineDragCleanup();
      }
      view.timelineDragActive = true;
      const dueStr = item.dueStr;
      const scheduledStr = item.scheduledStr;
      if (!dueStr && !scheduledStr) return;

      let startField = "due";
      let endField = "due";
      if (dueStr && scheduledStr) {
        if (scheduledStr <= dueStr) {
          startField = "scheduled";
          endField = "due";
        } else {
          startField = "due";
          endField = "scheduled";
        }
      } else if (dueStr) {
        startField = endField = "due";
      } else {
        startField = endField = "scheduled";
      }

      const startDateStr = item.start;
      const endDateStr = item.end;
      const startIdx = dateIndex.get(startDateStr);
      const endIdx = dateIndex.get(endDateStr);
      if (startIdx === undefined || endIdx === undefined) return;

      const lastIndex = dateList.length - 1;
      let minDelta;
      let maxDelta;
      if (mode === "move") {
        minDelta = -startIdx;
        maxDelta = lastIndex - endIdx;
      } else if (mode === "start") {
        minDelta = -startIdx;
        maxDelta =
          startField === endField
            ? lastIndex - startIdx
            : endIdx - startIdx;
      } else {
        if (startField === endField) {
          minDelta = -endIdx;
          maxDelta = lastIndex - endIdx;
        } else {
          minDelta = startIdx - endIdx;
          maxDelta = lastIndex - endIdx;
        }
      }

      const computePreview = (delta) => {
        if (mode === "move") {
          const newDue = dueStr ? addDaysToYmd(dueStr, delta) : null;
          const newScheduled = scheduledStr
            ? addDaysToYmd(scheduledStr, delta)
            : null;
          const dates = [newDue, newScheduled].filter(Boolean).sort();
          const patch = {};
          if (newDue) patch.due = newDue;
          if (newScheduled) patch.scheduled = newScheduled;
          return {
            start: dates[0],
            end: dates[dates.length - 1],
            patch,
          };
        }
        if (mode === "start") {
          if (startField === endField) {
            const value = addDaysToYmd(startDateStr, delta);
            return {
              start: value,
              end: value,
              patch: { [startField]: value },
            };
          }
          let value = addDaysToYmd(startDateStr, delta);
          if (value > endDateStr) value = endDateStr;
          return {
            start: value,
            end: endDateStr,
            patch: { [startField]: value },
          };
        }
        if (startField === endField) {
          const value = addDaysToYmd(endDateStr, delta);
          return {
            start: value,
            end: value,
            patch: { [endField]: value },
          };
        }
        let value = addDaysToYmd(endDateStr, delta);
        if (value < startDateStr) value = startDateStr;
        return {
          start: startDateStr,
          end: value,
          patch: { [endField]: value },
        };
      };

      const startY = event.clientY;
      let deltaDays = 0;
      let moved = false;
      let lastPreviewDelta = 0;
      let finished = false;
      const originalRangeText = item._rangeEl
        ? item._rangeEl.textContent
        : "";
      const originalGridRow = bar.style.gridRow;
      bar.classList.add("is-dragging");
      grid.classList.add("td-dragging");

      const updatePreview = (delta) => {
        const preview = computePreview(delta);
        const sIdx = dateIndex.get(preview.start);
        const eIdx = dateIndex.get(preview.end);
        if (sIdx !== undefined && eIdx !== undefined) {
          bar.style.gridRow = `${2 + sIdx} / ${2 + eIdx + 1}`;
        }
        if (item._rangeEl) {
          item._rangeEl.setText(
            preview.start === preview.end
              ? preview.start
              : `${preview.start} → ${preview.end}`
          );
        }
      };

      const onMove = (ev) => {
        if (finished) return;
        const dy = ev.clientY - startY;
        if (Math.abs(dy) > 2) moved = true;
        const raw = Math.round(dy / rowHeight);
        const clamped = Math.max(minDelta, Math.min(maxDelta, raw));
        deltaDays = clamped;
        if (clamped !== lastPreviewDelta) {
          lastPreviewDelta = clamped;
          updatePreview(clamped);
        }
      };

      const cleanup = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onFinish);
        window.removeEventListener("pointercancel", onFinish);
        bar.classList.remove("is-dragging");
        grid.classList.remove("td-dragging");
        view.timelineDragActive = false;
        try {
          if (bar.hasPointerCapture(event.pointerId)) {
            bar.releasePointerCapture(event.pointerId);
          }
        } catch {
          // 忽略指针捕获释放错误
        }
        if (view.activeTimelineDragCleanup === cancel) {
          view.activeTimelineDragCleanup = null;
        }
      };

      const cancel = () => {
        if (finished) return;
        finished = true;
        cleanup();
        if (item._rangeEl) item._rangeEl.setText(originalRangeText);
        bar.style.gridRow = originalGridRow;
      };
      view.activeTimelineDragCleanup = cancel;

      const onFinish = async () => {
        if (finished) return;
        finished = true;
        cleanup();
        const suppressClick = () => {
          bar._tdSuppressClick = true;
          window.setTimeout(() => {
            bar._tdSuppressClick = false;
          }, 60);
        };

        try {
          if (!moved) {
            if (item._rangeEl) {
              item._rangeEl.setText(originalRangeText);
            }
            bar.style.gridRow = originalGridRow;
            if (mode === "move") {
              suppressClick();
              view.openFileAt(item.task.path, item.task.lineNumber);
            }
            return;
          }

          if (deltaDays === 0) {
            suppressClick();
            if (item._rangeEl) {
              item._rangeEl.setText(originalRangeText);
            }
            bar.style.gridRow = originalGridRow;
            return;
          }

          suppressClick();
          const preview = computePreview(deltaDays);
          try {
            const updatedLine = await view.plugin.updateTask(
              item.task,
              preview.patch
            );
            item.dueStr =
              preview.patch.due !== undefined
                ? preview.patch.due
                : item.dueStr;
            item.scheduledStr =
              preview.patch.scheduled !== undefined
                ? preview.patch.scheduled
                : item.scheduledStr;
            item.start = preview.start;
            item.end = preview.end;
            if (item._barEntry) {
              item._barEntry.start = item.start;
              item._barEntry.end = item.end;
            }
            if (updatedLine) {
              item.task = Object.assign({}, item.task, {
                originalMarkdown: updatedLine,
              });
              bar.setAttribute(
                "title",
                `${item.task.description || "(无描述)"}\n${item.start} → ${item.end}\n拖动调整时间段 · 点击打开任务原文`
              );
            }
          } catch (err) {
            if (item._rangeEl) {
              item._rangeEl.setText(originalRangeText);
            }
            bar.style.gridRow = originalGridRow;
            new Notice(
              `调整日期失败：${
                err && err.message ? err.message : String(err)
              }`
            );
          }
        } finally {
          if (view.pendingTimelineRender) {
            const flushPendingRender = () => {
              if (!view.pendingTimelineRender) return;
              view.pendingTimelineRender = false;
              view.renderBody();
            };
            window.setTimeout(flushPendingRender, 1500);
          }
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onFinish);
      window.addEventListener("pointercancel", onFinish);
      try {
        bar.setPointerCapture(event.pointerId);
      } catch {
        // 忽略指针捕获错误
      }
    }

    const controls = header.createDiv({ cls: "td-timeline-controls" });
    todayBtn = controls.createEl("button", {
      cls: "td-timeline-today-btn",
      text: "回到今天",
      attr: {
        type: "button",
        title: "滚动到今天",
        "aria-label": "回到今天",
      },
    });
    todayBtn.style.display = "none";
    todayBtn.addEventListener("click", () => scrollToToday());
    const zoomIcon = controls.createSpan({
      cls: "td-timeline-controls-icon",
    });
    setIcon(zoomIcon, "zoom-in");
    const zoomSlider = controls.createEl("input", {
      cls: "td-timeline-zoom",
      attr: {
        type: "range",
        min: "18",
        max: "80",
        step: "2",
        value: String(initialRowHeight),
        "aria-label": "日期行间距缩放",
        title: "调整日期行间距",
      },
    });
    const zoomValue = controls.createSpan({
      cls: "td-timeline-zoom-value",
      text: `${initialRowHeight}px`,
    });
    zoomSlider.addEventListener("input", () => {
      const value = Math.max(
        18,
        Math.min(80, Number(zoomSlider.value) || 36)
      );
      this.timelineRowHeight = value;
      zoomValue.setText(`${value}px`);
      updateTimelineZoom(value);
    });
    zoomSlider.addEventListener("change", () => {
      this.timelineRowHeight = Math.max(
        18,
        Math.min(80, Number(zoomSlider.value) || 36)
      );
      this.persistViewOptions();
    });

    setGridRows();
    applyInitialScroll();
    updateTimelineZoom(initialRowHeight);
    window.requestAnimationFrame(() => {
      if (!container.isConnected || !grid.isConnected) return;
      applyInitialScroll();
      updateTimelineZoom(
        Math.max(
          18,
          Math.min(80, Number(zoomSlider.value) || 36)
        )
      );
    });
  }

  renderDetailPane(parent, opts) {
    const { tasks, today, showFile, emptyText } = opts;

    if (this.groupBy && this.groupBy !== "none") {
      parent.addClass("is-grouped");
    }

    if (tasks.length === 0) {
      parent.createDiv({
        cls: "td-empty td-empty-inline",
        text: emptyText || "没有任务",
      });
      return;
    }

    this.renderTaskContent(parent, tasks, today, showFile);
  }

  updateSortDirButton() {
    if (!this.sortDirBtn) return;
    const disabled = !this.sortBy || this.sortBy === "default";
    this.sortDirBtn.disabled = disabled;
    this.sortDirBtn.empty();
    setIcon(
      this.sortDirBtn,
      this.sortDir === "asc" ? "arrow-up" : "arrow-down"
    );
    const title = disabled
      ? "默认顺序"
      : this.sortDir === "asc"
      ? "升序（点击切换为降序）"
      : "降序（点击切换为升序）";
    this.sortDirBtn.title = title;
    this.sortDirBtn.setAttribute("aria-label", title);
  }

  persistViewOptions() {
    const settings = this.plugin.settings;
    settings.showCompleted = this.showCompleted;
    settings.viewSettingsMap =
      settings.viewSettingsMap &&
      typeof settings.viewSettingsMap === "object"
        ? settings.viewSettingsMap
        : {};
    settings.viewSettingsMap[this.getContextId()] = {
      viewMode: this.viewMode,
      groupBy: this.groupBy,
      sortBy: this.sortBy,
      sortDir: this.sortDir,
      showCompleted: this.showCompleted,
      calendarDateField: this.calendarDateField,
      timelineColorBy: this.timelineColorBy,
    };
    Promise.resolve(this.plugin.saveSettings()).catch(() => {});
  }

  renderTaskContent(parent, tasks, today, showFile) {
    const groupBy = this.groupBy || "none";
    const sortBy = this.sortBy || "default";
    const sortDir = this.sortDir || "asc";
    const groups = buildTaskGroups(tasks, groupBy, sortBy, sortDir);

    if (groupBy === "none") {
      const list = parent.createDiv({ cls: "td-task-list" });
      const forest = groups[0] ? groups[0].forest : [];
      for (const node of forest) {
        this.renderTaskNode(list, node, today, showFile);
      }
      return;
    }

    for (const group of groups) {
      const section = parent.createDiv({ cls: "td-detail-group" });
      const collapseKey = `${groupBy}:${group.key}`;
      const collapsed = this.collapsedDetailGroups.has(collapseKey);

      const header = section.createDiv({
        cls: "td-detail-group-header",
        attr: group.title ? { title: group.title } : {},
      });
      const chevron = header.createSpan({
        cls: "td-detail-group-chevron",
      });
      setIcon(chevron, collapsed ? "chevron-right" : "chevron-down");
      header.createSpan({
        cls: "td-detail-group-title",
        text: group.label,
      });
      header.createSpan({
        cls: "td-group-count",
        text: String(group.tasks.length),
      });
      header.addEventListener("click", () => {
        if (this.collapsedDetailGroups.has(collapseKey)) {
          this.collapsedDetailGroups.delete(collapseKey);
        } else {
          this.collapsedDetailGroups.add(collapseKey);
        }
        this.renderBody();
      });

      if (collapsed) continue;
      const groupBody = section.createDiv({
        cls: "td-detail-group-body",
      });
      const list = groupBody.createDiv({ cls: "td-task-list" });
      for (const node of group.forest) {
        this.renderTaskNode(list, node, today, showFile);
      }
    }
  }

  renderTaskNode(parent, node, today, showFile) {
    const hasChildren = node.children.length > 0;
    const key = getTaskKey(node.task);
    const collapsed = this.collapsedTasks.has(key);
    const wrap = parent.createDiv({ cls: "td-task-node" });
    const { toggleEl } = this.renderTask(
      wrap,
      node.task,
      today,
      showFile && !node.parent,
      hasChildren,
      collapsed
    );

    if (!hasChildren) return;

    const childrenWrap = wrap.createDiv({ cls: "td-task-children" });
    if (collapsed) childrenWrap.classList.add("is-collapsed");
    for (const child of node.children) {
      this.renderTaskNode(childrenWrap, child, today, showFile);
    }

    if (toggleEl) {
      toggleEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const nowCollapsed = !this.collapsedTasks.has(key);
        if (nowCollapsed) this.collapsedTasks.add(key);
        else this.collapsedTasks.delete(key);
        childrenWrap.classList.toggle("is-collapsed", nowCollapsed);
        setIcon(toggleEl, nowCollapsed ? "chevron-right" : "chevron-down");
        toggleEl.setAttribute(
          "title",
          nowCollapsed ? "展开子任务" : "折叠子任务"
        );
      });
    }
  }

  renderTask(parent, task, today, showFile, hasChildren, collapsed) {
    const statusSymbol = task.status ? task.status.symbol : " ";
    const taskKey = getTaskKey(task);
    this.taskByKey.set(taskKey, task);
    const row = parent.createEl("li", {
      cls:
        "td-task task-list-item" +
        (task.status && task.status.type === "DONE"
          ? " is-done"
          : "") +
        (this.selectedTaskKeys.has(taskKey) ? " is-selected" : ""),
      attr: {
        "data-task": statusSymbol,
        "data-priority": task.priority || "3",
        "data-task-key": taskKey,
      },
    });
    let toggleEl = null;
    if (hasChildren) {
      toggleEl = row.createEl("button", {
        cls: "td-task-toggle",
        attr: {
          type: "button",
          title: collapsed ? "展开子任务" : "折叠子任务",
        },
      });
      setIcon(toggleEl, collapsed ? "chevron-right" : "chevron-down");
    } else {
      row.createSpan({ cls: "td-task-toggle-spacer" });
    }
    row.setAttr("draggable", "true");
    row.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (this.selectedTaskKeys.has(taskKey) && this.selectedTaskKeys.size > 1) {
        const selectedTasks = this.getRenderedTaskOrder()
          .filter((key) => this.selectedTaskKeys.has(key))
          .map((key) => this.taskByKey.get(key))
          .filter(Boolean);
        if (selectedTasks.length > 1) {
          this.openContextMenu(selectedTasks, ev);
          return;
        }
      }
      if (this.selectedTaskKeys.size) {
        this.clearTaskSelection();
        this.applyTaskSelectionToDom();
      }
      this.openContextMenu(task, ev);
    });
    row.addEventListener("dragstart", (ev) => {
      this.closeContextMenu();
      const payload = JSON.stringify({
        path: task.path,
        lineNumber: task.lineNumber,
        originalMarkdown: task.originalMarkdown,
      });
      ev.dataTransfer.effectAllowed = "move";
      ev.dataTransfer.setData("application/x-tasks-dashboard-task", payload);
      ev.dataTransfer.setData("text/plain", task.originalMarkdown || "");
      row.addClass("is-dragging");
    });
    row.addEventListener("dragend", () => {
      row.removeClass("is-dragging");
      this.clearDropTargets();
    });
    row.addEventListener("dragenter", (ev) => {
      if (!this.isTaskDrag(ev)) return;
      ev.preventDefault();
      this.applyRowDropZone(row, ev);
    });
    row.addEventListener("dragover", (ev) => {
      if (!this.isTaskDrag(ev)) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.dataTransfer.dropEffect = "move";
      this.applyRowDropZone(row, ev);
    });
    row.addEventListener("dragleave", (ev) => {
      if (!row.contains(ev.relatedTarget)) {
        this.clearRowDropZones(row);
      }
    });
    row.addEventListener("drop", async (ev) => {
      if (!this.isTaskDrag(ev)) return;
      ev.preventDefault();
      ev.stopPropagation();
      const zone = this.getRowDropZone(row, ev);
      this.clearRowDropZones(row);
      const raw =
        ev.dataTransfer &&
        ev.dataTransfer.getData("application/x-tasks-dashboard-task");
      if (!raw) return;
      let source;
      try {
        source = JSON.parse(raw);
      } catch {
        return;
      }
      await this.moveTaskRelativeToTask(source, task, zone);
    });

    const checked = statusSymbol !== " ";
    const statusTitle =
      task.status && task.status.name && task.status.name !== "Unknown"
        ? localizeStatusName(
            task.status.name,
            statusSymbol,
            task.status.type
          )
        : statusSymbol === " "
        ? "未完成"
        : statusSymbol;
    const checkbox = row.createEl("input", {
      cls: "task-list-item-checkbox td-checkbox",
      attr: {
        type: "checkbox",
        "data-task": statusSymbol,
        title: `${statusTitle}（点击标记完成）`,
      },
    });
    checkbox.checked = checked;
    checkbox.addEventListener("click", async (e) => {
      e.stopPropagation();
      try {
        await this.plugin.toggleTask(task);
        new Notice("已标记完成");
      } catch (err) {
        checkbox.checked = checked;
        new Notice(
          `切换失败：${err && err.message ? err.message : String(err)}`
        );
      }
    });

    const main = row.createDiv({
      cls: "td-task-main",
      attr: {
        title:
          "点击选中并跳转到该任务；按住 Ctrl/Cmd 或 Shift 点击其他任务开始多选（Ctrl/Cmd 切换选择，Shift 范围选择），多选时右键批量编辑状态 / 优先级 / 日期；拖拽到左侧文件移动；拖到任务行中间成为子任务，拖到任务行上下边缘成为同级任务",
      },
    });
    main.addEventListener("mousedown", (ev) => {
      if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
        ev.preventDefault();
      }
    });
    main.addEventListener("click", (ev) => {
      const multi = ev.ctrlKey || ev.metaKey;
      if (ev.shiftKey) {
        this.selectTaskRange(taskKey, multi);
      } else if (multi) {
        this.toggleTaskSelection(taskKey);
      } else {
        this.selectSingleTask(taskKey);
      }
      this.applyTaskSelectionToDom();
      this.openFileAt(task.path, task.lineNumber);
    });

    const descRow = main.createDiv({ cls: "td-desc-row" });
    descRow.createSpan({
      cls: "td-desc",
      text: task.description || "(无描述)",
    });

    const meta = main.createDiv({ cls: "td-meta" });
    if (showFile) {
      meta.createSpan({
        cls: "td-file-chip",
        text: basename(task.path),
        attr: { title: task.path },
      });
    }
    const dueStr = formatDate(task.due);
    if (dueStr) {
      const overdue = today && dueStr < today;
      meta.createSpan({
        cls: "td-due" + (overdue ? " overdue" : ""),
        text: `📅 ${dueStr}`,
        attr: { title: overdue ? "已逾期" : "截止日期" },
      });
    }
    const scheduledStr = formatDate(task.scheduled);
    if (scheduledStr) {
      meta.createSpan({
        cls: "td-meta-item",
        text: `⏳ ${scheduledStr}`,
        attr: { title: "计划日期" },
      });
    }
    const priorityLabel = PRIORITY_LABELS[task.priority];
    if (priorityLabel) {
      meta.createSpan({ cls: "td-priority", text: priorityLabel });
    }
    if (task.tags && task.tags.length) {
      for (const tag of task.tags) {
        meta.createSpan({ cls: "td-tag", text: tag });
      }
    }
    if (task.recurrenceRule) {
      meta.createSpan({
        cls: "td-meta-item",
        text: `🔁 ${task.recurrenceRule}`,
      });
    }
    return { toggleEl };
  }

  async deleteTask(task) {
    this.closeContextMenu();
    try {
      await this.plugin.deleteTask(task);
      new Notice("已删除任务");
      this.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `删除失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  getAddTaskTarget() {
    if (this.scope === "file" && this.selectedPath) {
      return {
        path: this.selectedPath,
        label: `项目文件：${this.selectedPath}`,
        isInbox: false,
      };
    }
    const inboxPath = this.plugin.getInboxPath();
    return {
      path: inboxPath,
      label: `未选中项目，将添加到 Inbox：${
        inboxPath || "（未设置，请到插件设置中配置）"
      }`,
      isInbox: true,
    };
  }

  async toggleProjectFilterPanel(anchor) {
    if (this.filterPanel) {
      this.filterPanel.close();
      return;
    }
    try {
      await this.plugin.getStatusOptions();
    } catch {
      // 无法读取 Tasks 状态时使用内置默认状态
    }
    if (this.filterPanel) return;
    this.filterPanel = new ProjectFilterPanel(
      this.app,
      this,
      anchor,
      () => {
        this.filterPanel = null;
      }
    );
    this.filterPanel.open();
  }

  destroyProjectBoard() {
    if (this.projectBoardChild) {
      try {
        this.removeChild(this.projectBoardChild);
      } catch {
        // 忽略卸载子组件错误
      }
      this.projectBoardChild = null;
    }
  }

  async toggleProjectBoard() {
    const next = !this.projectBoardOpen;
    if (next) {
      try {
        await this.plugin.syncProjectBoardBase(true);
      } catch (err) {
        new Notice(
          `同步项目看板 Base 失败：${
            err && err.message ? err.message : String(err)
          }`
        );
      }
    }
    if (!this.bodyEl) return;
    this.projectBoardOpen = next;
    if (next) this.closeContextMenu();
    this.renderBody();
  }

  renderProjectBoard(parent) {
    const container = parent.createDiv({ cls: "td-project-board" });
    const basePath = this.plugin.getProjectBoardBasePath();
    const file = this.app.vault.getAbstractFileByPath(basePath);
    if (!(file instanceof TFile)) {
      container.createDiv({
        cls: "td-empty td-empty-inline",
        text: `未找到项目看板 Base 文件：${basePath}`,
      });
      return;
    }
    const child = new MarkdownRenderChild(container);
    this.projectBoardChild = child;
    this.addChild(child);
    Promise.resolve(
      MarkdownRenderer.render(
        this.app,
        `![[${basePath}]]`,
        container,
        basePath,
        child
      )
    ).catch((err) => {
      if (!container.isConnected) return;
      container.empty();
      container.createDiv({
        cls: "td-error",
        text: `渲染项目看板失败：${
          err && err.message ? err.message : String(err)
        }`,
      });
    });
  }

  applyProjectFilters() {
    if (this.plugin.getActiveProjectFilters() === undefined) {
      this.plugin.ensureFilterTabs();
    }
    Promise.resolve(this.plugin.saveSettings()).catch(() => {});
    Promise.resolve(this.plugin.syncProjectBoardBase()).catch(() => {});
    this.renderBody();
  }

  openAddTaskModal() {
    if (this.addPopover) {
      this.addPopover.close();
      this.addPopover = null;
    }
    const target = this.getAddTaskTarget();
    const popover = new AddTaskPopover(this.app, this, target, () => {
      if (this.addPopover === popover) this.addPopover = null;
    });
    this.addPopover = popover;
    popover.open();
  }

  clearTaskSelection() {
    this.selectedTaskKeys.clear();
    this.selectionAnchorKey = null;
  }

  selectSingleTask(key) {
    this.selectedTaskKeys.clear();
    this.selectedTaskKeys.add(key);
    this.selectionAnchorKey = key;
  }

  getRenderedTaskOrder() {
    if (!this.bodyEl) return [];
    const keys = [];
    this.bodyEl.querySelectorAll(".td-task[data-task-key]").forEach((el) => {
      const key = el.getAttribute("data-task-key");
      if (key) keys.push(key);
    });
    return keys;
  }

  applyTaskSelectionToDom() {
    if (!this.bodyEl) return;
    this.bodyEl.querySelectorAll(".td-task[data-task-key]").forEach((el) => {
      const key = el.getAttribute("data-task-key");
      el.classList.toggle("is-selected", this.selectedTaskKeys.has(key));
    });
  }

  toggleTaskSelection(key) {
    if (this.selectedTaskKeys.has(key)) {
      this.selectedTaskKeys.delete(key);
    } else {
      this.selectedTaskKeys.add(key);
    }
    this.selectionAnchorKey = key;
  }

  selectTaskRange(targetKey, additive) {
    const order = this.getRenderedTaskOrder();
    const targetIndex = order.indexOf(targetKey);
    if (targetIndex < 0) return;
    const anchorIndex = this.selectionAnchorKey
      ? order.indexOf(this.selectionAnchorKey)
      : -1;
    if (anchorIndex < 0) {
      if (!additive) this.selectedTaskKeys.clear();
      this.selectedTaskKeys.add(targetKey);
      this.selectionAnchorKey = targetKey;
      return;
    }
    const start = Math.min(anchorIndex, targetIndex);
    const end = Math.max(anchorIndex, targetIndex);
    if (!additive) this.selectedTaskKeys.clear();
    for (let i = start; i <= end; i++) {
      this.selectedTaskKeys.add(order[i]);
    }
  }

  pruneTaskSelection() {
    for (const key of [...this.selectedTaskKeys]) {
      if (!this.taskByKey.has(key)) this.selectedTaskKeys.delete(key);
    }
    if (
      this.selectionAnchorKey &&
      !this.taskByKey.has(this.selectionAnchorKey)
    ) {
      this.selectionAnchorKey = null;
    }
  }

  async applyTaskPatch(task, patch) {
    this.closeContextMenu();
    try {
      await this.plugin.updateTask(task, patch);
    } catch (err) {
      new Notice(
        `修改失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  async applyTaskPatchToTasks(tasks, patch) {
    this.closeContextMenu();
    if (!tasks || !tasks.length) return;
    let success = 0;
    let firstError = null;
    for (const task of tasks) {
      try {
        await this.plugin.updateTask(task, patch);
        success++;
      } catch (err) {
        if (!firstError) firstError = err;
      }
    }
    const failed = tasks.length - success;
    if (failed > 0) {
      new Notice(
        `已修改 ${success} 个任务，${failed} 个失败：${
          firstError && firstError.message
            ? firstError.message
            : String(firstError)
        }`
      );
    } else {
      new Notice(`已修改 ${success} 个任务`);
    }
    this.plugin.refreshViews();
  }

  applyPatchToTargets(tasks, patch) {
    if (tasks.length === 1) {
      return this.applyTaskPatch(tasks[0], patch);
    }
    return this.applyTaskPatchToTasks(tasks, patch);
  }

  async openContextMenu(taskOrTasks, ev) {
    this.closeContextMenu();
    const isBatch = Array.isArray(taskOrTasks);
    const tasks = isBatch
      ? taskOrTasks.filter(Boolean)
      : taskOrTasks
      ? [taskOrTasks]
      : [];
    if (!tasks.length) return;
    const task = tasks[0];
    const requestSeq = ++this.ctxMenuSeq;
    const configuredStatuses = await this.plugin.getStatusOptions();
    if (requestSeq !== this.ctxMenuSeq) return;

    const menu = document.body.createDiv({ cls: "td-ctx-menu" });
    this.ctxMenu = menu;
    menu.style.visibility = "hidden";
    menu.addEventListener("contextmenu", (e) => e.preventDefault());

    const head = menu.createDiv({ cls: "td-ctx-head" });
    if (isBatch) {
      head.createDiv({
        cls: "td-ctx-title",
        text: `已选 ${tasks.length} 个任务`,
      });
      head.createDiv({
        cls: "td-ctx-sub",
        text: "批量修改所选任务的属性",
      });
    } else {
      head.createDiv({
        cls: "td-ctx-title",
        text: task.description || "(无描述)",
      });
      head.createDiv({
        cls: "td-ctx-sub",
        text: `${basename(task.path)} · 第 ${task.lineNumber + 1} 行`,
      });
    }

    // 状态
    const statusSec = menu.createDiv({ cls: "td-ctx-section" });
    statusSec.createDiv({ cls: "td-ctx-label", text: "状态" });
    const statusGrid = statusSec.createDiv({
      cls: "td-ctx-grid td-ctx-status-grid",
    });
    const statusOptions = configuredStatuses.map((s) => ({ ...s }));
    for (const t of tasks) {
      const sym = t.status ? t.status.symbol : " ";
      if (statusOptions.some((s) => s.symbol === sym)) continue;
      const status = t.status || { symbol: sym, type: "TODO" };
      statusOptions.unshift({
        symbol: sym,
        label: localizeStatusName(status.name, sym, status.type),
        type: status.type || "TODO",
      });
    }
    const currentSymbols = tasks.map((t) =>
      t.status ? t.status.symbol : " "
    );
    const sameSymbol = currentSymbols.every((s) => s === currentSymbols[0]);
    const currentSymbol = sameSymbol ? currentSymbols[0] : null;
    for (const opt of statusOptions) {
      const active = currentSymbol !== null && currentSymbol === opt.symbol;
      const btn = statusGrid.createEl("button", {
        cls: "td-ctx-chip td-ctx-status-chip" + (active ? " is-active" : ""),
        attr: {
          type: "button",
          title: `${opt.label} [${opt.symbol}]`,
          "data-task": opt.symbol,
        },
      });
      const icon = btn.createEl("input", {
        cls: "task-list-item-checkbox td-ctx-status-icon",
        attr: {
          type: "checkbox",
          "data-task": opt.symbol,
          tabindex: "-1",
          "aria-hidden": "true",
        },
      });
      icon.checked = opt.symbol !== " ";
      btn.createSpan({ cls: "td-ctx-chip-label", text: opt.label });
      btn.addEventListener("click", () => {
        if (active) {
          this.closeContextMenu();
          return;
        }
        this.applyPatchToTargets(tasks, {
          statusSymbol: opt.symbol,
          statusType: opt.type,
        });
      });
    }

    // 优先级
    const prioritySec = menu.createDiv({ cls: "td-ctx-section" });
    prioritySec.createDiv({ cls: "td-ctx-label", text: "优先级" });
    const priorityGrid = prioritySec.createDiv({ cls: "td-ctx-grid" });
    const currentPriorities = tasks.map((t) =>
      t.priority && t.priority !== "3" ? t.priority : "3"
    );
    const samePriority = currentPriorities.every(
      (p) => p === currentPriorities[0]
    );
    const currentPriority = samePriority ? currentPriorities[0] : null;
    for (const opt of PRIORITY_OPTIONS) {
      const active = currentPriority !== null && currentPriority === opt.value;
      const btn = priorityGrid.createEl("button", {
        cls: "td-ctx-chip" + (active ? " is-active" : ""),
        attr: { type: "button" },
      });
      if (opt.symbol) {
        btn.createSpan({
          cls: "td-ctx-chip-symbol",
          text: opt.symbol,
        });
      }
      btn.createSpan({ cls: "td-ctx-chip-label", text: opt.label });
      btn.addEventListener("click", () => {
        if (active) {
          this.closeContextMenu();
          return;
        }
        const p = opt.value === "3" ? null : opt.value;
        this.applyPatchToTargets(tasks, { priority: p });
      });
    }

    // 截止时间
    this.renderContextDateSection(menu, tasks, "截止时间", "due", "📅");

    // 计划时间
    this.renderContextDateSection(
      menu,
      tasks,
      "计划时间",
      "scheduled",
      "⏳"
    );

    // 删除任务（仅单个任务时提供）
    if (!isBatch) {
      const deleteSec = menu.createDiv({
        cls: "td-ctx-section td-ctx-delete-section",
      });
      const deleteBtn = deleteSec.createEl("button", {
        cls: "td-ctx-danger",
        attr: {
          type: "button",
          title: "删除该任务及其子任务和详情",
        },
      });
      setIcon(deleteBtn, "trash-2");
      deleteBtn.createSpan({ text: "删除任务（含子任务和详情）" });
      deleteBtn.addEventListener("click", () => {
        this.deleteTask(task);
      });
    }

    menu.createDiv({
      cls: "td-ctx-hint",
      text: isBatch
        ? `已选 ${tasks.length} 个任务 · Esc 或点击空白处关闭`
        : "Esc 或点击空白处关闭",
    });

    // 定位到鼠标附近，并保证不超出窗口
    menu.style.left = "0px";
    menu.style.top = "0px";
    const rect = menu.getBoundingClientRect();
    const margin = 8;
    let x = ev.clientX;
    let y = ev.clientY;
    if (x + rect.width > window.innerWidth - margin) {
      x = Math.max(margin, window.innerWidth - rect.width - margin);
    }
    if (y + rect.height > window.innerHeight - margin) {
      y = Math.max(margin, window.innerHeight - rect.height - margin);
    }
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.style.visibility = "";

    const onPointerDown = (e) => {
      if (!menu.contains(e.target)) this.closeContextMenu();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") this.closeContextMenu();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    this.ctxCleanup = () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }

  renderContextDateSection(menu, tasks, title, field, symbol) {
    const sec = menu.createDiv({ cls: "td-ctx-section" });
    sec.createDiv({
      cls: "td-ctx-label",
      text: `${symbol} ${title}`,
    });
    const row = sec.createDiv({ cls: "td-ctx-date-row" });

    const input = row.createEl("input", {
      cls: "td-date-input",
      attr: { type: "date", "aria-label": title },
    });
    const values = tasks.map((t) =>
      formatDate(field === "due" ? t.due : t.scheduled)
    );
    const sameValue = values.every((v) => v === values[0]);
    input.value = sameValue ? values[0] || "" : "";
    if (!sameValue) input.title = "所选任务日期不一致";
    input.addEventListener("change", () => {
      const value = input.value || null;
      this.applyPatchToTargets(tasks, { [field]: value });
    });

    const todayBtn = row.createEl("button", {
      cls: "td-ctx-mini",
      text: "今天",
      attr: { type: "button" },
    });
    todayBtn.addEventListener("click", () =>
      this.applyPatchToTargets(tasks, { [field]: todayString() })
    );

    const clearBtn = row.createEl("button", {
      cls: "td-ctx-mini",
      text: "清除",
      attr: { type: "button" },
    });
    clearBtn.addEventListener("click", () =>
      this.applyPatchToTargets(tasks, { [field]: null })
    );
  }

  closeContextMenu() {
    this.ctxMenuSeq = (this.ctxMenuSeq || 0) + 1;
    if (this.ctxCleanup) {
      this.ctxCleanup();
      this.ctxCleanup = null;
    }
    if (this.ctxMenu) {
      this.ctxMenu.remove();
      this.ctxMenu = null;
    }
  }

  isTaskDrag(ev) {
    const types = ev.dataTransfer && ev.dataTransfer.types;
    if (!types) return false;
    return [...types].some(
      (t) => t.toLowerCase() === "application/x-tasks-dashboard-task"
    );
  }

  getRowDropZone(row, ev) {
    const rect = row.getBoundingClientRect();
    if (!rect.height) return "child";
    const ratio = (ev.clientY - rect.top) / rect.height;
    if (ratio < 0.3) return "before";
    if (ratio > 0.7) return "after";
    return "child";
  }

  applyRowDropZone(row, ev) {
    this.clearRowDropZones(row);
    const zone = this.getRowDropZone(row, ev);
    if (zone === "before") row.addClass("is-drop-before");
    else if (zone === "after") row.addClass("is-drop-after");
    else row.addClass("is-drop-target");
  }

  clearRowDropZones(row) {
    row.removeClass("is-drop-target");
    row.removeClass("is-drop-before");
    row.removeClass("is-drop-after");
  }

  clearDropTargets() {
    if (!this.bodyEl) return;
    this.bodyEl
      .querySelectorAll(
        ".td-file-item.is-drop-target, .td-task.is-drop-target, .td-task.is-drop-before, .td-task.is-drop-after"
      )
      .forEach((el) => this.clearRowDropZones(el));
  }

  async moveTaskRelativeToTask(sourceTask, targetTask, zone) {
    if (!sourceTask || !targetTask) return;
    if (
      sourceTask.path === targetTask.path &&
      sourceTask.lineNumber === targetTask.lineNumber
    ) {
      return;
    }
    if (zone === "child") {
      await this.moveTaskToTask(sourceTask, targetTask);
      return;
    }
    try {
      await this.plugin.moveTaskAsSibling(sourceTask, targetTask, zone);
      new Notice("已调整为同级任务");
      this.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `调整失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  async moveTaskToTask(sourceTask, targetTask) {
    if (!sourceTask || !targetTask) return;
    if (
      sourceTask.path === targetTask.path &&
      sourceTask.lineNumber === targetTask.lineNumber
    ) {
      return;
    }
    try {
      await this.plugin.makeSubtask(sourceTask, targetTask);
      const title = (targetTask.description || "").slice(0, 24);
      new Notice(`已设为「${title}」的子任务`);
      this.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `设为子任务失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  async moveTaskToFile(task, targetPath) {
    if (!task || !targetPath) return;
    if (task.path === targetPath) {
      new Notice("任务已在该文件中");
      return;
    }
    try {
      await this.plugin.moveTaskToFile(task, targetPath);
      new Notice(`已移动到 ${basename(targetPath)}`);
      this.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `移动失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  async openFileAt(path, line) {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!file) return;
    const leaf = this.app.workspace.getLeaf(false);
    await leaf.openFile(file, {
      eState: { line: typeof line === "number" ? line : 0 },
    });
  }
}

class ProjectFilterPanel {
  constructor(app, view, anchorEl, onClosed) {
    this.app = app;
    this.view = view;
    this.anchorEl = anchorEl;
    this.onClosed = onClosed;
    this.el = null;
    this.tabsEl = null;
    this.bodyEl = null;
    this.cleanup = null;
    this.activeMenuCleanup = null;
    this.activeMenuEl = null;
    this.activeMenuTrigger = null;
    this.obsidianMenuEl = null;
    this.applyTimer = null;
  }

  open() {
    if (this.el) return;
    const el = document.body.createDiv({ cls: "td-filter-panel" });
    this.el = el;
    el.style.visibility = "hidden";
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    const header = el.createDiv({ cls: "td-filter-panel-header" });
    const titleWrap = header.createDiv({
      cls: "td-filter-panel-title-wrap",
    });
    const titleRow = titleWrap.createDiv({
      cls: "td-filter-panel-title-row",
    });
    const titleIcon = titleRow.createSpan({
      cls: "td-filter-panel-title-icon",
    });
    setIcon(titleIcon, "filter");
    titleRow.createSpan({
      cls: "td-filter-panel-title",
      text: "项目筛选器",
    });
    titleWrap.createDiv({
      cls: "td-filter-panel-subtitle",
      text: "仅通过筛选的文件会作为项目显示；不影响任务显示状态",
    });
    const closeBtn = header.createEl("button", {
      cls: "td-filter-icon-btn",
      attr: { type: "button", "aria-label": "关闭", title: "关闭" },
    });
    setIcon(closeBtn, "x");
    closeBtn.addEventListener("click", () => this.close());

    this.tabsEl = el.createDiv({ cls: "td-filter-tabs" });
    this.bodyEl = el.createDiv({ cls: "td-filter-panel-body" });
    el.createDiv({
      cls: "td-filter-panel-footer",
      text: "修改即时生效 · 双击页签重命名 · Esc 或点击空白处关闭",
    });

    this.render();
    this.position();
    el.style.visibility = "";
    window.requestAnimationFrame(() => {
      if (this.el) this.position();
    });

    const onPointerDown = (e) => {
      if (!this.el) return;
      if (this.el.contains(e.target)) return;
      if (this.activeMenuEl && this.activeMenuEl.contains(e.target)) {
        return;
      }
      if (
        this.obsidianMenuEl &&
        this.obsidianMenuEl.contains(e.target)
      ) {
        return;
      }
      this.close();
    };
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (
        e.target &&
        e.target.classList &&
        e.target.classList.contains("td-filter-tab-input")
      ) {
        return;
      }
      if (
        this.obsidianMenuEl &&
        this.obsidianMenuEl.isConnected
      ) {
        return;
      }
      if (this.activeMenuCleanup) {
        this.closeActiveMenu();
        return;
      }
      this.close();
    };
    const onResize = () => {
      if (this.el) this.position();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    this.cleanup = () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
    };
  }

  position() {
    if (!this.el) return;
    const anchor = this.anchorEl;
    const viewEl = this.view.containerEl || this.view.contentEl;
    let refRect = viewEl.getBoundingClientRect();
    let parent = viewEl.parentElement;
    while ((!refRect.width || !refRect.height) && parent) {
      refRect = parent.getBoundingClientRect();
      if (refRect.width > 0 && refRect.height > 0) break;
      parent = parent.parentElement;
    }
    if (!refRect.width || !refRect.height) {
      refRect = {
        left: 0,
        top: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    }
    const margin = 8;
    const width = Math.max(
      240,
      Math.min(560, refRect.width - margin * 2)
    );
    this.el.style.width = `${width}px`;
    this.el.style.maxHeight = `${Math.max(
      220,
      refRect.height - margin * 2
    )}px`;

    const elRect = this.el.getBoundingClientRect();
    const anchorRect = anchor ? anchor.getBoundingClientRect() : null;
    const hasAnchor =
      anchorRect && (anchorRect.width > 0 || anchorRect.height > 0);
    let left;
    let top;
    if (hasAnchor) {
      left = anchorRect.right - elRect.width;
      top = anchorRect.bottom + 6;
      const minLeft = Math.max(margin, refRect.left + margin);
      const maxLeft = Math.min(
        window.innerWidth - elRect.width - margin,
        refRect.right - elRect.width - margin
      );
      if (left < minLeft) left = minLeft;
      if (maxLeft >= minLeft && left > maxLeft) left = maxLeft;
      if (top + elRect.height > window.innerHeight - margin) {
        const above = anchorRect.top - elRect.height - 6;
        top =
          above >= margin
            ? above
            : Math.max(
                margin,
                window.innerHeight - elRect.height - margin
              );
      }
    } else {
      left = refRect.left + margin;
      top = refRect.top + margin;
    }
    if (left < margin) left = margin;
    if (left + elRect.width > window.innerWidth - margin) {
      left = window.innerWidth - elRect.width - margin;
    }
    if (top < margin) top = margin;
    if (top + elRect.height > window.innerHeight - margin) {
      top = window.innerHeight - elRect.height - margin;
    }
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  getFilterRoot() {
    return this.view.plugin.getActiveProjectFilters();
  }

  render() {
    if (!this.bodyEl) return;
    this.closeActiveMenu();
    this.renderTabs();
    this.bodyEl.empty();
    this.renderGroup(this.bodyEl, this.getFilterRoot(), null, true);
  }

  renderTabs() {
    if (!this.tabsEl) return;
    this.tabsEl.empty();
    const plugin = this.view.plugin;
    const tabs = plugin.settings.projectFilterTabs || [];
    const activeId = plugin.settings.activeProjectFilterTabId;

    for (const tab of tabs) {
      const active = tab.id === activeId;
      const tabEl = this.tabsEl.createDiv({
        cls: "td-filter-tab" + (active ? " is-active" : ""),
        attr: { title: "双击重命名；右键复制" },
      });
      const labelEl = tabEl.createSpan({
        cls: "td-filter-tab-label",
        text: tab.name || "未命名",
      });
      labelEl.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        this.startRenameTab(tab, labelEl);
      });
      tabEl.addEventListener("click", async () => {
        if (tab.id === plugin.settings.activeProjectFilterTabId) {
          return;
        }
        plugin.settings.activeProjectFilterTabId = tab.id;
        await plugin.saveSettings();
        await plugin.syncProjectBoardBase().catch(() => {});
        this.view.renderBody();
        this.render();
      });
      tabEl.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const menu = new Menu();
        menu.addItem((item) => {
          item
            .setTitle("复制")
            .setIcon("copy")
            .onClick(async () => {
              await plugin.duplicateProjectFilterTab(tab.id);
              this.view.renderBody();
              this.render();
            });
        });
        menu.showAtMouseEvent(e);
        this.obsidianMenuEl = menu.dom || null;
      });
      const closeBtn = tabEl.createEl("button", {
        cls: "td-filter-tab-close",
        attr: {
          type: "button",
          "aria-label": "关闭并删除页签",
          title: "关闭并删除页签",
        },
      });
      setIcon(closeBtn, "x");
      closeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await plugin.deleteProjectFilterTab(tab.id);
        await plugin.syncProjectBoardBase().catch(() => {});
        this.view.renderBody();
        this.render();
      });
    }

    const addBtn = this.tabsEl.createEl("button", {
      cls: "td-filter-tab-add",
      attr: {
        type: "button",
        "aria-label": "新建筛选页签",
        title: "新建筛选页签",
      },
    });
    setIcon(addBtn, "plus");
    addBtn.addEventListener("click", async () => {
      await plugin.addProjectFilterTab();
      await plugin.syncProjectBoardBase().catch(() => {});
      this.view.renderBody();
      this.render();
    });
  }

  startRenameTab(tab, labelEl) {
    const tabEl = labelEl && labelEl.parentElement;
    if (!tabEl || tabEl.querySelector(".td-filter-tab-input")) return;
    labelEl.style.display = "none";
    const input = tabEl.createEl("input", {
      cls: "td-filter-tab-input",
      attr: { type: "text" },
    });
    const closeBtn = tabEl.querySelector(".td-filter-tab-close");
    if (closeBtn) {
      tabEl.insertBefore(input, closeBtn);
    }
    input.value = tab.name || "";
    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("dblclick", (e) => e.stopPropagation());
    let finished = false;
    const finish = async (save) => {
      if (finished) return;
      finished = true;
      const value = input.value.trim();
      if (save && value && value !== tab.name) {
        await this.view.plugin.renameProjectFilterTab(
          tab.id,
          value
        );
      }
      this.render();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        finish(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      }
    });
    input.addEventListener("blur", () => {
      finish(true);
    });
    window.setTimeout(() => {
      input.focus();
      input.select();
    }, 0);
  }

  apply() {
    if (this.applyTimer) {
      clearTimeout(this.applyTimer);
      this.applyTimer = null;
    }
    this.view.applyProjectFilters();
  }

  scheduleApply() {
    if (this.applyTimer) clearTimeout(this.applyTimer);
    this.applyTimer = window.setTimeout(() => {
      this.applyTimer = null;
      this.view.applyProjectFilters();
    }, 180);
  }

  renderGroup(container, group, parentGroup, isRoot) {
    const groupEl = container.createDiv({
      cls: "td-filter-group" + (isRoot ? " is-root" : " is-nested"),
    });

    const header = groupEl.createDiv({ cls: "td-filter-group-header" });
    this.createDropdown(header, {
      options: FILTER_CONJUNCTIONS,
      value: group.conjunction || "and",
      icon: "list-filter",
      className: "td-filter-conjunction-select",
      onChange: (val) => {
        group.conjunction = val;
        this.apply();
        this.render();
      },
    });
    if (!isRoot) {
      const deleteBtn = header.createEl("button", {
        cls: "td-filter-icon-btn",
        attr: {
          type: "button",
          "aria-label": "删除筛选器组",
          title: "删除筛选器组",
        },
      });
      setIcon(deleteBtn, "trash-2");
      deleteBtn.addEventListener("click", () => {
        if (!parentGroup) return;
        const children = parentGroup.children || [];
        const idx = children.indexOf(group);
        if (idx >= 0) children.splice(idx, 1);
        this.apply();
        this.render();
      });
    }

    const list = groupEl.createDiv({ cls: "td-filter-statements" });
    const children = group.children || (group.children = []);
    if (!children.length) {
      list.createDiv({
        cls: "td-filter-empty",
        text: "暂无筛选条件",
      });
    }
    children.forEach((child, index) => {
      const row = list.createDiv({
        cls: "td-filter-row" + (index === 0 ? " is-first" : ""),
      });
      const prefix = index === 0
        ? "条件"
        : group.conjunction === "or"
        ? "或"
        : "且";
      row.createSpan({ cls: "td-filter-prefix", text: prefix });
      if (child.type === "group") {
        this.renderGroup(row, child, group, false);
      } else {
        this.renderCondition(row, child, group);
      }
    });

    const actions = groupEl.createDiv({
      cls: "td-filter-group-actions",
    });
    const addConditionBtn = actions.createEl("button", {
      cls: "td-filter-add-btn",
      attr: { type: "button" },
    });
    setIcon(addConditionBtn, "plus");
    addConditionBtn.createSpan({ text: "添加筛选器" });
    addConditionBtn.addEventListener("click", () => {
      const listChildren = group.children || (group.children = []);
      listChildren.push({
        type: "condition",
        field: "path",
        operator: "startsWith",
        value: "",
      });
      this.apply();
      this.render();
    });
    const addGroupBtn = actions.createEl("button", {
      cls: "td-filter-add-btn",
      attr: { type: "button" },
    });
    setIcon(addGroupBtn, "plus");
    addGroupBtn.createSpan({ text: "添加筛选器组" });
    addGroupBtn.addEventListener("click", () => {
      const listChildren = group.children || (group.children = []);
      listChildren.push({
        type: "group",
        conjunction: "and",
        children: [],
      });
      this.apply();
      this.render();
    });
  }

  getStatusChoices() {
    const list =
      this.view.plugin &&
      this.view.plugin.statusOptions &&
      this.view.plugin.statusOptions.length
        ? this.view.plugin.statusOptions
        : DEFAULT_STATUS_OPTIONS;
    const choices = [
      {
        value: TASK_STATUS_ANY,
        label: "任意状态 (any)",
        icon: "list",
      },
    ];
    for (const s of list) {
      choices.push({
        value: s.symbol,
        label:
          s.label ||
          localizeStatusName(s.name, s.symbol, s.type),
        icon: STATUS_TYPE_ICONS[s.type] || "circle",
      });
    }
    return choices;
  }

  getFieldOptions() {
    const options = FILE_FILTER_FIELDS.map((f) => ({ ...f }));
    const noteProps =
      this.view.plugin && this.view.plugin.getNotePropertyOptions
        ? this.view.plugin.getNotePropertyOptions()
        : [];
    for (const prop of noteProps) {
      options.push({
        value: `note.${prop.name}`,
        label: prop.name,
        icon: prop.icon || "file-text",
      });
    }
    return options;
  }

  renderCondition(row, cond, group) {
    this.createDropdown(row, {
      options: this.getFieldOptions(),
      value: cond.field || "path",
      className: "td-filter-field-select",
      onChange: (val) => {
        const prevField = cond.field || "path";
        cond.field = val;
        const ops = getFileFilterOperators(val);
        if (!ops.some((o) => o.value === cond.operator)) {
          cond.operator = ops[0].value;
        }
        if (val === "taskStatus") {
          const choices = this.getStatusChoices();
          if (
            choices.length &&
            !choices.some((c) => c.value === cond.value)
          ) {
            cond.value = choices[0].value;
          }
        } else if (prevField === "taskStatus") {
          cond.value = "";
        }
        this.apply();
        this.render();
      },
    });

    const field = cond.field || "path";
    const operators = getFileFilterOperators(field);
    const operatorValue = operators.some(
      (o) => o.value === cond.operator
    )
      ? cond.operator
      : operators[0].value;
    this.createDropdown(row, {
      options: operators,
      value: operatorValue,
      className: "td-filter-operator-select",
      onChange: (val) => {
        cond.operator = val;
        this.apply();
        this.render();
      },
    });

    const op = operatorValue;
    if (field === "taskStatus") {
      const choices = this.getStatusChoices();
      let selected = cond.value;
      if (!choices.some((c) => c.value === selected)) {
        const resolved = this.view.plugin.resolveStatusFilterValue(
          cond.value
        );
        if (choices.some((c) => c.value === resolved)) {
          selected = resolved;
        } else {
          selected = choices.length ? choices[0].value : "";
        }
        cond.value = selected;
      }
      this.createDropdown(row, {
        options: choices,
        value: selected,
        className: "td-filter-status-select",
        onChange: (val) => {
          cond.value = val;
          this.apply();
        },
      });
    } else if (op === "isEmpty" || op === "isNotEmpty") {
      row.createSpan({
        cls: "td-filter-value td-filter-value-empty",
        text: "—",
      });
    } else {
      const input = row.createEl("input", {
        cls: "td-filter-value",
        attr: { type: "text", placeholder: "输入值…" },
      });
      input.value =
        cond.value === undefined || cond.value === null
          ? ""
          : String(cond.value);
      input.addEventListener("input", () => {
        cond.value = input.value;
        this.scheduleApply();
      });
    }

    const removeBtn = row.createEl("button", {
      cls: "td-filter-icon-btn td-filter-remove",
      attr: {
        type: "button",
        "aria-label": "删除筛选条件",
        title: "删除筛选条件",
      },
    });
    setIcon(removeBtn, "trash-2");
    removeBtn.addEventListener("click", () => {
      const children = group.children || [];
      const idx = children.indexOf(cond);
      if (idx >= 0) children.splice(idx, 1);
      this.apply();
      this.render();
    });
  }

  createDropdown(parent, opts) {
    const { options, value, onChange, className, icon } = opts;
    const wrap = parent.createDiv({
      cls: "td-filter-select " + (className || ""),
    });
    const trigger = wrap.createEl("button", {
      cls: "td-filter-select-trigger",
      attr: { type: "button" },
    });
    const iconEl = trigger.createSpan({
      cls: "td-filter-select-icon",
    });
    const labelEl = trigger.createSpan({
      cls: "td-filter-select-label",
    });
    const chevron = trigger.createSpan({
      cls: "td-filter-select-chevron",
    });
    setIcon(chevron, "chevron-down");

    let current = value;
    const update = () => {
      const opt =
        options.find((o) => o.value === current) || options[0];
      if (opt) {
        labelEl.setText(opt.label);
        if (opt.icon) setIcon(iconEl, opt.icon);
        else if (icon) setIcon(iconEl, icon);
      } else {
        labelEl.setText(String(current));
      }
    };
    update();

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (
        this.activeMenuEl &&
        this.activeMenuTrigger === trigger
      ) {
        this.closeActiveMenu();
        return;
      }
      this.openDropdownMenu(trigger, options, current, (val) => {
        current = val;
        update();
        onChange(val);
      });
    });
    return wrap;
  }

  openDropdownMenu(trigger, options, value, onSelect) {
    this.closeActiveMenu();
    const menu = document.body.createDiv({
      cls: "td-dropdown-menu td-filter-dropdown-menu",
    });
    menu.style.visibility = "hidden";
    this.activeMenuEl = menu;
    this.activeMenuTrigger = trigger;

    for (const opt of options) {
      const active = opt.value === value;
      const item = menu.createEl("button", {
        cls: "td-dropdown-item" + (active ? " is-active" : ""),
        attr: {
          type: "button",
          role: "option",
          "aria-selected": active ? "true" : "false",
        },
      });
      const itemIcon = item.createSpan({
        cls: "td-dropdown-item-icon",
      });
      if (opt.icon) setIcon(itemIcon, opt.icon);
      item.createSpan({
        cls: "td-dropdown-label",
        text: opt.label,
      });
      const check = item.createSpan({ cls: "td-dropdown-check" });
      if (active) setIcon(check, "check");
      item.addEventListener("click", () => {
        this.closeActiveMenu();
        onSelect(opt.value);
      });
    }

    const rect = trigger.getBoundingClientRect();
    const width = Math.max(150, Math.min(220, rect.width));
    menu.style.width = `${width}px`;
    const mrect = menu.getBoundingClientRect();
    const margin = 8;
    let left = rect.left;
    if (left + mrect.width > window.innerWidth - margin) {
      left = window.innerWidth - mrect.width - margin;
    }
    if (left < margin) left = margin;
    let top = rect.bottom + 4;
    if (top + mrect.height > window.innerHeight - margin) {
      const above = rect.top - mrect.height - 4;
      top =
        above >= margin
          ? above
          : Math.max(
              margin,
              window.innerHeight - mrect.height - margin
            );
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.visibility = "";

    const onDown = (e) => {
      if (menu.contains(e.target) || trigger.contains(e.target)) return;
      this.closeActiveMenu();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this.closeActiveMenu();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    this.activeMenuCleanup = () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }

  closeActiveMenu() {
    if (this.activeMenuCleanup) {
      this.activeMenuCleanup();
      this.activeMenuCleanup = null;
    }
    if (this.activeMenuEl) {
      this.activeMenuEl.remove();
      this.activeMenuEl = null;
    }
    this.activeMenuTrigger = null;
  }

  close() {
    if (this.applyTimer) {
      clearTimeout(this.applyTimer);
      this.applyTimer = null;
    }
    this.closeActiveMenu();
    this.obsidianMenuEl = null;
    if (this.cleanup) {
      this.cleanup();
      this.cleanup = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    if (this.onClosed) {
      try {
        this.onClosed();
      } catch {
        // 忽略关闭回调错误
      }
    }
  }
}

class CustomListPopover {
  constructor(app, view, anchorEl, onClosed, existingList) {
    this.app = app;
    this.view = view;
    this.anchorEl = anchorEl;
    this.onClosed = onClosed;
    this.existingList = existingList || null;
    this.el = null;
    this.nameInput = null;
    this.selectedIcon = existingList
      ? existingList.icon || "inbox"
      : "inbox";
    this.filters = existingList
      ? JSON.parse(JSON.stringify(existingList.filters))
      : null;
    this.iconGrid = null;
    this.bodyEl = null;
    this.submitBtn = null;
    this.deleteBtn = null;
    this.cleanup = null;
    this.activeMenuEl = null;
    this.activeMenuTrigger = null;
    this.activeMenuCleanup = null;
  }

  open() {
    if (this.el) return;
    const el = document.body.createDiv({
      cls: "td-filter-panel td-custom-list-panel",
    });
    this.el = el;
    el.style.visibility = "hidden";
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    const header = el.createDiv({ cls: "td-filter-panel-header" });
    const titleWrap = header.createDiv({
      cls: "td-filter-panel-title-wrap",
    });
    const titleRow = titleWrap.createDiv({
      cls: "td-filter-panel-title-row",
    });
    const titleIcon = titleRow.createSpan({
      cls: "td-filter-panel-title-icon",
    });
    setIcon(titleIcon, "list-plus");
    titleRow.createSpan({
      cls: "td-filter-panel-title",
      text: this.existingList
        ? `编辑清单「${this.existingList.name}」`
        : "新建自定义清单",
    });
    titleWrap.createDiv({
      cls: "td-filter-panel-subtitle",
      text: "用 Tasks 查询语法筛选任务；右键清单可再次编辑",
    });
    const closeBtn = header.createEl("button", {
      cls: "td-filter-icon-btn",
      attr: { type: "button", "aria-label": "关闭", title: "关闭" },
    });
    setIcon(closeBtn, "x");
    closeBtn.addEventListener("click", () => this.close());

    const nameField = el.createDiv({ cls: "td-clp-field" });
    nameField.createDiv({ cls: "td-addp-label", text: "清单名称" });
    this.nameInput = nameField.createEl("input", {
      cls: "td-addp-input",
      attr: { type: "text", placeholder: "例如：本周重点" },
    });
    this.nameInput.value = this.existingList
      ? this.existingList.name
      : "";

    const iconField = el.createDiv({ cls: "td-clp-field" });
    iconField.createDiv({ cls: "td-addp-label", text: "清单图标" });
    this.iconGrid = iconField.createDiv({ cls: "td-icon-grid" });
    this.renderIconGrid();

    this.bodyEl = el.createDiv({ cls: "td-filter-panel-body" });

    const footer = el.createDiv({ cls: "td-clp-footer" });
    if (this.existingList) {
      this.deleteBtn = footer.createEl("button", {
        cls: "td-ctx-danger td-clp-delete",
        attr: {
          type: "button",
          title: "删除该清单",
          "aria-label": "删除清单",
        },
      });
      setIcon(this.deleteBtn, "trash-2");
      this.deleteBtn.createSpan({ text: "删除清单" });
      this.deleteBtn.addEventListener("click", () => this.remove());
    }
    const cancelBtn = footer.createEl("button", {
      cls: "td-addp-cancel",
      text: "取消",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());
    this.submitBtn = footer.createEl("button", {
      cls: "td-addp-submit",
      text: this.existingList ? "保存修改" : "创建清单",
      attr: { type: "button" },
    });
    this.submitBtn.addEventListener("click", () => this.submit());

    this.renderFilter();
    this.position();
    el.style.visibility = "";
    window.requestAnimationFrame(() => {
      if (this.el) this.position();
    });

    const onPointerDown = (e) => {
      if (!this.el) return;
      if (this.el.contains(e.target)) return;
      if (this.activeMenuEl && this.activeMenuEl.contains(e.target)) {
        return;
      }
      this.close();
    };
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (this.activeMenuCleanup) {
        this.closeActiveMenu();
        return;
      }
      this.close();
    };
    const onResize = () => {
      if (this.el) this.position();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    this.cleanup = () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
    };

    window.setTimeout(() => {
      if (this.nameInput) this.nameInput.focus();
    }, 0);
  }

  renderIconGrid() {
    if (!this.iconGrid) return;
    this.iconGrid.empty();
    for (const iconName of TASK_LIST_ICONS) {
      const btn = this.iconGrid.createEl("button", {
        cls:
          "td-icon-option" +
          (this.selectedIcon === iconName ? " is-active" : ""),
        attr: { type: "button", title: iconName },
      });
      setIcon(btn, iconName);
      btn.addEventListener("click", () => {
        this.selectedIcon = iconName;
        this.renderIconGrid();
      });
    }
  }

  position() {
    if (!this.el) return;
    const anchor = this.anchorEl;
    const viewEl = this.view.containerEl || this.view.contentEl;
    let refRect = viewEl.getBoundingClientRect();
    let parent = viewEl.parentElement;
    while ((!refRect.width || !refRect.height) && parent) {
      refRect = parent.getBoundingClientRect();
      if (refRect.width > 0 && refRect.height > 0) break;
      parent = parent.parentElement;
    }
    if (!refRect.width || !refRect.height) {
      refRect = {
        left: 0,
        top: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    }
    const margin = 8;
    const width = Math.max(240, Math.min(520, refRect.width - margin * 2));
    this.el.style.width = `${width}px`;
    this.el.style.maxHeight = `${Math.max(
      220,
      refRect.height - margin * 2
    )}px`;

    const elRect = this.el.getBoundingClientRect();
    const anchorRect = anchor ? anchor.getBoundingClientRect() : null;
    const hasAnchor =
      anchorRect && (anchorRect.width > 0 || anchorRect.height > 0);
    let left;
    let top;
    if (hasAnchor) {
      left = anchorRect.right - elRect.width;
      top = anchorRect.bottom + 6;
      const minLeft = Math.max(margin, refRect.left + margin);
      const maxLeft = Math.min(
        window.innerWidth - elRect.width - margin,
        refRect.right - elRect.width - margin
      );
      if (left < minLeft) left = minLeft;
      if (maxLeft >= minLeft && left > maxLeft) left = maxLeft;
      if (top + elRect.height > window.innerHeight - margin) {
        const above = anchorRect.top - elRect.height - 6;
        top =
          above >= margin
            ? above
            : Math.max(
                margin,
                window.innerHeight - elRect.height - margin
              );
      }
    } else {
      left = refRect.left + margin;
      top = refRect.top + margin;
    }
    if (left < margin) left = margin;
    if (left + elRect.width > window.innerWidth - margin) {
      left = window.innerWidth - elRect.width - margin;
    }
    if (top < margin) top = margin;
    if (top + elRect.height > window.innerHeight - margin) {
      top = window.innerHeight - elRect.height - margin;
    }
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  getFilterRoot() {
    if (!this.filters) {
      this.filters = {
        type: "group",
        conjunction: "and",
        children: [
          {
            type: "condition",
            field: "status",
            operator: "is",
            value: "TODO",
          },
        ],
      };
    }
    return this.filters;
  }

  renderFilter() {
    if (!this.bodyEl) return;
    this.closeActiveMenu();
    this.bodyEl.empty();
    this.renderGroup(this.bodyEl, this.getFilterRoot(), null, true);
  }

  renderGroup(container, group, parentGroup, isRoot) {
    const groupEl = container.createDiv({
      cls: "td-filter-group" + (isRoot ? " is-root" : " is-nested"),
    });

    const header = groupEl.createDiv({ cls: "td-filter-group-header" });
    this.createDropdown(header, {
      options: FILTER_CONJUNCTIONS,
      value: group.conjunction || "and",
      icon: "list-filter",
      className: "td-filter-conjunction-select",
      onChange: (val) => {
        group.conjunction = val;
        this.renderFilter();
      },
    });
    if (!isRoot) {
      const deleteBtn = header.createEl("button", {
        cls: "td-filter-icon-btn",
        attr: {
          type: "button",
          "aria-label": "删除筛选器组",
          title: "删除筛选器组",
        },
      });
      setIcon(deleteBtn, "trash-2");
      deleteBtn.addEventListener("click", () => {
        if (!parentGroup) return;
        const children = parentGroup.children || [];
        const idx = children.indexOf(group);
        if (idx >= 0) children.splice(idx, 1);
        this.renderFilter();
      });
    }

    const list = groupEl.createDiv({ cls: "td-filter-statements" });
    const children = group.children || (group.children = []);
    if (!children.length) {
      list.createDiv({
        cls: "td-filter-empty",
        text: "暂无筛选条件",
      });
    }
    children.forEach((child, index) => {
      const row = list.createDiv({
        cls: "td-filter-row" + (index === 0 ? " is-first" : ""),
      });
      const prefix =
        index === 0
          ? "条件"
          : group.conjunction === "or"
          ? "或"
          : "且";
      row.createSpan({ cls: "td-filter-prefix", text: prefix });
      if (child.type === "group") {
        this.renderGroup(row, child, group, false);
      } else {
        this.renderCondition(row, child, group);
      }
    });

    const actions = groupEl.createDiv({
      cls: "td-filter-group-actions",
    });
    const addConditionBtn = actions.createEl("button", {
      cls: "td-filter-add-btn",
      attr: { type: "button" },
    });
    setIcon(addConditionBtn, "plus");
    addConditionBtn.createSpan({ text: "添加筛选器" });
    addConditionBtn.addEventListener("click", () => {
      const listChildren = group.children || (group.children = []);
      listChildren.push({
        type: "condition",
        field: "description",
        operator: "contains",
        value: "",
      });
      this.renderFilter();
    });
    const addGroupBtn = actions.createEl("button", {
      cls: "td-filter-add-btn",
      attr: { type: "button" },
    });
    setIcon(addGroupBtn, "plus");
    addGroupBtn.createSpan({ text: "添加筛选器组" });
    addGroupBtn.addEventListener("click", () => {
      const listChildren = group.children || (group.children = []);
      listChildren.push({
        type: "group",
        conjunction: "and",
        children: [],
      });
      this.renderFilter();
    });
  }

  getStatusChoices() {
    const options =
      this.view.plugin.statusOptions &&
      this.view.plugin.statusOptions.length
        ? this.view.plugin.statusOptions
        : DEFAULT_STATUS_OPTIONS;
    const seen = new Set();
    const choices = [];
    for (const s of options) {
      const type = s.type || "TODO";
      if (seen.has(type)) continue;
      seen.add(type);
      choices.push({
        value: type,
        label:
          s.label ||
          localizeStatusName(s.name, s.symbol, type),
        icon: STATUS_TYPE_ICONS[type] || "circle",
      });
    }
    return choices;
  }

  getTaskFilterOperators(field) {
    if (field === "priority") return TASK_PRIORITY_OPERATORS;
    if (field === "status") return TASK_STATUS_OPERATORS;
    if (field === "due" || field === "scheduled") {
      return TASK_DATE_OPERATORS;
    }
    return TASK_TEXT_OPERATORS;
  }

  renderCondition(row, cond, group) {
    this.createDropdown(row, {
      options: TASK_FILTER_FIELDS,
      value: cond.field || "description",
      className: "td-filter-field-select",
      onChange: (val) => {
        cond.field = val;
        const ops = this.getTaskFilterOperators(val);
        if (!ops.some((o) => o.value === cond.operator)) {
          cond.operator = ops[0].value;
        }
        if (val === "status") {
          cond.value = "TODO";
        } else if (val === "priority") {
          cond.value = "high";
        } else if (val === "due" || val === "scheduled") {
          cond.value = "";
        } else {
          cond.value = "";
        }
        this.renderFilter();
      },
    });

    const field = cond.field || "description";
    const operators = this.getTaskFilterOperators(field);
    const operatorValue = operators.some(
      (o) => o.value === cond.operator
    )
      ? cond.operator
      : operators[0].value;
    this.createDropdown(row, {
      options: operators,
      value: operatorValue,
      className: "td-filter-operator-select",
      onChange: (val) => {
        cond.operator = val;
        this.renderFilter();
      },
    });

    if (field === "priority") {
      this.createDropdown(row, {
        options: TASK_PRIORITY_VALUES,
        value: TASK_PRIORITY_VALUES.some(
          (v) => v.value === cond.value
        )
          ? cond.value
          : "high",
        className: "td-filter-status-select",
        onChange: (val) => {
          cond.value = val;
        },
      });
    } else if (field === "status") {
      const choices = this.getStatusChoices();
      const selected = choices.some((c) => c.value === cond.value)
        ? cond.value
        : choices.length
        ? choices[0].value
        : "TODO";
      cond.value = selected;
      this.createDropdown(row, {
        options: choices,
        value: selected,
        className: "td-filter-status-select",
        onChange: (val) => {
          cond.value = val;
        },
      });
    } else if (
      operatorValue === "hasDate" || operatorValue === "noDate"
    ) {
      row.createSpan({
        cls: "td-filter-value td-filter-value-empty",
        text: "—",
      });
    } else if (
      operatorValue === "on" ||
      operatorValue === "before" ||
      operatorValue === "onOrBefore" ||
      operatorValue === "after" ||
      operatorValue === "onOrAfter"
    ) {
      const parts =
        parseRelativeDateExpr(cond.value || "") || {
          mode: "relative",
          base: "今天",
          amount: 0,
          unit: "天",
        };
      let base = parts.mode === "absolute" ? "absolute" : parts.base;
      let amount =
        parts.mode === "relative" ? parts.amount || 0 : 0;
      let unit =
        parts.mode === "relative" ? parts.unit || "天" : "天";
      let absDate =
        parts.mode === "absolute" ? parts.date : "";
      const compose = () => {
        if (base === "absolute") {
          cond.value = absDate || "";
          return;
        }
        const n = parseInt(amount, 10) || 0;
        cond.value = n
          ? `${base}${n > 0 ? "+" : "-"}${Math.abs(n)}${unit}`
          : base;
      };
      compose();
      this.createDropdown(row, {
        options: DATE_BASE_OPTIONS,
        value: DATE_BASE_OPTIONS.some((o) => o.value === base)
          ? base
          : "今天",
        className: "td-filter-date-base",
        onChange: (val) => {
          base = val;
          if (val === "absolute" && !absDate) {
            absDate = todayString();
          }
          compose();
          this.renderFilter();
        },
      });
      if (base === "absolute") {
        const dateInput = row.createEl("input", {
          cls: "td-filter-value",
          attr: { type: "date" },
        });
        dateInput.value = absDate;
        dateInput.addEventListener("change", () => {
          absDate = dateInput.value || "";
          compose();
        });
      } else {
        const numInput = row.createEl("input", {
          cls: "td-filter-value td-filter-num",
          attr: {
            type: "number",
            placeholder: "0",
            title: "偏移量，可为负数（如 -1 表示往前 1 天）",
          },
        });
        numInput.value = String(amount);
        numInput.addEventListener("input", () => {
          amount = parseInt(numInput.value, 10) || 0;
          compose();
        });
        this.createDropdown(row, {
          options: DATE_OFFSET_UNITS,
          value: DATE_OFFSET_UNITS.some((u) => u.value === unit)
            ? unit
            : "天",
          className: "td-filter-unit-select",
          onChange: (val) => {
            unit = val;
            compose();
          },
        });
      }
    } else {
      const input = row.createEl("input", {
        cls: "td-filter-value",
        attr: { type: "text", placeholder: "输入值…" },
      });
      input.value = cond.value || "";
      input.addEventListener("input", () => {
        cond.value = input.value;
      });
    }

    const removeBtn = row.createEl("button", {
      cls: "td-filter-icon-btn td-filter-remove",
      attr: {
        type: "button",
        "aria-label": "删除筛选条件",
        title: "删除筛选条件",
      },
    });
    setIcon(removeBtn, "trash-2");
    removeBtn.addEventListener("click", () => {
      const children = group.children || [];
      const idx = children.indexOf(cond);
      if (idx >= 0) children.splice(idx, 1);
      this.renderFilter();
    });
  }

  createDropdown(parent, opts) {
    const { options, value, onChange, className, icon } = opts;
    const wrap = parent.createDiv({
      cls: "td-filter-select " + (className || ""),
    });
    const trigger = wrap.createEl("button", {
      cls: "td-filter-select-trigger",
      attr: { type: "button" },
    });
    const iconEl = trigger.createSpan({
      cls: "td-filter-select-icon",
    });
    const labelEl = trigger.createSpan({
      cls: "td-filter-select-label",
    });
    const chevron = trigger.createSpan({
      cls: "td-filter-select-chevron",
    });
    setIcon(chevron, "chevron-down");

    let current = value;
    const update = () => {
      const opt = options.find((o) => o.value === current);
      if (opt) {
        labelEl.setText(opt.label);
        if (opt.icon) setIcon(iconEl, opt.icon);
        else if (icon) setIcon(iconEl, icon);
      } else {
        labelEl.setText(String(current));
      }
    };
    update();

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (this.activeMenuTrigger === trigger) {
        this.closeActiveMenu();
        return;
      }
      this.openDropdownMenu(trigger, options, current, (val) => {
        current = val;
        update();
        onChange(val);
      });
    });
    return wrap;
  }

  openDropdownMenu(trigger, options, value, onSelect) {
    this.closeActiveMenu();
    const menu = document.body.createDiv({
      cls: "td-dropdown-menu td-filter-dropdown-menu",
    });
    menu.style.visibility = "hidden";
    this.activeMenuEl = menu;
    this.activeMenuTrigger = trigger;

    for (const opt of options) {
      const active = opt.value === value;
      const item = menu.createEl("button", {
        cls: "td-dropdown-item" + (active ? " is-active" : ""),
        attr: {
          type: "button",
          role: "option",
          "aria-selected": active ? "true" : "false",
        },
      });
      const itemIcon = item.createSpan({
        cls: "td-dropdown-item-icon",
      });
      if (opt.icon) setIcon(itemIcon, opt.icon);
      item.createSpan({
        cls: "td-dropdown-label",
        text: opt.label,
      });
      const check = item.createSpan({ cls: "td-dropdown-check" });
      if (active) setIcon(check, "check");
      item.addEventListener("click", () => {
        this.closeActiveMenu();
        onSelect(opt.value);
      });
    }

    const rect = trigger.getBoundingClientRect();
    const width = Math.max(150, Math.min(240, rect.width));
    menu.style.width = `${width}px`;
    const mrect = menu.getBoundingClientRect();
    const margin = 8;
    let left = rect.left;
    if (left + mrect.width > window.innerWidth - margin) {
      left = window.innerWidth - mrect.width - margin;
    }
    if (left < margin) left = margin;
    let top = rect.bottom + 4;
    if (top + mrect.height > window.innerHeight - margin) {
      const above = rect.top - mrect.height - 4;
      top =
        above >= margin
          ? above
          : Math.max(
              margin,
              window.innerHeight - mrect.height - margin
            );
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.visibility = "";

    const onDown = (e) => {
      if (menu.contains(e.target) || trigger.contains(e.target)) return;
      this.closeActiveMenu();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        this.closeActiveMenu();
      }
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    this.activeMenuCleanup = () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }

  closeActiveMenu() {
    if (this.activeMenuCleanup) {
      this.activeMenuCleanup();
      this.activeMenuCleanup = null;
    }
    if (this.activeMenuEl) {
      this.activeMenuEl.remove();
      this.activeMenuEl = null;
    }
    this.activeMenuTrigger = null;
  }

  async submit() {
    const name = (this.nameInput ? this.nameInput.value : "").trim();
    if (!name) {
      new Notice("请输入清单名称");
      if (this.nameInput) this.nameInput.focus();
      return;
    }
    try {
      if (this.existingList) {
        await this.view.plugin.updateCustomList(this.existingList.id, {
          name,
          icon: this.selectedIcon,
          filters: this.getFilterRoot(),
        });
        new Notice(`已更新清单「${name}」`);
      } else {
        await this.view.plugin.addCustomList(
          name,
          this.selectedIcon,
          this.getFilterRoot()
        );
        new Notice(`已创建清单「${name}」`);
      }
      this.close();
      this.view.renderBody();
    } catch (err) {
      new Notice(
        `${this.existingList ? "保存" : "创建"}失败：${
          err && err.message ? err.message : String(err)
        }`
      );
    }
  }

  async remove() {
    if (!this.existingList) return;
    const id = this.existingList.id;
    const name = this.existingList.name;
    try {
      await this.view.plugin.deleteCustomList(id);
      if (this.view.scope === `custom:${id}`) {
        this.view.scope = "all";
      }
      this.view.applyViewSettings();
      new Notice(`已删除清单「${name}」`);
      this.close();
      this.view.renderBody();
    } catch (err) {
      new Notice(
        `删除失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  close() {
    this.closeActiveMenu();
    this.obsidianMenuEl = null;
    if (this.cleanup) {
      this.cleanup();
      this.cleanup = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    if (this.onClosed) {
      try {
        this.onClosed();
      } catch {
        // 忽略关闭回调错误
      }
    }
  }
}

class AddTaskPopover {
  constructor(app, view, target, onClosed) {
    this.app = app;
    this.view = view;
    this.target = target;
    this.onClosed = onClosed;
    this.el = null;
    this.priority = "3";
    this.priorityButtons = new Map();
    this.descInput = null;
    this.detailInput = null;
    this.dueInput = null;
    this.scheduledInput = null;
    this.cleanup = null;
  }

  open() {
    if (this.el) return;
    const el = document.body.createDiv({ cls: "td-add-popover" });
    this.el = el;
    el.style.visibility = "hidden";
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    // 标题区
    const header = el.createDiv({ cls: "td-addp-header" });
    const titleWrap = header.createDiv({ cls: "td-addp-title-wrap" });
    titleWrap.createDiv({ cls: "td-addp-title", text: "添加任务" });
    titleWrap.createDiv({
      cls: "td-addp-target",
      text: this.target.label || this.target.path,
    });
    const closeBtn = header.createEl("button", {
      cls: "td-addp-close",
      attr: { type: "button", "aria-label": "关闭", title: "关闭" },
    });
    setIcon(closeBtn, "x");
    closeBtn.addEventListener("click", () => this.close());

    const form = el.createDiv({ cls: "td-addp-form" });

    // 任务描述
    const descField = form.createDiv({ cls: "td-addp-field" });
    descField.createDiv({ cls: "td-addp-label", text: "任务描述" });
    this.descInput = descField.createEl("input", {
      cls: "td-addp-input",
      attr: { type: "text", placeholder: "要做什么？" },
    });
    this.descInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.submit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      }
    });

    // 详情
    const detailField = form.createDiv({ cls: "td-addp-field" });
    detailField.createDiv({ cls: "td-addp-label", text: "详情" });
    this.detailInput = detailField.createEl("textarea", {
      cls: "td-addp-textarea",
      attr: {
        rows: "3",
        placeholder: "补充说明（可选）…",
      },
    });
    this.detailInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.submit();
      } else if (e.key === "Escape") {
        e.preventDefault();
        this.close();
      }
    });
    detailField.createDiv({
      cls: "td-addp-hint",
      text: "详情会自动作为缩进段落写入任务下方",
    });

    // 优先级
    const prioField = form.createDiv({ cls: "td-addp-field" });
    prioField.createDiv({ cls: "td-addp-label", text: "优先级" });
    const prioGrid = prioField.createDiv({ cls: "td-addp-prio-grid" });
    for (const opt of PRIORITY_OPTIONS) {
      const btn = prioGrid.createEl("button", {
        cls:
          "td-addp-prio-chip" + (opt.value === "3" ? " is-active" : ""),
        attr: { type: "button" },
      });
      if (opt.symbol) {
        btn.createSpan({ cls: "td-addp-prio-symbol", text: opt.symbol });
      }
      btn.createSpan({ text: opt.label });
      btn.addEventListener("click", () => {
        this.priority = opt.value;
        for (const [val, b] of this.priorityButtons) {
          b.classList.toggle("is-active", val === opt.value);
        }
      });
      this.priorityButtons.set(opt.value, btn);
    }

    // 截止时间
    this.dueInput = this.createDateField(form, "📅 截止时间");

    // 计划时间
    this.scheduledInput = this.createDateField(form, "⏳ 计划时间");

    // 底部按钮
    const footer = el.createDiv({ cls: "td-addp-footer" });
    const cancelBtn = footer.createEl("button", {
      cls: "td-addp-cancel",
      text: "取消",
      attr: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => this.close());
    const submitBtn = footer.createEl("button", {
      cls: "td-addp-submit",
      text: "添加任务",
      attr: { type: "button" },
    });
    submitBtn.addEventListener("click", () => this.submit());

    this.position();
    el.style.visibility = "";
    window.requestAnimationFrame(() => this.position());

    const onPointerDown = (e) => {
      if (this.el && !this.el.contains(e.target)) this.close();
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") this.close();
    };
    const onResize = () => this.position();
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("resize", onResize);
    this.cleanup = () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("resize", onResize);
    };

    window.setTimeout(() => {
      if (this.descInput) this.descInput.focus();
    }, 0);
  }

  createDateField(parent, label) {
    const field = parent.createDiv({ cls: "td-addp-field" });
    field.createDiv({ cls: "td-addp-label", text: label });
    const row = field.createDiv({ cls: "td-addp-date-row" });
    const input = row.createEl("input", {
      cls: "td-addp-date",
      attr: { type: "date", "aria-label": label },
    });
    const todayBtn = row.createEl("button", {
      cls: "td-addp-mini",
      text: "今天",
      attr: { type: "button" },
    });
    todayBtn.addEventListener("click", () => {
      input.value = todayString();
    });
    const clearBtn = row.createEl("button", {
      cls: "td-addp-mini",
      text: "清除",
      attr: { type: "button" },
    });
    clearBtn.addEventListener("click", () => {
      input.value = "";
    });
    return input;
  }

  position() {
    if (!this.el) return;
    const anchor = this.view.addBtn;
    const viewEl = this.view.containerEl || this.view.contentEl;
    let refRect = viewEl.getBoundingClientRect();
    // 如果视图容器暂时不可见，向上找一个可见的侧边栏容器作为边界
    let parent = viewEl.parentElement;
    while ((!refRect.width || !refRect.height) && parent) {
      refRect = parent.getBoundingClientRect();
      if (refRect.width > 0 && refRect.height > 0) break;
      parent = parent.parentElement;
    }
    if (!refRect.width || !refRect.height) {
      refRect = {
        left: 0,
        top: 0,
        width: window.innerWidth,
        height: window.innerHeight,
      };
    }

    const margin = 8;
    const width = Math.max(
      220,
      Math.min(340, refRect.width - margin * 2)
    );
    this.el.style.width = `${width}px`;
    this.el.style.maxHeight = `${Math.max(200, refRect.height - margin * 2)}px`;

    const elRect = this.el.getBoundingClientRect();
    const anchorRect = anchor ? anchor.getBoundingClientRect() : null;
    const hasAnchor =
      anchorRect && (anchorRect.width > 0 || anchorRect.height > 0);

    let left;
    let top;
    if (hasAnchor) {
      // 紧贴「添加任务」按钮下方，右对齐按钮边缘（类似右键菜单）
      left = anchorRect.right - elRect.width;
      top = anchorRect.bottom + 6;
      const minLeft = Math.max(margin, refRect.left + margin);
      const maxLeft = Math.min(
        window.innerWidth - elRect.width - margin,
        refRect.right - elRect.width - margin
      );
      if (left < minLeft) left = minLeft;
      if (maxLeft >= minLeft && left > maxLeft) left = maxLeft;
      if (top + elRect.height > window.innerHeight - margin) {
        const aboveTop = anchorRect.top - elRect.height - 6;
        if (aboveTop >= margin) top = aboveTop;
        else top = Math.max(margin, window.innerHeight - elRect.height - margin);
      }
    } else {
      // 兜底：贴近侧边栏右上角
      left = refRect.right - elRect.width - margin;
      top = refRect.top + margin;
    }

    if (left < margin) left = margin;
    if (left + elRect.width > window.innerWidth - margin) {
      left = window.innerWidth - elRect.width - margin;
    }
    if (top < margin) top = margin;
    if (top + elRect.height > window.innerHeight - margin) {
      top = window.innerHeight - elRect.height - margin;
    }
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
  }

  async submit() {
    const desc = (this.descInput ? this.descInput.value : "").trim();
    if (!desc) {
      new Notice("请输入任务描述");
      if (this.descInput) this.descInput.focus();
      return;
    }
    const detailLines = (this.detailInput ? this.detailInput.value : "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const due = this.dueInput ? this.dueInput.value : "";
    const scheduled = this.scheduledInput ? this.scheduledInput.value : "";

    let line = `- [ ] ${desc}`;
    if (this.priority && this.priority !== "3") {
      line = applyPriorityChange(line, this.priority);
    }
    if (scheduled && /^\d{4}-\d{2}-\d{2}$/.test(scheduled)) {
      line = applyDateChange(line, "⏳", scheduled);
    }
    if (due && /^\d{4}-\d{2}-\d{2}$/.test(due)) {
      line = applyDateChange(line, "📅", due);
    }

    const block = [line];
    for (const detail of detailLines) {
      block.push(`\t${detail}`);
    }

    try {
      const writtenPath = await this.view.plugin.appendTaskBlocks(
        this.target.path,
        [block]
      );
      new Notice(`已添加任务到 ${basename(writtenPath)}`);
      this.close();
      this.view.plugin.refreshViews();
    } catch (err) {
      new Notice(
        `添加失败：${err && err.message ? err.message : String(err)}`
      );
    }
  }

  close() {
    if (this.cleanup) {
      this.cleanup();
      this.cleanup = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    if (this.onClosed) {
      try {
        this.onClosed();
      } catch {
        // 忽略关闭回调错误
      }
    }
  }
}

class TasksDashboardSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("任务范围")
      .setDesc(
        "看板只显示通过「项目筛选器」的文件中的任务；任务级的过滤请在自定义清单中配置。"
      );

    new Setting(containerEl)
      .setName("任务 Inbox 文件")
      .setDesc(
        "未选中项目文件时，「添加任务」会追加到该文件末尾。填写仓库内相对路径，如 path/to/inbox.md"
      )
      .addText((text) => {
        text.inputEl.addClass("td-setting-input");
        text
          .setPlaceholder(DEFAULT_INBOX)
          .setValue(this.plugin.settings.inboxPath || "")
          .onChange(async (value) => {
            this.plugin.settings.inboxPath = value;
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName("项目看板 Base 文件")
      .setDesc(
        "项目看板使用的 .base 文件路径。留空时不会复用已有 Base 文件，首次打开看板会在仓库根目录创建「项目看板.base」（重名自动加后缀），并把生成的路径写回此处；插件会把项目筛选器的结果写入该文件的 filters，并移除各视图内旧的 filters。"
      )
      .addText((text) => {
        text.inputEl.addClass("td-setting-input");
        text
          .setPlaceholder("例如 0-Task/Project看板.base")
          .setValue(this.plugin.settings.projectBoardBasePath || "")
          .onChange(async (value) => {
            this.plugin.settings.projectBoardBasePath = value;
            await this.plugin.saveSettings();
          });
      });
  }
}

module.exports = class TasksDashboardPlugin extends Plugin {
  async onload() {
    addIcon(CUSTOM_ICON_ID, CUSTOM_ICON_SVG);

    const data = await this.loadData();
    this.settings = Object.assign(
      {
        inboxPath: DEFAULT_INBOX,
        groupBy: "none",
        sortBy: "default",
        sortDir: "asc",
        showCompleted: false,
        viewMode: "list",
        calendarDateField: "due",
        timelineRowHeight: 36,
        timelineColorBy: "project",
        panesSwapped: false,
        projectBoardBasePath: "",
        customLists: [],
        projectFilters: createDefaultProjectFilters(),
      },
      data || {}
    );
    if (
      !this.settings.viewSettingsMap ||
      typeof this.settings.viewSettingsMap !== "object" ||
      !Object.keys(this.settings.viewSettingsMap).length
    ) {
      this.settings.viewSettingsMap = {
        all: {
          viewMode: this.settings.viewMode || "list",
          groupBy: this.settings.groupBy || "none",
          sortBy: this.settings.sortBy || "default",
          sortDir: this.settings.sortDir || "asc",
          showCompleted: !!this.settings.showCompleted,
          calendarDateField:
            this.settings.calendarDateField || "due",
          timelineColorBy:
            this.settings.timelineColorBy || "project",
        },
      };
    }
    this.ensureFilterTabs();

    this.registerView(VIEW_TYPE, (leaf) => new TasksDashboardView(leaf, this));

    this.addRibbonIcon(CUSTOM_ICON_ID, "打开任务看板", () =>
      this.activateView()
    );

    this.addCommand({
      id: "open-tasks-dashboard",
      name: "打开任务看板",
      callback: () => this.activateView(),
    });

    this.addSettingTab(new TasksDashboardSettingTab(this.app, this));

    this.registerEvent(
      this.app.workspace.on("obsidian-tasks-plugin:cache-update", () =>
        this.refreshViews()
      )
    );
  }

  onunload() {
    this.app.workspace.detachLeavesOfType(VIEW_TYPE);
  }

  async saveSettings() {
    try {
      if (
        Array.isArray(this.settings.projectFilterTabs) &&
        this.settings.projectFilterTabs.length
      ) {
        const active = this.getActiveFilterTab();
        if (active && active.filters) {
          this.settings.projectFilters = active.filters;
        }
      }
    } catch {
      // 忽略同步错误
    }
    await this.saveData(this.settings);
  }

  ensureFilterTabs() {
    if (!this.settings) return;
    if (
      !Array.isArray(this.settings.projectFilterTabs) ||
      !this.settings.projectFilterTabs.length
    ) {
      const initialFilters =
        this.settings.projectFilters &&
        typeof this.settings.projectFilters === "object"
          ? this.settings.projectFilters
          : createDefaultProjectFilters();
      const tab = {
        id: createFilterTabId(),
        name: "默认",
        filters: initialFilters,
      };
      this.settings.projectFilterTabs = [tab];
      this.settings.activeProjectFilterTabId = tab.id;
    }
    const tabs = this.settings.projectFilterTabs;
    for (const tab of tabs) {
      if (!tab.id) tab.id = createFilterTabId();
      if (!tab.name) tab.name = "未命名";
      if (
        !tab.filters ||
        typeof tab.filters !== "object" ||
        tab.filters.type !== "group"
      ) {
        tab.filters = createEmptyFilterTree();
      }
    }
    if (
      !tabs.some(
        (tab) =>
          tab.id === this.settings.activeProjectFilterTabId
      )
    ) {
      this.settings.activeProjectFilterTabId = tabs[0].id;
    }
    this.settings.projectFilters = this.getActiveFilterTab().filters;
  }

  getActiveFilterTab() {
    if (
      !Array.isArray(this.settings.projectFilterTabs) ||
      !this.settings.projectFilterTabs.length
    ) {
      this.ensureFilterTabs();
    }
    const tabs = this.settings.projectFilterTabs || [];
    let tab = tabs.find(
      (t) => t.id === this.settings.activeProjectFilterTabId
    );
    if (!tab) {
      tab = tabs[0];
      if (tab) this.settings.activeProjectFilterTabId = tab.id;
    }
    return tab;
  }

  getActiveProjectFilters() {
    const tab = this.getActiveFilterTab();
    if (!tab) return createEmptyFilterTree();
    if (
      !tab.filters ||
      typeof tab.filters !== "object" ||
      tab.filters.type !== "group"
    ) {
      tab.filters = createEmptyFilterTree();
    }
    return tab.filters;
  }

  async addProjectFilterTab() {
    const tabs = this.settings.projectFilterTabs || [];
    let index = tabs.length + 1;
    let name = `筛选 ${index}`;
    while (tabs.some((t) => t.name === name)) {
      index++;
      name = `筛选 ${index}`;
    }
    const tab = {
      id: createFilterTabId(),
      name,
      filters: createEmptyFilterTree(),
    };
    tabs.push(tab);
    this.settings.projectFilterTabs = tabs;
    this.settings.activeProjectFilterTabId = tab.id;
    await this.saveSettings();
    return tab;
  }

  async renameProjectFilterTab(id, name) {
    const tabs = this.settings.projectFilterTabs || [];
    const tab = tabs.find((t) => t.id === id);
    if (!tab) return;
    const trimmed = String(name || "").trim();
    if (trimmed) tab.name = trimmed;
    await this.saveSettings();
  }

  async duplicateProjectFilterTab(id) {
    const tabs = this.settings.projectFilterTabs || [];
    const source = tabs.find((t) => t.id === id);
    if (!source) return null;
    const baseName = String(source.name || "未命名").trim() || "未命名";
    let name = `${baseName} 副本`;
    let index = 2;
    while (tabs.some((t) => t.name === name)) {
      name = `${baseName} 副本 ${index}`;
      index++;
    }
    let filters;
    try {
      filters = JSON.parse(JSON.stringify(source.filters));
    } catch {
      filters = createEmptyFilterTree();
    }
    if (!filters || typeof filters !== "object" || filters.type !== "group") {
      filters = createEmptyFilterTree();
    }
    const clone = {
      id: createFilterTabId(),
      name,
      filters,
    };
    tabs.push(clone);
    this.settings.projectFilterTabs = tabs;
    this.settings.activeProjectFilterTabId = clone.id;
    await this.saveSettings();
    await this.syncProjectBoardBase().catch(() => {});
    return clone;
  }

  async deleteProjectFilterTab(id) {
    const tabs = this.settings.projectFilterTabs || [];
    const index = tabs.findIndex((t) => t.id === id);
    if (index < 0) return;
    tabs.splice(index, 1);
    if (!tabs.length) {
      const tab = {
        id: createFilterTabId(),
        name: "默认",
        filters: createEmptyFilterTree(),
      };
      tabs.push(tab);
      this.settings.activeProjectFilterTabId = tab.id;
    } else if (this.settings.activeProjectFilterTabId === id) {
      const next = tabs[Math.min(index, tabs.length - 1)];
      this.settings.activeProjectFilterTabId = next.id;
    }
    this.settings.projectFilterTabs = tabs;
    await this.saveSettings();
  }

  getTasksApi() {
    const tasksPlugin =
      this.app.plugins && this.app.plugins.plugins
        ? this.app.plugins.plugins["obsidian-tasks-plugin"]
        : null;
    if (!tasksPlugin) {
      throw new Error("未找到 Tasks 插件，请先启用 obsidian-tasks-plugin");
    }
    if (!tasksPlugin.apiV1) {
      throw new Error("当前 Tasks 插件未提供 apiV1 外部接口");
    }
    return tasksPlugin.apiV1;
  }

  async getStatusOptions() {
    const tasksPlugin =
      this.app.plugins && this.app.plugins.plugins
        ? this.app.plugins.plugins["obsidian-tasks-plugin"]
        : null;
    let raw = null;
    try {
      if (tasksPlugin && typeof tasksPlugin.loadData === "function") {
        const data = await tasksPlugin.loadData();
        if (data && data.statusSettings) {
          raw = [
            ...(data.statusSettings.coreStatuses || []),
            ...(data.statusSettings.customStatuses || []),
          ];
        }
      }
    } catch (e) {
      raw = null;
    }

    const options = [];
    if (raw && raw.length) {
      const seen = new Set();
      for (const status of raw) {
        if (
          !status ||
          typeof status.symbol !== "string" ||
          status.symbol.length === 0
        ) {
          continue;
        }
        if (seen.has(status.symbol)) continue;
        seen.add(status.symbol);
        options.push({
          symbol: status.symbol,
          label: localizeStatusName(
            status.name,
            status.symbol,
            status.type
          ),
          type: status.type || "TODO",
          nextStatusSymbol: status.nextStatusSymbol,
        });
      }
    }

    const statusOptions =
      options.length > 0
        ? options
        : DEFAULT_STATUS_OPTIONS.map((s) => ({ ...s }));
    this.statusOptions = statusOptions;
    return statusOptions;
  }

  resolveStatusFilterValue(value) {
    if (value === undefined || value === null || value === "") {
      return value;
    }
    const options =
      this.statusOptions && this.statusOptions.length
        ? this.statusOptions
        : DEFAULT_STATUS_OPTIONS;
    if (options.some((s) => s.type === value)) return value;
    const bySymbol = options.find((s) => s.symbol === value);
    if (bySymbol && bySymbol.type) return bySymbol.type;
    if (Object.prototype.hasOwnProperty.call(STATUS_ORDER, value)) {
      return value;
    }
    return value;
  }

  collectTaskStatusFilterTypes(node, result) {
    if (!node) return;
    if (node.type === "condition") {
      if (node.field !== "taskStatus") return;
      const op = node.operator || "contains";
      if (op === "isEmpty" || op === "isNotEmpty") return;
      if (
        node.value === undefined ||
        node.value === null ||
        String(node.value) === ""
      ) {
        return;
      }
      const type = this.resolveStatusFilterValue(node.value);
      if (type) result.add(type);
      return;
    }
    for (const child of node.children || []) {
      this.collectTaskStatusFilterTypes(child, result);
    }
  }

  getTaskStatusFileSets(statusTypes) {
    const result = new Map();
    if (!statusTypes || !statusTypes.size) return result;
    let api;
    try {
      api = this.getTasksApi();
    } catch {
      return result;
    }
    for (const type of statusTypes) {
      try {
        let query;
        if (type === TASK_STATUS_ANY) {
          // 任意状态：跟随「显示已完成」开关的任务池
          query = this.buildViewQuery();
        } else {
          query = `(status.type is ${type})`;
        }
        const tasks = api.queryTasks(query || "");
        const paths = new Set();
        for (const task of tasks) {
          if (task && task.path) paths.add(task.path);
        }
        result.set(type, paths);
      } catch {
        result.set(type, new Set());
      }
    }
    return result;
  }

  getNotePropertyOptions() {
    const result = [];
    try {
      const manager = this.app.metadataTypeManager;
      const all =
        manager && typeof manager.getAllProperties === "function"
          ? manager.getAllProperties()
          : null;
      if (!all) return result;
      const excluded = new Set([
        "aliases",
        "cssclasses",
        "tags",
        "position",
      ]);
      const names = Object.keys(all)
        .filter((name) => name && !excluded.has(name))
        .sort((a, b) => a.localeCompare(b, "zh"));
      for (const name of names) {
        const info = all[name] || {};
        const widget = info.widget || "";
        let icon = "file-text";
        if (widget === "date" || widget === "datetime") icon = "calendar";
        else if (widget === "checkbox") icon = "check";
        else if (widget === "number") icon = "hash";
        else if (widget === "tags" || widget === "multitext") icon = "file-text";
        result.push({ name, icon });
      }
    } catch {
      // 忽略属性读取错误
    }
    return result;
  }

  getFileFilterProps(file, statusFileSets) {
    const cache = this.app.metadataCache.getFileCache(file);
    const tags = [];
    if (cache) {
      if (Array.isArray(cache.tags)) {
        for (const t of cache.tags) {
          if (t && t.tag) tags.push(t.tag);
        }
      }
      const fmTags = cache.frontmatter && cache.frontmatter.tags;
      if (Array.isArray(fmTags)) {
        tags.push(...fmTags.map((t) => String(t)));
      } else if (typeof fmTags === "string") {
        tags.push(...fmTags.split(/[,\s]+/).filter(Boolean));
      }
    }
    const noteProps = {};
    const frontmatter =
      cache && cache.frontmatter ? cache.frontmatter : null;
    if (frontmatter) {
      for (const [key, value] of Object.entries(frontmatter)) {
        if (key === "position") continue;
        noteProps[key] = normalizeFilterPropValue(value);
      }
    }
    const statusSet = new Set();
    if (statusFileSets) {
      const options =
        this.statusOptions && this.statusOptions.length
          ? this.statusOptions
          : DEFAULT_STATUS_OPTIONS;
      for (const [type, paths] of statusFileSets) {
        if (!paths.has(file.path)) continue;
        statusSet.add(type);
        for (const opt of options) {
          if (opt.type === type && opt.symbol != null) {
            statusSet.add(opt.symbol);
          }
        }
      }
    }
    return {
      path: file.path || "",
      ext: (file.extension || "").toLowerCase(),
      name: file.basename || file.name || "",
      folder: dirname(file.path) || "",
      tags: tags.join(" "),
      taskStatus: statusSet,
      noteProps,
    };
  }

  getProjectFiles() {
    const files = this.app.vault.getMarkdownFiles();
    const filters = this.getActiveProjectFilters();
    if (!filters || !countActiveFilterConditions(filters)) {
      return files.slice();
    }

    const statusTypes = new Set();
    this.collectTaskStatusFilterTypes(filters, statusTypes);
    const statusFileSets = this.getTaskStatusFileSets(statusTypes);

    return files.filter((file) => {
      const props = this.getFileFilterProps(file, statusFileSets);
      const result = evaluateFileFilterNode(props, filters);
      return result === null ? true : result;
    });
  }

  getProjectBoardBasePath() {
    const configured = (this.settings.projectBoardBasePath || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (configured) return configured;
    return DEFAULT_PROJECT_BOARD_BASE;
  }

  getAvailableProjectBoardBasePath() {
    const exists = (path) =>
      !!this.app.vault.getAbstractFileByPath(path);
    const dot = DEFAULT_PROJECT_BOARD_BASE.lastIndexOf(".");
    const stem = DEFAULT_PROJECT_BOARD_BASE.slice(0, dot);
    const ext = DEFAULT_PROJECT_BOARD_BASE.slice(dot);
    let candidate = DEFAULT_PROJECT_BOARD_BASE;
    let index = 1;
    while (exists(candidate)) {
      candidate = `${stem} ${index}${ext}`;
      index++;
    }
    return candidate;
  }

  buildProjectBoardFilters(projectFiles) {
    const paths = projectFiles
      .map((f) => (typeof f === "string" ? f : f.path))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "zh"));
    if (!paths.length) {
      return {
        and: ['file.path == "__tasks_dashboard_no_project_files__"'],
      };
    }
    return {
      or: paths.map((p) => {
        const escaped = p.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        return `file.path == "${escaped}"`;
      }),
    };
  }

  async syncProjectBoardBase(forceCreate = false) {
    const run = () => this._syncProjectBoardBaseNow(forceCreate);
    const prev = this._projectBoardSync || Promise.resolve();
    const next = prev.catch(() => {}).then(run);
    this._projectBoardSync = next;
    return next;
  }

  async _syncProjectBoardBaseNow(forceCreate = false) {
    const configured = (this.settings.projectBoardBasePath || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    let path = configured;
    if (!path) {
      if (!forceCreate) return null;
      path = this.getAvailableProjectBoardBasePath();
    }
    const desiredFilters = this.buildProjectBoardFilters(
      this.getProjectFiles()
    );
    let file = configured
      ? this.app.vault.getAbstractFileByPath(path)
      : null;
    if (!file) {
      if (!forceCreate) return null;
      const content = stringifyYaml({
        filters: desiredFilters,
        views: [
          {
            type: "table",
            name: "项目看板",
            order: ["file.name"],
          },
        ],
      });
      const dir = dirname(path);
      if (dir) {
        const folder = this.app.vault.getAbstractFileByPath(dir);
        if (!folder) {
          try {
            await this.app.vault.createFolder(dir);
          } catch {
            // 目录已存在或无法创建，后面 create 会给出明确错误
          }
        }
      }
      file = await this.app.vault.create(path, content);
      if (!configured) {
        this.settings.projectBoardBasePath = path;
        await this.saveSettings();
      }
      return file.path;
    }
    if (!(file instanceof TFile)) return null;
    let changed = false;
    await this.app.vault.process(file, (data) => {
      let parsed;
      try {
        parsed = parseYaml(data);
      } catch (err) {
        throw new Error(
          `Base 文件 YAML 解析失败：${
            err && err.message ? err.message : String(err)
          }`
        );
      }
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        parsed = {};
      }
      if (!Array.isArray(parsed.views) || !parsed.views.length) {
        parsed.views = [
          { type: "table", name: "项目看板", order: ["file.name"] },
        ];
        changed = true;
      }
      for (const view of parsed.views) {
        if (
          view &&
          typeof view === "object" &&
          Object.prototype.hasOwnProperty.call(view, "filters")
        ) {
          delete view.filters;
          changed = true;
        }
      }
      if (
        JSON.stringify(parsed.filters) !== JSON.stringify(desiredFilters)
      ) {
        parsed.filters = desiredFilters;
        changed = true;
      }
      if (!changed) return data;
      return stringifyYaml(parsed);
    });
    return changed ? path : null;
  }

  buildViewQuery() {
    // 全局任务池基准查询：由「显示已完成」开关决定。
    // 关闭：只显示未完成（Tasks 的 not done = TODO / IN_PROGRESS / ON_HOLD）；
    // 开启：显示全部任务，包含已完成与已取消。
    return this.settings.showCompleted ? "" : "(not done)";
  }

  queryTasks() {
    return this.getTasksApi().queryTasks(this.buildViewQuery());
  }

  serializeTaskFilters(node) {
    return serializeTaskNodeToLines(node);
  }

  getCustomListTasks(list) {
    if (!list) return [];
    const base = this.buildViewQuery();
    const filterLines = this.serializeTaskFilters(list.filters);
    const query = filterLines.length
      ? base
        ? `${base}\n${filterLines.join("\n")}`
        : filterLines.join("\n")
      : base;
    if (!query) return [];
    try {
      return this.getTasksApi().queryTasks(query);
    } catch {
      return [];
    }
  }

  async addCustomList(name, icon, filters) {
    const lists = Array.isArray(this.settings.customLists)
      ? this.settings.customLists
      : (this.settings.customLists = []);
    const tab = {
      id: createFilterTabId(),
      name: String(name || "").trim() || "新清单",
      icon: icon || "inbox",
      filters: filters || createEmptyFilterTree(),
    };
    lists.push(tab);
    await this.saveSettings();
    return tab;
  }

  async updateCustomList(id, patch) {
    const lists = Array.isArray(this.settings.customLists)
      ? this.settings.customLists
      : [];
    const list = lists.find((l) => l.id === id);
    if (!list) return null;
    if (patch && patch.name !== undefined) {
      list.name = String(patch.name).trim() || list.name;
    }
    if (patch && patch.icon !== undefined) {
      list.icon = patch.icon;
    }
    if (patch && patch.filters !== undefined) {
      list.filters = patch.filters;
    }
    await this.saveSettings();
    return list;
  }

  async deleteCustomList(id) {
    const lists = Array.isArray(this.settings.customLists)
      ? this.settings.customLists
      : [];
    const index = lists.findIndex((l) => l.id === id);
    if (index < 0) return;
    lists.splice(index, 1);
    this.settings.customLists = lists;
    await this.saveSettings();
  }

  getInboxPath() {
    return (this.settings.inboxPath || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
  }

  resolveTaskFile(path) {
    if (!path) return null;
    const direct = this.app.vault.getAbstractFileByPath(path);
    if (direct instanceof TFile) return direct;
    const withMd = /\.md$/i.test(path) ? path : `${path}.md`;
    const fileWithMd = this.app.vault.getAbstractFileByPath(withMd);
    if (fileWithMd instanceof TFile) return fileWithMd;
    const link = this.app.metadataCache.getFirstLinkpathDest(path, "");
    if (link instanceof TFile) return link;
    return null;
  }

  async appendTaskBlocks(targetPath, blocks) {
    const path = (targetPath || "")
      .trim()
      .replace(/\\/g, "/")
      .replace(/^\/+/, "");
    if (!path) {
      throw new Error("未设置任务 Inbox 文件，请到插件设置中填写");
    }
    const file = this.resolveTaskFile(path);
    if (!file) throw new Error(`目标文件不存在：${path}`);

    const allLines = [];
    for (const block of blocks) {
      allLines.push(...block);
    }
    await this.app.vault.process(file, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const blockText = allLines.join(eol);
      if (data.length === 0) return blockText + eol;
      if (data.endsWith("\n") || data.endsWith("\r")) {
        return data + blockText + eol;
      }
      return data + eol + blockText + eol;
    });
    return file.path;
  }

  async appendTasks(targetPath, descriptions) {
    return this.appendTaskBlocks(
      targetPath,
      descriptions.map((desc) => [`- [ ] ${desc}`])
    );
  }

  async toggleTask(task) {
    const api = this.getTasksApi();
    const file = this.app.vault.getAbstractFileByPath(task.path);
    if (!file) throw new Error(`文件不存在：${task.path}`);

    let updated = false;
    await this.app.vault.process(file, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      const idx = locateTaskLine(lines, task, true);
      if (idx < 0) return data;
      const newLine = api.executeToggleTaskDoneCommand(lines[idx], task.path);
      if (newLine === lines[idx]) return data;
      lines[idx] = newLine;
      updated = true;
      return lines.join(eol);
    });

    if (!updated) {
      throw new Error("未能在原文件中定位该任务");
    }
  }

  async updateTask(task, patch) {
    const file = this.app.vault.getAbstractFileByPath(task.path);
    if (!file) throw new Error(`文件不存在：${task.path}`);

    let found = false;
    let updatedLine = null;
    await this.app.vault.process(file, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      const idx = locateTaskLine(lines, task, true);
      if (idx < 0) return data;
      found = true;

      let line = lines[idx];
      if ("statusSymbol" in patch) {
        line = applyStatusChange(
          line,
          patch.statusSymbol,
          patch.statusType
        );
      }
      if ("priority" in patch) {
        line = applyPriorityChange(line, patch.priority);
      }
      if ("due" in patch) {
        const val =
          patch.due && /^\d{4}-\d{2}-\d{2}$/.test(patch.due)
            ? patch.due
            : null;
        line = applyDateChange(line, "📅", val);
      }
      if ("scheduled" in patch) {
        const val =
          patch.scheduled && /^\d{4}-\d{2}-\d{2}$/.test(patch.scheduled)
            ? patch.scheduled
            : null;
        line = applyDateChange(line, "⏳", val);
      }

      if (line === lines[idx]) return data;
      lines[idx] = line;
      updatedLine = line;
      return lines.join(eol);
    });

    if (!found) {
      throw new Error("未能在原文件中定位该任务");
    }
    return updatedLine;
  }

  async moveTaskToFile(task, targetPath) {
    if (task.path === targetPath) {
      throw new Error("任务已在该文件中");
    }
    const sourceFile = this.app.vault.getAbstractFileByPath(task.path);
    const targetFile = this.app.vault.getAbstractFileByPath(targetPath);
    if (!sourceFile) throw new Error(`源文件不存在：${task.path}`);
    if (!targetFile) throw new Error(`目标文件不存在：${targetPath}`);

    let movedBlock = null;
    let sourceIndex = -1;

    await this.app.vault.process(sourceFile, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      const idx = locateTaskLine(lines, task, true);
      if (idx < 0) return data;
      const end = getTaskBlockEnd(lines, idx);
      movedBlock = lines.slice(idx, end);
      sourceIndex = idx;
      lines.splice(idx, end - idx);
      return lines.join(eol);
    });

    if (movedBlock === null) {
      throw new Error("未能在原文件中定位该任务");
    }

    const rawBlock = movedBlock;
    const blockToInsert = dedentBlock(rawBlock);

    try {
      await this.app.vault.process(targetFile, (data) => {
        const eol = data.includes("\r\n") ? "\r\n" : "\n";
        const blockText = blockToInsert.join(eol);
        if (data.length === 0) return blockText + eol;
        if (data.endsWith("\n") || data.endsWith("\r")) {
          return data + blockText + eol;
        }
        return data + eol + blockText + eol;
      });
    } catch (err) {
      // 目标文件写入失败时把任务块放回源文件
      try {
        await this.app.vault.process(sourceFile, (data) => {
          const eol = data.includes("\r\n") ? "\r\n" : "\n";
          const lines = data.split(/\r?\n/);
          const insertAt = Math.max(0, Math.min(sourceIndex, lines.length));
          lines.splice(insertAt, 0, ...rawBlock);
          return lines.join(eol);
        });
      } catch {
        // 忽略回滚失败，向上抛出原始错误
      }
      throw err;
    }
  }

  async deleteTask(task) {
    const file = this.app.vault.getAbstractFileByPath(task.path);
    if (!file) throw new Error(`文件不存在：${task.path}`);

    let found = false;
    await this.app.vault.process(file, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      const idx = locateTaskLine(lines, task, true);
      if (idx < 0) return data;
      const end = getTaskBlockEnd(lines, idx);
      lines.splice(idx, end - idx);
      found = true;
      return lines.join(eol);
    });

    if (!found) {
      throw new Error("未能在原文件中定位该任务");
    }
  }

  async makeSubtask(sourceTask, targetTask) {
    if (
      sourceTask.path === targetTask.path &&
      sourceTask.lineNumber === targetTask.lineNumber
    ) {
      throw new Error("不能将任务设为自己的子任务");
    }
    const sourceFile = this.app.vault.getAbstractFileByPath(sourceTask.path);
    const targetFile = this.app.vault.getAbstractFileByPath(targetTask.path);
    if (!sourceFile) throw new Error(`源文件不存在：${sourceTask.path}`);
    if (!targetFile) throw new Error(`目标文件不存在：${targetTask.path}`);

    if (sourceTask.path === targetTask.path) {
      let error = null;
      let changed = false;
      await this.app.vault.process(sourceFile, (data) => {
        const eol = data.includes("\r\n") ? "\r\n" : "\n";
        const lines = data.split(/\r?\n/);
        let srcIdx = sourceTask.lineNumber;
        if (srcIdx < 0 || lines[srcIdx] !== sourceTask.originalMarkdown) {
          srcIdx = lines.indexOf(sourceTask.originalMarkdown);
        }
        if (srcIdx < 0) {
          error = "未能在原文件中定位源任务";
          return data;
        }
        let tgtIdx = targetTask.lineNumber;
        if (tgtIdx < 0 || lines[tgtIdx] !== targetTask.originalMarkdown) {
          tgtIdx = lines.indexOf(targetTask.originalMarkdown);
        }
        if (tgtIdx < 0) {
          error = "未能在原文件中定位目标任务";
          return data;
        }
        const srcEnd = getTaskBlockEnd(lines, srcIdx);
        if (tgtIdx >= srcIdx && tgtIdx < srcEnd) {
          error = "不能将任务拖到自己的子任务上";
          return data;
        }
        const block = lines.slice(srcIdx, srcEnd);
        const remaining = lines.slice();
        remaining.splice(srcIdx, srcEnd - srcIdx);
        const newTgtIdx =
          tgtIdx > srcIdx ? tgtIdx - (srcEnd - srcIdx) : tgtIdx;
        if (remaining[newTgtIdx] === undefined) {
          error = "目标任务定位失败";
          return data;
        }
        const tgtEnd = getTaskBlockEnd(remaining, newTgtIdx);
        const unit = detectIndentUnit(remaining);
        const childIndent =
          getLeadingWhitespace(remaining[newTgtIdx]) + unit;
        const indented = indentBlockAsChild(block, childIndent);
        remaining.splice(tgtEnd, 0, ...indented);
        changed = true;
        return remaining.join(eol);
      });
      if (error) throw new Error(error);
      if (!changed) throw new Error("未能完成任务嵌套");
      return;
    }

    let movedBlock = null;
    let sourceIndex = -1;
    await this.app.vault.process(sourceFile, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      let idx = sourceTask.lineNumber;
      if (idx < 0 || lines[idx] !== sourceTask.originalMarkdown) {
        idx = lines.indexOf(sourceTask.originalMarkdown);
      }
      if (idx < 0) return data;
      const end = getTaskBlockEnd(lines, idx);
      movedBlock = lines.slice(idx, end);
      sourceIndex = idx;
      lines.splice(idx, end - idx);
      return lines.join(eol);
    });

    if (movedBlock === null) {
      throw new Error("未能在原文件中定位源任务");
    }

    try {
      let targetError = null;
      await this.app.vault.process(targetFile, (data) => {
        const eol = data.includes("\r\n") ? "\r\n" : "\n";
        const lines = data.split(/\r?\n/);
        let tgtIdx = targetTask.lineNumber;
        if (tgtIdx < 0 || lines[tgtIdx] !== targetTask.originalMarkdown) {
          tgtIdx = lines.indexOf(targetTask.originalMarkdown);
        }
        if (tgtIdx < 0) {
          targetError = "未能在目标文件中定位目标任务";
          return data;
        }
        const tgtEnd = getTaskBlockEnd(lines, tgtIdx);
        const unit = detectIndentUnit(lines);
        const childIndent = getLeadingWhitespace(lines[tgtIdx]) + unit;
        const indented = indentBlockAsChild(movedBlock, childIndent);
        lines.splice(tgtEnd, 0, ...indented);
        return lines.join(eol);
      });
      if (targetError) throw new Error(targetError);
    } catch (err) {
      try {
        await this.app.vault.process(sourceFile, (data) => {
          const eol = data.includes("\r\n") ? "\r\n" : "\n";
          const lines = data.split(/\r?\n/);
          const insertAt = Math.max(0, Math.min(sourceIndex, lines.length));
          lines.splice(insertAt, 0, ...movedBlock);
          return lines.join(eol);
        });
      } catch {
        // 忽略回滚失败
      }
      throw err;
    }
  }

  async moveTaskAsSibling(sourceTask, targetTask, position) {
    if (
      sourceTask.path === targetTask.path &&
      sourceTask.lineNumber === targetTask.lineNumber
    ) {
      throw new Error("不能移动到自身旁边");
    }
    const sourceFile = this.app.vault.getAbstractFileByPath(sourceTask.path);
    const targetFile = this.app.vault.getAbstractFileByPath(targetTask.path);
    if (!sourceFile) throw new Error(`源文件不存在：${sourceTask.path}`);
    if (!targetFile) throw new Error(`目标文件不存在：${targetTask.path}`);

    const indentLike = (block, indent) =>
      dedentBlock(block).map((line) =>
        line.trim() === "" ? line : indent + line
      );

    if (sourceTask.path === targetTask.path) {
      let error = null;
      let changed = false;
      await this.app.vault.process(sourceFile, (data) => {
        const eol = data.includes("\r\n") ? "\r\n" : "\n";
        const lines = data.split(/\r?\n/);
        let srcIdx = sourceTask.lineNumber;
        if (srcIdx < 0 || lines[srcIdx] !== sourceTask.originalMarkdown) {
          srcIdx = lines.indexOf(sourceTask.originalMarkdown);
        }
        if (srcIdx < 0) {
          error = "未能在原文件中定位源任务";
          return data;
        }
        let tgtIdx = targetTask.lineNumber;
        if (tgtIdx < 0 || lines[tgtIdx] !== targetTask.originalMarkdown) {
          tgtIdx = lines.indexOf(targetTask.originalMarkdown);
        }
        if (tgtIdx < 0) {
          error = "未能在原文件中定位目标任务";
          return data;
        }
        const srcEnd = getTaskBlockEnd(lines, srcIdx);
        if (tgtIdx >= srcIdx && tgtIdx < srcEnd) {
          error = "不能将任务移动到自己的子任务位置";
          return data;
        }
        const block = lines.slice(srcIdx, srcEnd);
        const tgtIndent = getLeadingWhitespace(lines[tgtIdx]);
        const blockLen = srcEnd - srcIdx;
        const remaining = lines.slice();
        remaining.splice(srcIdx, blockLen);
        const newTgtIdx = tgtIdx > srcIdx ? tgtIdx - blockLen : tgtIdx;
        if (remaining[newTgtIdx] === undefined) {
          error = "目标任务定位失败";
          return data;
        }
        const insertIdx =
          position === "before"
            ? newTgtIdx
            : getTaskBlockEnd(remaining, newTgtIdx);
        const indented = indentLike(block, tgtIndent);
        remaining.splice(insertIdx, 0, ...indented);
        changed = true;
        return remaining.join(eol);
      });
      if (error) throw new Error(error);
      if (!changed) throw new Error("未能移动任务");
      return;
    }

    let movedBlock = null;
    let sourceIndex = -1;
    await this.app.vault.process(sourceFile, (data) => {
      const eol = data.includes("\r\n") ? "\r\n" : "\n";
      const lines = data.split(/\r?\n/);
      let idx = sourceTask.lineNumber;
      if (idx < 0 || lines[idx] !== sourceTask.originalMarkdown) {
        idx = lines.indexOf(sourceTask.originalMarkdown);
      }
      if (idx < 0) return data;
      const end = getTaskBlockEnd(lines, idx);
      movedBlock = lines.slice(idx, end);
      sourceIndex = idx;
      lines.splice(idx, end - idx);
      return lines.join(eol);
    });

    if (movedBlock === null) {
      throw new Error("未能在原文件中定位源任务");
    }

    try {
      let targetError = null;
      await this.app.vault.process(targetFile, (data) => {
        const eol = data.includes("\r\n") ? "\r\n" : "\n";
        const lines = data.split(/\r?\n/);
        let tgtIdx = targetTask.lineNumber;
        if (tgtIdx < 0 || lines[tgtIdx] !== targetTask.originalMarkdown) {
          tgtIdx = lines.indexOf(targetTask.originalMarkdown);
        }
        if (tgtIdx < 0) {
          targetError = "未能在目标文件中定位目标任务";
          return data;
        }
        const tgtIndent = getLeadingWhitespace(lines[tgtIdx]);
        const insertIdx =
          position === "before"
            ? tgtIdx
            : getTaskBlockEnd(lines, tgtIdx);
        const indented = indentLike(movedBlock, tgtIndent);
        lines.splice(insertIdx, 0, ...indented);
        return lines.join(eol);
      });
      if (targetError) throw new Error(targetError);
    } catch (err) {
      try {
        await this.app.vault.process(sourceFile, (data) => {
          const eol = data.includes("\r\n") ? "\r\n" : "\n";
          const lines = data.split(/\r?\n/);
          const insertAt = Math.max(0, Math.min(sourceIndex, lines.length));
          lines.splice(insertAt, 0, ...movedBlock);
          return lines.join(eol);
        });
      } catch {
        // 忽略回滚失败
      }
      throw err;
    }
  }

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      const rightLeaf = workspace.getRightLeaf(false);
      if (!rightLeaf) throw new Error("无法打开右侧边栏");
      leaf = rightLeaf;
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  refreshViews() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    for (const leaf of leaves) {
      const view = leaf.view;
      if (!view) continue;
      if (view.pendingTimelineRender) {
        view.pendingTimelineRender = false;
      }
      if (typeof view.render === "function") {
        view.render();
      }
    }
  }
};
