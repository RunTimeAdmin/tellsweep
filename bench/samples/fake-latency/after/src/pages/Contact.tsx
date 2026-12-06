export async function sendMessage(body: string) {
  const res = await fetch('/api/contact', { method: 'POST', body });
  return { sent: res.ok, body };
}
