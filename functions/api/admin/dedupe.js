// POST /api/admin/dedupe { type? } → 清理同类型下「重复标题」的媒体条目
//
// 背景（2026-11-26 站长实报「每个图片都显示两份」）：静态媒体自动同步在客户端对比清单后分批导入，
// 同时开两个后台标签页（或两个实例）各跑一轮时，两边的 SELECT-then-INSERT 会双写——/api/admin/import
// 已改成 INSERT…WHERE NOT EXISTS 原子插入防新增；本接口负责清存量：每个重复标题只保留 id 最小的一条，
// 其余行删除并删掉各自 KV 文件（每条都是独立拷贝，随机 UUID 键名，删重复项不会碰保留项）。
// type 不传 = 三类全清；返回 { ok, removed, groups }。
import { json } from '../../lib/util.js';
import { ensureSchema } from '../../lib/migrate.js';

const TYPES = ['image', 'music', 'video'];

export async function onRequestPost({ request, env }) {
  await ensureSchema(env);
  let body = {};
  try {
    body = await request.json();
  } catch {}
  const types = body && TYPES.includes(body.type) ? [body.type] : TYPES;

  let removed = 0;
  const groups = [];
  for (const type of types) {
    const { results } = await env.DB
      .prepare('SELECT id, title, r2_key FROM media WHERE type = ? ORDER BY id')
      .bind(type)
      .all();
    const seen = new Map(); // 按出现顺序（id 升序）保留第一条
    for (const row of results) {
      if (!seen.has(row.title)) {
        seen.set(row.title, row);
        continue;
      }
      if (row.r2_key) await env.MEDIA.delete(row.r2_key);
      await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(row.id).run();
      removed += 1;
      groups.push({ type, title: row.title, removedId: row.id, keptId: seen.get(row.title).id });
    }
  }
  return json({ ok: true, removed, groups: groups.slice(0, 50) });
}
