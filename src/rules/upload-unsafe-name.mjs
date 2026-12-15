// An uploaded file saved under the name the client gave it: Flask's file.save(os.path.join(UPLOADS, file.filename))
// without secure_filename, a Next.js route writing formData's File to path.join(dir, file.name), formidable's
// originalFilename in a path. The name is whatever the uploader typed, so "../../app.py" or "../.env" writes outside
// the folder, and "x.html" served back from it runs script. multer's originalname is not read (busboy strips the
// folders from it) and neither is its filename (multer's storage picks it). Use a name the server makes.
import { NOT_APP, codeOf } from '../security.mjs';

const UPLOADED = String.raw`[\w$]*(?:file|upload|image|img|photo|avatar|attachment|document|doc|media|picture|video|audio)[\w$]*`;
const NAME = String.raw`(?:name|filename|originalFilename|original_filename|fileName)`; // not multer's originalname: busboy strips folders from it
const JS_PATH = new RegExp(String.raw`(?:path\.(?:join|resolve)|join|resolve)\(((?:[^()]|\([^()]*\))*(?<![\w$])${UPLOADED}\.${NAME}\b(?:[^()]|\([^()]*\))*)\)|\`[^\`]*\/\$\{\s*(${UPLOADED}\.${NAME})\s*\}\`(?=\s*[,)])`, 'g');
const PY_PATH = new RegExp(String.raw`os\.path\.join\(((?:[^()]|\([^()]*\))*(?<![\w$])${UPLOADED}\.filename\b(?:[^()]|\([^()]*\))*)\)|(?:Path\([^()]*\)|[\w.]+)\s*/\s*(${UPLOADED}\.filename)\b|\.save\(\s*(?:f["'][^"']*\{\s*)?(${UPLOADED}\.filename)\b`, 'g');
const CLEANED = /secure_filename|basename|sanitize|slugify|safe_?(?:file)?name|uuid|randomUUID|nanoid|cuid|crypto\.random|token_hex|replace\(\s*\/\[\^/i;

export default {
  id: 'upload-unsafe-name',
  severity: 'P1',
  category: 'security',
  since: '0.18.0',
  what: 'An uploaded file written to a path built from the name the client sent (file.filename, file.name, originalFilename) with no secure_filename or basename, so "../" in the name writes outside the uploads folder.',
  fix: 'Name the file on the server (a UUID plus an extension from an allow-list) and keep the original name only as data. In Flask, wrap it in werkzeug\'s secure_filename(). Check the type from the file\'s content, store uploads outside the web root (or in object storage), and serve them with Content-Disposition: attachment.',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), py = /\.py$/i.test(file.path);
    if (!/upload|formData|multipart|FileStorage|request\.files|formidable|multer|busboy/i.test(text)) return [];
    // only where the file is written: a .save(), writeFile, createWriteStream, mv(), rename
    if (!/\.save\(|writeFile|createWriteStream|\.mv\(|rename|copyFile|open\([^)]*['"]wb?['"]/.test(text)) return [];
    const out = [];
    // the uploads in this file: f = request.files['file'], const file = form.get('file'), files.upload[0],
    // for (const f of form.getAll('files')), req.files.avatar. A name that only looks like a file (a directory
    // entry, a database row) is not one.
    const held = [
      ...[...text.matchAll(/(?:(?:const|let|var)\s+|^[ \t]*)([A-Za-z_$][\w$]*)\s*(?::[^=\n]{1,60})?=\s*(?:await\s+)?(?:\(?\s*)?(?:request\.files|req\.files|files\.\w+|\w+\.get\(\s*['"]\w*['"]\s*\)\s*as\s+File|\w+\.get\(\s*['"](?:file|upload|image|avatar|photo|attachment|document)\w*['"]\s*\))/gm)].map((m) => m[1]),
      ...[...text.matchAll(/for\s*\(\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s+of\s+(?:await\s+)?(?:\w+\.getAll\(|req\.files|request\.files\.getlist\(|Object\.values\(\s*(?:req\.)?files)/g)].map((m) => m[1]),
      ...[...text.matchAll(/for\s+(\w+)\s+in\s+request\.files\.getlist\(/g)].map((m) => m[1]),
      String.raw`req\.files?\.\w+(?:\[\d\])?|request\.files\[[^\]]+\]`,
    ];
    const base = py ? PY_PATH : JS_PATH;
    // a name can hold $ ($upload): escaped for the pattern, and put in with a function, since a replacement string
    // reads $& and $$ as commands. The last entry of held is already a pattern
    const esc = (n) => n.replace(/[$.*+?^()[\]{}|\\]/g, '\\$&');
    const names = [...new Set(held.slice(0, -1))].map(esc).concat(held.at(-1));
    const re = new RegExp(base.source.replaceAll(UPLOADED, () => `(?:${names.join('|')})`), 'g');
    for (const m of text.matchAll(re)) {
      // multer's file.filename is the name its storage chose, not the client's
      if (!py && /multer/.test(text) && /\.filename\b/.test(m[0]) && !/\.(?:name|originalFilename|fileName)\b/.test(m[0])) continue;
      if (CLEANED.test(m[0]) || CLEANED.test(text.slice(Math.max(0, m.index - 200), m.index))) continue;
      out.push({ at: m.index, snippet: m[0].replace(/\s+/g, ' ').slice(0, 80) });
    }
    return out;
  },
};
