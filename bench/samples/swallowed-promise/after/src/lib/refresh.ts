export async function refreshAll(userId: string) {
  const results = await Promise.allSettled([syncProfile(userId), syncSettings(userId), syncInbox(userId), syncBilling(userId)]);
  const failed = results.filter((r) => r.status === 'rejected');
  if (failed.length) logger.warn('refresh failed', { userId, failed: failed.length, first: failed[0].reason });
}
