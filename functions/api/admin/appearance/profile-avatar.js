// POST   /api/admin/appearance/profile-avatar → 上传「首页资料卡」头像（multipart，字段 file）
// DELETE /api/admin/appearance/profile-avatar → 清除自定义头像（首页回落到管理员头像）
//
// 这张图只喂首页右侧个人资料卡，与「我的」页 / 留言板用的管理员头像（admin_avatar / avatar_key）
// 完全独立——2026-11-26 站长要求「首页显示的管理员图片可以自定义，可以跟管理员头像不一样」。
// 存储：KV 键 profile/<uuid>.<ext>，site_settings.profile_avatar 记键名（键名不进 profile_config，
// 免得后台保存资料卡表单时把图一起覆盖掉）；/api/settings 里 siteAdmin.avatar 优先取它。
import { json } from '../../../lib/util.js';
import { ensureSchema } from '../../../lib/migrate.js';

const MAX_SIZE = 4 * 1024 * 1024;
const EXT_MIME = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};

async function getSetting(env, key) {
  const row = await env.DB.prepare('SELECT value FROM site_settings WHERE key = ?').bind(key).first();
  return row ? row.value : null;
}

async function setSetting(env, key, value) {
  await env.DB
    .prepare('INSERT INTO site_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, value)
    .run();
}

export async function onRequestPost({ request, env }) {
  await ensureSchema(env);
  const len = Number(request.headers.get('content-length') || 0);
  if (len > MAX_SIZE) return json({ ok: false, error: '图片不能超过 4MB' }, 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: '请求格式错误' }, 400);
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return json({ ok: false, error: '没有收到文件' }, 400);

  const name = file.name || '';
  const dot = name.lastIndexOf('.');
  const ext = (dot > -1 ? name.slice(dot + 1) : '').toLowerCase();
  if (!ext || !EXT_MIME[ext]) return json({ ok: false, error: '仅支持 JPG/PNG/GIF/WebP 图片' }, 400);
  if (file.size > MAX_SIZE) return json({ ok: false, error: '图片不能超过 4MB' }, 413);

  const key = 'profile/' + crypto.randomUUID() + '.' + ext;
  await env.MEDIA.put(key, await file.arrayBuffer(), { metadata: { mime: EXT_MIME[ext] } });

  // 换图后删旧文件，不占 KV 空间
  const old = await getSetting(env, 'profile_avatar');
  if (old && old !== key) await env.MEDIA.delete(old);

  await setSetting(env, 'profile_avatar', key);
  return json({ ok: true, avatar: '/media/' + key });
}

export async function onRequestDelete({ env }) {
  await ensureSchema(env);
  const old = await getSetting(env, 'profile_avatar');
  if (old) await env.MEDIA.delete(old);
  await env.DB.prepare("DELETE FROM site_settings WHERE key = 'profile_avatar'").run();
  return json({ ok: true });
}
