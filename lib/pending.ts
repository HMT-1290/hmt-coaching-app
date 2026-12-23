import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from './supabase';

export type Attente = { cle: string; libelle: string; route: string };

/**
 * Ce qui attend VRAIMENT le client, pour la carte des bilans de l'accueil.
 *
 * Le brief affichait « 7 bilans a remplir ». Le chiffre venait d'une maquette ; ici il
 * vient de la base, et il descend a zero quand il n'y a rien — auquel cas la carte ne
 * s'affiche pas du tout. Trois sources, deux requetes :
 *   — l'anamnese, tant qu'elle n'est pas soumise ;
 *   — le releve du jour (eau, sommeil), tant qu'il est vide ;
 *   — les mesures du mois, tant qu'aucune n'a ete saisie ce mois-ci.
 *
 * Volontairement PAS de quatrieme source inventee pour faire du chiffre. Une carte qui
 * annonce sept taches dont quatre n'existent pas se decouvre au premier clic.
 */
export function usePending(clientId: string | undefined) {
  const [attentes, setAttentes] = useState<Attente[]>([]);
  useFocusEffect(
    useCallback(() => {
      if (!clientId) return;
      let vivant = true;
      const d = new Date();
      const jour = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const debutMois = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      (async () => {
        const [{ data: ana }, { data: log }, { data: mes }] = await Promise.all([
          supabase.from('anamneses').select('status').eq('client_id', clientId).maybeSingle(),
          supabase.from('daily_logs').select('water_ml, sleep_hours').eq('client_id', clientId).eq('day', jour).maybeSingle(),
          supabase.from('self_measurements').select('id').eq('client_id', clientId).gte('measured_on', debutMois).limit(1),
        ]);
        if (!vivant) return;
        const list: Attente[] = [];
        if (ana?.status !== 'submitted') list.push({ cle: 'anamnese', libelle: 'Ton anamnèse', route: '/anamnese' });
        if (!log || (!log.water_ml && !log.sleep_hours)) list.push({ cle: 'jour', libelle: 'Ton relevé du jour', route: '/progres' });
        if (!mes || mes.length === 0) list.push({ cle: 'mesures', libelle: 'Tes mesures du mois', route: '/progres' });
        setAttentes(list);
      })();
      return () => {
        vivant = false;
      };
    }, [clientId]),
  );
  return attentes;
}
