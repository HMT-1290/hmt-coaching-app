import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from './supabase';

/**
 * Nombre de messages recus et pas encore lus, pour la pastille du bouton rond de
 * l'en-tete.
 *
 * Une seule requete, en `head: true` : la base rend le compte sans renvoyer une
 * ligne. C'est ce qui permet de la poser sur l'accueil sans alourdir un ecran qui
 * charge deja le programme de la semaine.
 *
 * La RLS fait le tri toute seule : un client ne compte que SES messages, le coach
 * compte ceux de tous ses clients. Il n'y a donc pas de filtre de conversation ici,
 * et il ne faut pas en ajouter un en croyant bien faire.
 *
 * Recompte a chaque fois que l'ecran revient au premier plan, pour que la pastille
 * s'eteigne au retour de la conversation qu'on vient de lire.
 */
export function useUnread(myId: string | undefined) {
  const [unread, setUnread] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!myId) return;
      let vivant = true;
      supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .neq('sender_id', myId)
        .is('read_at', null)
        .then(({ count }) => {
          if (vivant) setUnread(count ?? 0);
        });
      return () => {
        vivant = false;
      };
    }, [myId])
  );
  return unread;
}
