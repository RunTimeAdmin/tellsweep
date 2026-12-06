export async function submitApplication(form: Record<string, string>) {
  const res = await fetch('/api/applications', { method: 'POST', body: JSON.stringify(form) });
  return { ok: res.ok };
}
