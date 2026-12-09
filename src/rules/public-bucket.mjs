// A storage bucket made public in code: a Supabase bucket created with public: true (in code or SQL), an S3 bucket
// with a public-read ACL or its public-access block turned off, or a Google Cloud bucket granted to allUsers. A bucket
// that only holds site images can be public on purpose; one that holds what users upload should not be.
import { NOT_APP } from '../security.mjs';

const FILES = /\.(?:[cm]?[jt]sx?|py|sql|tf|ya?ml|json)$/i;

export default {
  id: 'public-bucket',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A storage bucket made public in code (Supabase public: true, S3 public-read or public access block off, GCS allUsers), so anything put in it can be listed or fetched by anyone.',
  fix: 'Keep buckets private and hand out short-lived signed URLs (createSignedUrl, presigned S3 URLs). Keep a public bucket only for files meant for everyone, such as site images.',
  files: FILES,
  check(file) {
    if (NOT_APP.test(file.path) || /(?:^|\/)(?:package(?:-lock)?\.json|tsconfig[\w.-]*\.json)$/.test(file.path)) return [];
    const text = file.text, out = [];
    const add = (at, snippet) => out.push({ at, snippet: snippet.replace(/\s+/g, ' ').slice(0, 80) });
    for (const m of text.matchAll(/\.createBucket\(\s*[^,)]+,\s*\{[^}]*\bpublic\s*:\s*true/g)) add(m.index, m[0]);
    for (const m of text.matchAll(/\binsert\s+into\s+storage\.buckets\s*\(([^)]*)\)\s*values\s*\(([^)]*)\)/gi)) {
      const cols = m[1].split(',').map((c) => c.trim().replace(/"/g, '').toLowerCase()), vals = m[2].split(',').map((v) => v.trim().toLowerCase());
      const i = cols.indexOf('public');
      if (i >= 0 && vals[i] === 'true') add(m.index, m[0]);
    }
    for (const m of text.matchAll(/\bacl\s*=\s*"public-read(?:-write)?"|\bAccessControl\s*:\s*PublicRead(?:Write)?\b|\b(?:block_public_acls|block_public_policy|restrict_public_buckets|ignore_public_acls)\s*=\s*false\b|\b(?:BlockPublicAcls|BlockPublicPolicy|RestrictPublicBuckets|IgnorePublicAcls)\s*:\s*false\b|\bACL\s*[:=]\s*['"]public-read(?:-write)?['"]/g)) add(m.index, m[0]);
    if (/\.tf$/i.test(file.path)) for (const m of text.matchAll(/\bmembers?\s*=\s*\[?\s*"allUsers"/g)) {
      if (/google_storage_bucket/.test(text)) add(m.index, m[0]);
    }
    return out;
  },
};
