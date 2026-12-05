import { useContext } from 'react';
import { NotificationContext, useNotifications as useNotificationHook } from '../context/NotificationContext';

export const useNotifications = useNotificationHook;
export default useNotifications;
