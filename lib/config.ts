import Constants from 'expo-constants';

const extra = (Constants.expoConfig?.extra ?? {}) as { coachWhatsApp?: string; bookingUrl?: string };

/** Numéro WhatsApp du coach (format international sans « + »). */
export const COACH_WHATSAPP = extra.coachWhatsApp || '41767276415';
