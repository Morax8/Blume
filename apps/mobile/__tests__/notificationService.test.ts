/**
 * @format
 */

import api from '../src/services/api';
import { notificationService } from '../src/services/notificationService';

jest.mock('../src/services/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

const get = api.get as jest.Mock;
const post = api.post as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({ data: [] });
  post.mockResolvedValue({ data: {} });
});

test('list GET /notifications', async () => {
  await notificationService.list();
  expect(get).toHaveBeenCalledWith('/notifications');
});

test('unreadCount GET /notifications/unread-count -> angka', async () => {
  get.mockResolvedValue({ data: { count: 4 } });
  await expect(notificationService.unreadCount()).resolves.toBe(4);
  expect(get).toHaveBeenCalledWith('/notifications/unread-count');
});

test('markRead dan markAllRead', async () => {
  await notificationService.markRead('n1');
  await notificationService.markAllRead();
  expect(post).toHaveBeenCalledWith('/notifications/n1/read');
  expect(post).toHaveBeenCalledWith('/notifications/read-all');
});
