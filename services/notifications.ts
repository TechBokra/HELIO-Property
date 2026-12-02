
import { supabase } from '../lib/supabase';
import type { Notification } from '../types';

const mapNotificationFromDb = (row: any): Notification => ({
    id: row.id,
    userId: row.user_id,
    message: typeof row.message === 'string' ? JSON.parse(row.message) : row.message,
    link: row.link,
    isRead: row.is_read,
    createdAt: row.created_at
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getNotificationsByUserId = async (userId: string): Promise<Notification[]> => {
    // Demo/local ids (e.g. 'admin-user') are not database users; querying them only yields 400s.
    if (!UUID_RE.test(userId)) return [];
    const { data, error } = await supabase
        .from('notifications')
        .select('id,user_id,message,link,is_read,created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100);

    if (error) throw error;
    return data.map(mapNotificationFromDb);
};

export const markNotificationsAsRead = async (userId: string, notificationIds: string[]): Promise<boolean> => {
    if (!UUID_RE.test(userId)) return false;
    const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', userId)
        .in('id', notificationIds);
        
    return !error;
};

export const addNotification = async (notificationData: Omit<Notification, 'id' | 'isRead' | 'createdAt'>): Promise<Notification> => {
    // P1.2: Use trusted send_system_notification RPC to enforce strict authorization boundary
    const { data: rpcData, error: rpcError } = await supabase.rpc('send_system_notification', {
        p_user_id: notificationData.userId,
        p_message: notificationData.message,
        p_link: notificationData.link || null
    });

    if (!rpcError && rpcData) {
        return mapNotificationFromDb(rpcData);
    }

    // Direct table insert fallback for authorized users/admins if RPC is unavailable
    const dbPayload = {
        user_id: notificationData.userId,
        message: notificationData.message,
        link: notificationData.link,
        is_read: false,
        created_at: new Date().toISOString()
    };

    const { data, error } = await supabase
        .from('notifications')
        .insert(dbPayload)
        .select()
        .single();

    if (error) {
        console.error("Failed to add notification via RPC and direct insert:", { rpcError, error });
        throw error;
    }
    return mapNotificationFromDb(data);
};
