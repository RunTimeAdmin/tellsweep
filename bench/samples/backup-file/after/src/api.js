export async function getOrders(client) {
  const res = await client.get('/orders');
  return res.data;
}
