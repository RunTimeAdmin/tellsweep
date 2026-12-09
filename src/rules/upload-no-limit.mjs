// A file upload handler with no size limit: multer, formidable or busboy set up without limits, so one request can
// fill the disk or the memory of the server. The checklist item also asks for a type check; that one needs a person
// to read the handler, so only the missing limit is reported.
import { NOT_APP, codeOf, calls } from '../security.mjs';

export default {
  id: 'upload-no-limit',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A file upload set up with no size limit (multer, formidable or busboy with no limits), so one request can fill the server\'s disk or memory.',
  fix: 'Set a limit (multer({ limits: { fileSize: 5 * 1024 * 1024 } }), formidable({ maxFileSize })), check the file type on the server, and store uploads in private object storage, not on the app server.',
  files: /\.[cm]?[jt]sx?$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    if (/(?:require\(\s*|from\s+)['"]multer['"]/.test(text)) {
      for (const c of calls(text, 'multer')) if (!/\blimits\b/.test(c.args)) out.push({ at: c.at, snippet: (c.head + c.args).replace(/\s+/g, ' ').slice(0, 80) });
    }
    if (/(?:require\(\s*|from\s+)['"]formidable['"]/.test(text)) {
      for (const c of calls(text, '(?:formidable|new\\s+(?:formidable\\.)?IncomingForm)')) if (!/maxFileSize|maxTotalFileSize/.test(c.args)) out.push({ at: c.at, snippet: (c.head + c.args).replace(/\s+/g, ' ').slice(0, 80) });
    }
    if (/(?:require\(\s*|from\s+)['"]busboy['"]/.test(text)) {
      for (const c of calls(text, '(?:busboy|Busboy|new\\s+Busboy)')) if (/headers/.test(c.args) && !/\blimits\b/.test(c.args)) out.push({ at: c.at, snippet: (c.head + c.args).replace(/\s+/g, ' ').slice(0, 80) });
    }
    return out;
  },
};
