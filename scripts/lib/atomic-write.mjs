import fs from 'node:fs';
import path from 'node:path';

/**
 * 原子写入：先写同目录临时文件，再 rename 覆盖目标。
 *
 * 目的：生成型数据（poetry-wall.json / playlist.json / gallery.json）在写入中途失败时，
 * 不会留下被截断或半截的 JSON，旧文件继续可用。
 *
 * @param {string} filePath - 目标文件
 * @param {string} contents - 完整文件内容
 */
export function writeFileAtomic(filePath, contents) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.tmp`);
  try {
    fs.writeFileSync(tmpPath, contents, 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // 清理失败不掩盖主错误
    }
    throw err;
  }
}
