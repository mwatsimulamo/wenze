import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { logger } from "../utils/logger";
import { useMessageNotifications } from "./useMessageNotifications";

/** Commandes récentes qui attendent une action de la personne, relues toutes les 30 secondes. */
export const useOrderAlerts = (): number => {
  const { user } = useAuth();
  const [notificationCount, setNotificationCount] = useState(0);

  const fetchNotificationCount = useCallback(async () => {
    if (!user) return;

    try {
      // Récupérer uniquement les NOUVELLES commandes de l'utilisateur (acheteur ou vendeur)
      // Nouvelles = créées dans les dernières 24 heures
      const oneDayAgo = new Date();
      oneDayAgo.setHours(oneDayAgo.getHours() - 24);
      const oneDayAgoISO = oneDayAgo.toISOString();

      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select(
          "id, buyer_id, seller_id, status, created_at, updated_at, order_mode, proposed_price, final_price, escrow_status"
        )
        .or(`buyer_id.eq.${user.id},seller_id.eq.${user.id}`)
        .neq("status", "completed")
        .neq("status", "disputed")
        .gte("created_at", oneDayAgoISO); // Uniquement les commandes créées dans les dernières 24h

      if (ordersError) {
        logger.error("Error fetching orders for notifications:", ordersError);
        return;
      }

      let count = 0;

      if (orders && orders.length > 0) {
        // Compter uniquement les NOUVELLES commandes nécessitant une action
        for (const order of orders) {
          const isBuyer = order.buyer_id === user.id;
          const isSeller = order.seller_id === user.id;

          // Pour le vendeur : uniquement les NOUVELLES commandes (créées dans les dernières 24h)
          if (isSeller) {
            // Nouvelle commande en attente
            if (order.status === "pending") {
              count++;
            }
            // Nouvelle commande payée (escrow ouvert)
            else if (order.status === "escrow_web2") {
              count++;
            }
            // Nouvelle négociation en attente d'acceptation par le vendeur
            else if (
              order.order_mode === "negotiation" &&
              order.proposed_price &&
              !order.final_price &&
              order.status === "pending"
            ) {
              count++;
            }
          }

          // Pour l'acheteur : commande confirmée (mais seulement si la commande est nouvelle)
          if (isBuyer) {
            if (order.status === "shipped") {
              count++;
            }
            // Négociation acceptée, paiement en attente (nouvelle)
            if (
              order.order_mode === "negotiation" &&
              order.final_price &&
              order.escrow_status !== "open" &&
              order.status === "pending"
            ) {
              count++;
            }
          }
        }
      }

      // Détecter si le compteur a augmenté (nouvelle notification)
      setNotificationCount(prevCount => {
        if (count > prevCount && prevCount > 0) {
          // Jouer un son de notification si le compteur augmente
          import('../utils/notificationSound').then(({ playNotificationSound, shouldPlayNotificationSound }) => {
            if (shouldPlayNotificationSound()) {
              playNotificationSound();
            }
          });
        }
        return count;
      });
    } catch (error) {
      logger.error("Error fetching notification count:", error);
    }
  }, [user]);

  // Écouter les nouveaux messages en temps réel (même si l'utilisateur n'est pas dans le chat)
  useMessageNotifications(user?.id);

  useEffect(() => {
    if (user) {
      fetchNotificationCount();
      // Polling toutes les 30 secondes pour les nouvelles notifications (optimisé)
      const interval = setInterval(() => {
        fetchNotificationCount();
      }, 30000);
      return () => clearInterval(interval);
    } else {
      setNotificationCount(0);
    }
  }, [user, fetchNotificationCount]);

  return notificationCount;
};
