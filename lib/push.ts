// Notifications sur le web (app installée sur l'écran d'accueil ou navigateur)
import { Platform } from 'react-native';
import { supabase } from './supabase';

const w = globalThis as unknown as Window & { navigator: Navigator & { standalone?: boolean } };

export const isWeb = Platform.OS === 'web';
export const isIOS = () => isWeb && /iphone|ipad|ipod/i.test(w.navigator?.userAgent ?? '');
export const isStandalone = () =>
  isWeb && (w.matchMedia?.('(display-mode: standalone)').matches || w.navigator?.standalone === true);
export const pushSupported = () => isWeb && 'serviceWorker' in w.navigator && 'PushManager' in w && 'Notification' in w;

export function registerServiceWorker() {
  if (!isWeb || !('serviceWorker' in w.navigator)) return;
  w.navigator.serviceWorker.register('/sw.js').catch(() => {});
}

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export async function pushStatus(): Promise<'unsupported' | 'needs-install' | 'denied' | 'off' | 'on'> {
  if (!isWeb) return 'unsupported';
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await w.navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

/** Demande l'autorisation, abonne l'appareil et envoie une notification de test. */
export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { ok: false, error: 'Autorisation refusée. Tu peux la réactiver dans les réglages du navigateur.' };
    const reg = (await w.navigator.serviceWorker.getRegistration()) ?? (await w.navigator.serviceWorker.register('/sw.js'));
    await w.navigator.serviceWorker.ready;
    const { data } = await supabase.functions.invoke('push', { body: { type: 'vapid' } });
    if (!data?.publicKey) throw new Error('vapid');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(data.publicKey) });
    const save = await supabase.functions.invoke('push', {
      body: { type: 'subscribe', subscription: sub.toJSON(), platform: isIOS() ? 'ios-web' : 'web' },
    });
    if (save.error) throw new Error('save');
    await supabase.functions.invoke('push', { body: { type: 'test' } });
    return { ok: true };
  } catch {
    return { ok: false, error: "Les rappels n'ont pas pu être activés. Réessaie dans un instant." };
  }
}

/**
 * Est-ce que le COMPTE connecté a au moins un appareil enregistré en base ?
 *
 * Distinct de pushStatus(), et c'est tout l'intérêt : pushStatus() interroge le
 * navigateur, qui ne sait pas sous quel compte son abonnement a été enregistré.
 * Vérifié le 10.12 dans la base réelle : le compte coach avait zéro appareil alors que
 * le navigateur se croyait abonné — l'abonnement était rattaché au compte client ouvert
 * sur la même machine. Résultat, aucune notification coach ne partait depuis l'origine,
 * et rien à l'écran ne le disait.
 */
export async function pushLieAuCompte(): Promise<boolean | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { count, error } = await supabase
    .from('push_tokens')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', data.user.id);
  if (error) return null; // on ne crie pas au loup sur une simple panne de lecture
  return (count ?? 0) > 0;
}
