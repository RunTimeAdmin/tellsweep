export async function refreshAll(userId: string) {
  await syncProfile(userId).catch(() => {});
  await syncSettings(userId).catch(() => {});
  await syncInbox(userId).catch(() => null);
  await syncBilling(userId).catch(() => {});
}
