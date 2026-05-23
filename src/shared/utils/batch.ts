let ix = 0;
/**
 * Xử lý mảng items theo batch với giới hạn concurrency.
 * Mỗi batch chạy song song, nhưng giữa các batch là tuần tự.
 * Tránh spam remote service.
 */
export async function processInBatches<T>(items: T[], batchSize: number, fn: (item: T, index: number) => Promise<void>): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    ix += 1;
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map((item) => fn(item, ix)));
  }
}
