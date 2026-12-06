export async function sendMessage(body: string) {
  // Simulate API call
  await new Promise((resolve) => setTimeout(resolve, 1000));
  return { sent: true, body };
}
