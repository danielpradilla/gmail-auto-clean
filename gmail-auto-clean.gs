/**
 * Gmail Auto Clean
 *
 * Rules source (Google Sheet columns):
 * A: sender
 * B: days
 * C: scope (unread | read | all)
 *
 * Sensitive values (sheet ID) are read from Script Properties.
 */

const DEFAULTS = {
  TAB_NAME: "Sheet1",
  DEFAULT_DAYS: 3,
  DEFAULT_SCOPE: "unread",
  SKIP_IMPORTANT: true,
  SKIP_STARRED: true,
  DRY_RUN: false,
  MAX_RUNTIME_MS: 320000, // ~5m20s
  MAX_THREADS_PER_SENDER_PER_RUN: 50,
};

function cleanBySheetRules() {
  const cfg = getConfig_();
  const startedAt = Date.now();
  const props = PropertiesService.getScriptProperties();

  const rules = loadRulesFromSheet_(cfg);
  if (!rules.length) return;

  let senderIdx = Number(props.getProperty("resume_sender_idx") || 0);
  if (!Number.isFinite(senderIdx) || senderIdx < 0 || senderIdx >= rules.length) senderIdx = 0;

  for (let i = senderIdx; i < rules.length; i++) {
    const rule = rules[i];

    if (Date.now() - startedAt > cfg.MAX_RUNTIME_MS) {
      props.setProperty("resume_sender_idx", String(i));
      Logger.log(`Paused at sender index ${i}; will resume next run.`);
      return;
    }

    processSender_(rule, cfg, startedAt);
    props.setProperty("resume_sender_idx", String(i + 1));
  }

  props.setProperty("resume_sender_idx", "0");
  Logger.log("Completed full cleanup pass.");
}

function processSender_(rule, cfg, startedAt) {
  const baseQuery = buildQuery_(rule);
  let offset = 0;
  let processed = 0;

  while (processed < cfg.MAX_THREADS_PER_SENDER_PER_RUN) {
    if (Date.now() - startedAt > cfg.MAX_RUNTIME_MS) {
      Logger.log(`Paused inside sender ${rule.sender} due to runtime budget.`);
      return;
    }

    const batchSize = Math.min(25, cfg.MAX_THREADS_PER_SENDER_PER_RUN - processed);
    const threads = GmailApp.search(baseQuery, offset, batchSize);
    if (!threads.length) break;

    for (const thread of threads) {
      if (cfg.SKIP_IMPORTANT && thread.isImportant()) continue;
      if (cfg.SKIP_STARRED && thread.hasStarredMessages()) continue;

      if (cfg.DRY_RUN) {
        Logger.log(`[DRY RUN] ${rule.sender} | ${rule.days}d | ${rule.scope} | ${thread.getFirstMessageSubject()}`);
      } else {
        thread.moveToTrash();
      }
    }

    processed += threads.length;
    offset += threads.length;
  }

  Logger.log(`Processed sender ${rule.sender}: ${processed} thread(s).`);
}

function loadRulesFromSheet_(cfg) {
  const sh = SpreadsheetApp.openById(cfg.SHEET_ID).getSheetByName(cfg.TAB_NAME);
  if (!sh) throw new Error(`Tab not found: ${cfg.TAB_NAME}`);

  const rows = sh.getDataRange().getValues();
  if (rows.length <= 1) return [];

  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const sender = String(rows[i][0] || "").trim();
    if (!sender) continue;

    let days = Number(rows[i][1]);
    if (!Number.isFinite(days) || days <= 0) days = cfg.DEFAULT_DAYS;
    days = Math.floor(days);

    let scope = String(rows[i][2] || "").trim().toLowerCase();
    if (!["unread", "read", "all"].includes(scope)) scope = cfg.DEFAULT_SCOPE;

    out.push({ sender, days, scope });
  }
  return out;
}

function buildQuery_(rule) {
  let q = `in:inbox from:${rule.sender} older_than:${rule.days}d`;
  if (rule.scope === "unread") q += " is:unread";
  if (rule.scope === "read") q += " is:read";
  return q;
}

function getConfig_() {
  const p = PropertiesService.getScriptProperties();

  const SHEET_ID = required_(p.getProperty("SHEET_ID"), "SHEET_ID");
  const TAB_NAME = p.getProperty("TAB_NAME") || DEFAULTS.TAB_NAME;

  return {
    SHEET_ID,
    TAB_NAME,
    DEFAULT_DAYS: toInt_(p.getProperty("DEFAULT_DAYS"), DEFAULTS.DEFAULT_DAYS),
    DEFAULT_SCOPE: oneOf_(p.getProperty("DEFAULT_SCOPE"), ["unread", "read", "all"], DEFAULTS.DEFAULT_SCOPE),
    SKIP_IMPORTANT: toBool_(p.getProperty("SKIP_IMPORTANT"), DEFAULTS.SKIP_IMPORTANT),
    SKIP_STARRED: toBool_(p.getProperty("SKIP_STARRED"), DEFAULTS.SKIP_STARRED),
    DRY_RUN: toBool_(p.getProperty("DRY_RUN"), DEFAULTS.DRY_RUN),
    MAX_RUNTIME_MS: toInt_(p.getProperty("MAX_RUNTIME_MS"), DEFAULTS.MAX_RUNTIME_MS),
    MAX_THREADS_PER_SENDER_PER_RUN: toInt_(
      p.getProperty("MAX_THREADS_PER_SENDER_PER_RUN"),
      DEFAULTS.MAX_THREADS_PER_SENDER_PER_RUN
    ),
  };
}

function setConfigFromObject(config) {
  const p = PropertiesService.getScriptProperties();
  Object.keys(config).forEach((k) => p.setProperty(k, String(config[k])));
}

function toBool_(v, dflt) {
  if (v == null || v === "") return dflt;
  return String(v).toLowerCase() === "true";
}

function toInt_(v, dflt) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : dflt;
}

function oneOf_(v, opts, dflt) {
  const s = String(v || "").toLowerCase();
  return opts.includes(s) ? s : dflt;
}

function required_(v, key) {
  if (!v) throw new Error(`Missing required Script Property: ${key}`);
  return v;
}
