import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
}

function dosDateTime(date: Date): { time: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);
  const time = (hours << 11) | (minutes << 5) | seconds;
  const dosDate = ((year - 1980) << 9) | (month << 5) | day;
  return { time, dosDate };
}

export function createZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;
  const now = dosDateTime(new Date());

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const uncompressed = entry.data;
    const crc = zlib.crc32(uncompressed) >>> 0;
    const compressed = zlib.deflateRawSync(uncompressed, { level: 6 });

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(now.time, 10);
    localHeader.writeUInt16LE(now.dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra field length

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(now.time, 12);
    centralHeader.writeUInt16LE(now.dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuffer = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central directory signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuffer, eocd]);
}

function collectFilesRecursively(
  dirPath: string,
  baseDir: string,
  entries: ZipEntryInput[],
  shouldSkip?: (relativePath: string) => boolean
) {
  if (!fs.existsSync(dirPath)) return;
  const items = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const item of items) {
    const fullPath = path.join(dirPath, item.name);
    const relPath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    if (shouldSkip && shouldSkip(relPath)) continue;
    if (item.isDirectory()) {
      collectFilesRecursively(fullPath, baseDir, entries, shouldSkip);
    } else if (item.isFile()) {
      entries.push({
        name: `pharaoh-queens-chat/${relPath}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }
}

export function buildChatProjectZip(rootDir: string): Buffer {
  const entries: ZipEntryInput[] = [];

  const rootFiles = [
    '.env.example',
    'index.html',
    'metadata.json',
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'server.ts',
    'geminiBots.ts',
    'zipExport.ts',
  ];

  for (const fileName of rootFiles) {
    const fullPath = path.join(rootDir, fileName);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      entries.push({
        name: `pharaoh-queens-chat/${fileName}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }

  collectFilesRecursively(path.join(rootDir, 'src'), rootDir, entries);
  collectFilesRecursively(
    path.join(rootDir, 'public'),
    rootDir,
    entries,
    (relPath) => path.basename(relPath).startsWith('Screenshot_')
  );

  const readmeContent = `# دردشة ملكات الفراعنة — الحزمة الكاملة للتشغيل والاستضافة

هذا الملف يحتوي على الكود المصدري الكامل لتطبيق الدردشة (الواجهة الأمامية React + الخادم Express & WebSocket + البوتات الذكية).

## متطلبات التشغيل
- Node.js 20 أو أحدث

## خطوات التشغيل على جهازك أو الاستضافة
1. فك الضغط عن هذا الملف وافتح المجلد في الطرفية (Terminal).
2. أنشئ ملف \`.env\` انطلاقاً من \`.env.example\` وأضف فيه:
   - \`GEMINI_API_KEY\` لتشغيل بوت التفاعل وبوت الإدارة.
   - \`ADMIN_PASSCODE\` (اختياري، الافتراضي \`2255\`).
3. ثبّت الحزم:
   \`\`\`bash
   npm install
   \`\`\`
4. للتشغيل في وضع التطوير:
   \`\`\`bash
   npm run dev
   \`\`\`
5. للبناء والتشغيل في وضع الإنتاج (Production):
   \`\`\`bash
   npm run build
   npm start
   \`\`\`
6. افتح المتصفح على: \`http://localhost:3000\`
`;

  entries.push({
    name: 'pharaoh-queens-chat/README.md',
    data: Buffer.from(readmeContent, 'utf8'),
  });

  return createZipBuffer(entries);
}
