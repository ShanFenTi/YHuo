// GET /api/admin/appearance → 当前站点默认外观（accent/bg/quotes/blur/flags/player/announce/profile/profileAvatar）
// PUT  /api/admin/appearance { accent } | { quote } | { blur } | { flags } → 分字段设置（哪个字段在就处理哪个）
import { json } from '../../lib/util.js';
import { ensureSchema } from '../../lib/migrate.js';

// 2026-10-07 四款完整主题（连纸底一起染）此前漏登——后台设为青花等会被 400 拒，本批补上；
// 2026-10-08 四款复古主题（win98/portal/crt/oldbook，前台 site.css 同名 data-accent 变量块）同批登记；
// 2026-10-11 角色主题「达妮娅 · 粉焰剧场」（denia，鸣潮角色，前台 site.css 同名变量块）登记；
// 2026-10-14 角色主题「爱弥斯 · 星海轻歌」（aemeath，鸣潮角色，与达妮娅同款全链路）登记
const ACCENTS = ['terracotta', 'purple', 'pink', 'green', 'orange', 'qinghua', 'celadon', 'ink', 'coffee', 'win98', 'portal', 'crt', 'oldbook', 'denia', 'aemeath'];

// 功能开关白名单（true=显示，缺省开）。ai 不在此列——跟随 AI 页全局开关（site_settings.ai_enabled）
// album（相册界面）2026-10-01 随 /album/ 第九页恢复重新入列（2026-09-05 曾移除）；misc（杂项界面）已随功能移除：旧库存量里的同名键会被忽略
// intro（开场动画）2026-10-06 入列：与界面类开关不同，它是「行为」而非「界面」——关掉只是不演首帧动画，
// 八页外壳与页面内容一概不动；判定读八页 head 片段里的 window.__FF_CACHE.intro 缓存（首访无缓存时仍演一次）
const FLAG_KEYS = ['docs', 'album', 'weather', 'lyric', 'video', 'intro'];

async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM site_settings WHERE key = ?').bind(key).first();
  return row ? row.value : null;
}

async function readFlags(env) {
  let raw = {};
  try { raw = JSON.parse((await getSetting(env, 'feature_flags')) || '{}'); } catch {}
  if (!raw || typeof raw !== 'object') raw = {};
  const flags = {};
  for (const k of FLAG_KEYS) flags[k] = raw[k] !== false; // 缺省/未知值一律视为开
  return flags;
}

// 底部播放器样式：{mode:'mini'|'blog'}（blog=悬浮播放器；两种款式共用站内曲库，无外部音源）
async function readPlayer(env) {
  let raw = {};
  try { raw = JSON.parse((await getSetting(env, 'player_config')) || '{}'); } catch {}
  if (!raw || typeof raw !== 'object') raw = {};
  return { mode: raw.mode === 'blog' ? 'blog' : 'mini' };
}

// 个人资料卡（2026-11-26）：昵称/签名/额外链接，空值 = 前台走默认
async function readProfile(env) {
  const out = { name: '', bio: '', bili: '', linkLabel: '', linkUrl: '' };
  try {
    const raw = JSON.parse((await getSetting(env, 'profile_config')) || 'null');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      out.name = String(raw.name || '').slice(0, 20);
      out.bio = String(raw.bio || '').slice(0, 60);
      out.bili = String(raw.bili || '').slice(0, 300);
      out.linkLabel = String(raw.linkLabel || '').slice(0, 12);
      out.linkUrl = String(raw.linkUrl || '').slice(0, 300);
    }
  } catch {}
  return out;
}

export async function onRequestGet({ env }) {
  await ensureSchema(env);
  const accent = await getSetting(env, 'accent');
  const bg = await getSetting(env, 'bg');
  const quotes = await readQuotes(env);
  const blur = await getSetting(env, 'bg_blur');
  const flags = await readFlags(env);
  const player = await readPlayer(env);
  const announce = await getSetting(env, 'announce');
  const profile = await readProfile(env);
  // 首页资料卡专属头像（2026-11-26）：独立于管理员头像，空 = 前台回落到管理员头像
  const profileAvatarKey = await getSetting(env, 'profile_avatar');
  return json({ ok: true, accent: accent || null, bg: bg || null, quotes, blur: blur === null ? null : parseInt(blur, 10) || 0, flags, player, announce: announce || '', profile, profileAvatar: profileAvatarKey ? '/media/' + profileAvatarKey : null });
}

// 寄语列表：优先读新的 quotes（JSON 数组），旧的单条 quote 自动并入
async function readQuotes(env) {
  let list = [];
  try { list = JSON.parse((await getSetting(env, 'quotes')) || '[]'); } catch {}
  if (!Array.isArray(list)) list = [];
  if (!list.length) {
    const legacy = await getSetting(env, 'quote');
    if (legacy) list = [legacy];
  }
  return list.filter((q) => typeof q === 'string' && q.trim()).map((q) => q.trim());
}

