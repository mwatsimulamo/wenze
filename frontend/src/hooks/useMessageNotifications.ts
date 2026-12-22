/**
 * Hook pour écouter les nouveaux messages en temps réel et afficher des notifications
 * Fonctionne même si l'utilisateur n'est pas dans le chat
 */

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { playNotificationSound, shouldPlayNotificationSound } from '../utils/notificationSound';
import { useToast } from '../components/Toast';
import { useNavigate } from 'react-router-dom';

interface Message {
  id: string;
  order_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  profiles?: {
    full_name: string;
    avatar_url?: string;
  };
}

export const useMessageNotifications = (userId: string | undefined) => {
  const toast = useToast();
  const navigate = useNavigate();
  const processedMessageIds = useRef<Set<string>>(new Set());
  const channelRef = useRef<any>(null);
  const lastCheckRef = useRef<Date>(new Date());
  const [orderIds, setOrderIds] = useState<string[]>([]);

  // Récupérer les commandes de l'utilisateur
  useEffect(() => {
    if (!userId) return;

    const fetchOrders = async () => {
      const { data: orders } = await supabase
        .from('orders')
        .select('id')
        .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
        .neq('status', 'completed')
        .neq('status', 'disputed');

      if (orders && orders.length > 0) {
        setOrderIds(orders.map(o => o.id));
      }
    };

    fetchOrders();
    // Rafraîchir la liste des commandes toutes les minutes
    const interval = setInterval(fetchOrders, 60000);
    return () => clearInterval(interval);
  }, [userId]);

  // Vérifier les nouveaux messages (polling comme fallback)
  useEffect(() => {
    if (!userId || orderIds.length === 0) return;

    const checkNewMessages = async () => {
      try {
        const { data: messages, error } = await supabase
          .from('messages')
          .select('*, profiles:sender_id(full_name, avatar_url)')
          .in('order_id', orderIds)
          .gt('created_at', lastCheckRef.current.toISOString())
          .neq('sender_id', userId)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Erreur lors de la vérification des messages:', error);
          return;
        }

        if (messages && messages.length > 0) {
          // Traiter chaque nouveau message
          for (const message of messages) {
            if (processedMessageIds.current.has(message.id)) continue;
            
            processedMessageIds.current.add(message.id);
            
            const senderName = (message.profiles as any)?.full_name || 'Quelqu\'un';
            const messagePreview = message.content.length > 50 
              ? message.content.substring(0, 50) + '...' 
              : message.content;
            
            // Jouer le son de notification
            if (shouldPlayNotificationSound()) {
              playNotificationSound();
            }
            
            // Afficher une notification toast avec le message et permettre la navigation
            toast.info(
              `💬 Nouveau message de ${senderName}`,
              messagePreview,
              {
                onClick: () => {
                  navigate(`/orders/${message.order_id}`);
                },
                orderId: message.order_id,
              }
            );
          }
        }

        lastCheckRef.current = new Date();
      } catch (error) {
        console.error('Erreur lors de la vérification des messages:', error);
      }
    };

    // Vérifier immédiatement puis toutes les 5 secondes
    checkNewMessages();
    const interval = setInterval(checkNewMessages, 5000);

    return () => clearInterval(interval);
  }, [userId, orderIds, toast, navigate]);

  // Essayer d'utiliser Supabase Realtime si disponible
  useEffect(() => {
    if (!userId || orderIds.length === 0) return;

    try {
      const channel = supabase
        .channel('messages-notifications')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `order_id=in.(${orderIds.join(',')})`,
          },
          async (payload) => {
            const newMessage = payload.new as Message;
            
            // Ignorer les messages de l'utilisateur actuel
            if (newMessage.sender_id === userId) return;
            
            // Ignorer les messages déjà traités
            if (processedMessageIds.current.has(newMessage.id)) return;
            
            processedMessageIds.current.add(newMessage.id);
            
            // Récupérer les informations de l'expéditeur
            const { data: senderProfile } = await supabase
              .from('profiles')
              .select('full_name, avatar_url')
              .eq('id', newMessage.sender_id)
              .single();
            
            const senderName = senderProfile?.full_name || 'Quelqu\'un';
            const messagePreview = newMessage.content.length > 50 
              ? newMessage.content.substring(0, 50) + '...' 
              : newMessage.content;
            
            // Jouer le son de notification
            if (shouldPlayNotificationSound()) {
              playNotificationSound();
            }
            
            // Afficher une notification toast avec le message et permettre la navigation
            toast.info(
              `💬 Nouveau message de ${senderName}`,
              messagePreview,
              {
                onClick: () => {
                  navigate(`/orders/${newMessage.order_id}`);
                },
                orderId: newMessage.order_id,
              }
            );
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log('✅ Abonnement Realtime aux messages activé');
          } else if (status === 'CHANNEL_ERROR') {
            console.warn('⚠️ Erreur d\'abonnement Realtime, utilisation du polling');
          }
        });

      channelRef.current = channel;
    } catch (error) {
      console.warn('⚠️ Impossible d\'utiliser Realtime, utilisation du polling:', error);
    }

    // Nettoyage
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [userId, orderIds, toast]);
};

