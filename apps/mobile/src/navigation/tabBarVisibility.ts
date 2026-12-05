/**
 * Tab bar disembunyikan di layar ruang chat supaya kolom ketik menempel di
 * dasar layar (seperti aplikasi chat pada umumnya).
 *
 * @format
 */

import {
  getFocusedRouteNameFromRoute,
  type ParamListBase,
  type RouteProp,
} from '@react-navigation/native';

const HIDDEN_ON = new Set(['ChatRoom', 'DoctorChatRoom']);

export function isTabBarHidden(route: RouteProp<ParamListBase>): boolean {
  const focused = getFocusedRouteNameFromRoute(route);
  return focused !== undefined && HIDDEN_ON.has(focused);
}