export async function onRequestPut({ request, env }) {
  await ensureSchema(env);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: '请求格式错误' }, 400);
  }
  // 功能开关：只收白名单键的布尔值，未传的键视为开；全部为开时清键（保持缺省态）
  if (body.flags !== undefined) {
    if (!body.flags || typeof body.flags !== 'object' || Array.isArray(body.flags)) return json({ ok: false, error: 'flags 需为对象' }, 400);
    const clean = {};
    for (const k of FLAG_KEYS) if (typeof body.flags[k] === 'boolean') clean[k] = body.flags[k];
    const allOn = FLAG_KEYS.every((k) => clean[k] !== false);
    if (allOn) {
      await env.DB.prepare("DELETE FROM site_settings WHERE key = 'feature_flags'").run();
    } else {
      await env.DB
        .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .bind('feature_flags', JSON.stringify(clean))
        .run();
    }
    return json({ ok: true, flags: await readFlags(env) });
  }
  // 播放器样式：mode 仅 mini/blog
  if (body.player !== undefined) {
    const p = body.player || {};
    if (typeof p !== 'object' || Array.isArray(p)) return json({ ok: false, error: 'player 需为对象' }, 400);
    const clean = { mode: p.mode === 'blog' ? 'blog' : 'mini' };
    await env.DB
      .prepare("INSERT INTO site_settings (key, value) VALUES ('player_config', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(JSON.stringify(clean))
      .run();
    return json({ ok: true, player: clean });
  }
  // 默认背景模糊：0 = 清除设置（恢复默认不模糊）
  if (body.blur !== undefined) {
    const blur = parseInt(body.blur, 10);
    if (isNaN(blur) || blur < 0 || blur > 30) return json({ ok: false, error: '模糊度需在 0~30 之间' }, 400);
    if (!blur) {
      await env.DB.prepare("DELETE FROM site_settings WHERE key = 'bg_blur'").run();
      return json({ ok: true, blur: null });
    }
    await env.DB
      .prepare("INSERT INTO site_settings (key, value) VALUES ('bg_blur', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .bind(String(blur))
      .run();
    return json({ ok: true, blur });
  }
  // 个人资料卡：昵称/签名/额外链接，全空 = 清除（前台走默认，2026-11-26）
  if (body.profile !== undefined) {
    const p = body.profile || {};
    if (typeof p !== 'object' || Array.isArray(p)) return json({ ok: false, error: 'profile 需为对象' }, 400);
    const clean = {
      name: String(p.name || '').trim().slice(0, 20),
      bio: String(p.bio || '').trim().slice(0, 60),
      bili: String(p.bili || '').trim().slice(0, 300),
      linkLabel: String(p.linkLabel || '').trim().slice(0, 12),
      linkUrl: String(p.linkUrl || '').trim().slice(0, 300),
    };
    const empty = !clean.name && !clean.bio && !clean.bili && !clean.linkLabel && !clean.linkUrl;
    if (empty) {
      await env.DB.prepare("DELETE FROM site_settings WHERE key = 'profile_config'").run();
      return json({ ok: true, profile: clean });
    }
    await env.DB
      .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('profile_config', JSON.stringify(clean))
      .run();
    return json({ ok: true, profile: clean });
  }
  // 站点公告：纯文本 ≤200 字，空串 = 清除（前台首页 banner 下方一条可关闭窄条，2026-11-26）
  if (body.announce !== undefined) {
    const text = String(body.announce || '').trim().slice(0, 200);
    if (!text) {
      await env.DB.prepare("DELETE FROM site_settings WHERE key = 'announce'").run();
      return json({ ok: true, announce: '' });
    }
    await env.DB
      .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('announce', text)
      .run();
    return json({ ok: true, announce: text });
  }
  // 主页寄语（多条）：字符串数组，每条 ≤100 字、最多 20 条；空数组 = 恢复每日一言
  if (body.quotes !== undefined) {
    if (!Array.isArray(body.quotes)) return json({ ok: false, error: 'quotes 需为数组' }, 400);
    const list = body.quotes
      .map((q) => String(q || '').trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 20);
    if (!list.length) {
      await env.DB.prepare("DELETE FROM site_settings WHERE key IN ('quotes', 'quote')").run();
      return json({ ok: true, quotes: [] });
    }
    await env.DB
      .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .bind('quotes', JSON.stringify(list))
      .run();
    await env.DB.prepare("DELETE FROM site_settings WHERE key = 'quote'").run(); // 迁移到新键后清掉旧单条
    return json({ ok: true, quotes: list });
  }
  // accent 传 null/空 表示恢复站点默认（terracotta）
  if (body.accent === null || body.accent === '') {
    await env.DB.prepare('DELETE FROM site_settings WHERE key = ?').bind('accent').run();
    return json({ ok: true, accent: null });
  }
  const accent = String(body.accent || '');
  if (!ACCENTS.includes(accent)) return json({ ok: false, error: '未知主题色' }, 400);
  await env.DB
    .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind('accent', accent)
    .run();
  return json({ ok: true, accent });
}
