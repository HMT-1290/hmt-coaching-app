import { isWaCallLink, JoinCallButton } from './WhatsAppButton';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { Text, TextInput, dl } from '../lib/i18n';
type ScrollRef = { scrollToEnd: (o?: { animated?: boolean }) => void };
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, fonts, touch } from '../lib/theme';
import { Icon } from './Icon';

type Kind = 'text' | 'image' | 'video' | 'audio' | 'pdf';
type Message = {
  id: string;
  client_id: string;
  sender_id: string;
  kind: Kind;
  body: string | null;
  storage_path: string | null;
  read_at: string | null;
  created_at: string;
};

function kindOf(mime: string | undefined, name: string): Kind {
  const m = (mime ?? '').toLowerCase();
  if (m.startsWith('image/') || /\.(jpe?g|png|heic|webp|gif)$/i.test(name)) return 'image';
  if (m.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(name)) return 'video';
  if (m.startsWith('audio/') || /\.(m4a|mp3|wav|ogg|webm)$/i.test(name)) return 'audio';
  return 'pdf';
}

/** Lien temporaire (1 h) vers une pièce jointe privée. */
function useSignedUrl(path: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) return;
    supabase.storage
      .from('chat')
      .createSignedUrl(path, 3600)
      .then(({ data }) => setUrl(data?.signedUrl ?? null));
  }, [path]);
  return url;
}

// Lecteur de message vocal, sur le web uniquement.
// Le controle natif du navigateur est gris, arrondi et dessine par Chrome : il jure
// avec la charte, et dans une bulle bleue il devient illisible. Celui-ci est en deux
// couleurs seulement, celles de la bulle qui le porte.
function mmss(s: number) {
  if (!Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s - m * 60)).padStart(2, '0')}`;
}

function VoiceNote({ url, mine }: { url: string; mine: boolean }) {
  const fg = mine ? colors.onAccent : colors.text;
  const piste = mine ? 'rgba(255,255,255,0.30)' : colors.surface2;
  const jauge = mine ? colors.onAccent : colors.accent;
  const audio = useRef<HTMLAudioElement | null>(null);
  const [joue, setJoue] = useState(false);
  const [pos, setPos] = useState(0);
  const [duree, setDuree] = useState(0);
  const [largeur, setLargeur] = useState(0);

  useEffect(() => {
    const a = new window.Audio(url);
    a.preload = 'metadata';
    audio.current = a;
    const temps = () => setPos(a.currentTime);
    // Chrome annonce une duree infinie pour les fichiers webm issus de MediaRecorder,
    // c'est le cas de tous les vocaux enregistres depuis le navigateur. On affiche
    // alors le temps ecoule seul plutot qu un « 0:00 » faux.
    const meta = () => setDuree(Number.isFinite(a.duration) ? a.duration : 0);
    const fin = () => {
      setJoue(false);
      setPos(0);
      a.currentTime = 0;
    };
    a.addEventListener('timeupdate', temps);
    a.addEventListener('loadedmetadata', meta);
    a.addEventListener('durationchange', meta);
    a.addEventListener('ended', fin);
    return () => {
      a.pause();
      a.removeEventListener('timeupdate', temps);
      a.removeEventListener('loadedmetadata', meta);
      a.removeEventListener('durationchange', meta);
      a.removeEventListener('ended', fin);
      audio.current = null;
    };
  }, [url]);

  const bascule = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      a.play().then(() => setJoue(true)).catch(() => setJoue(false));
    } else {
      a.pause();
      setJoue(false);
    }
  }, []);

  const avance = duree > 0 ? Math.min(1, pos / duree) : 0;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, width: 240, minHeight: 48 }}>
      <Pressable
        onPress={bascule}
        accessibilityRole="button"
        accessibilityLabel={joue ? 'Mettre en pause le message vocal' : 'Écouter le message vocal'}
        style={{
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: mine ? 'rgba(255,255,255,0.22)' : colors.surface2,
        }}
      >
        {joue ? (
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <View style={{ width: 4, height: 15, borderRadius: 1, backgroundColor: fg }} />
            <View style={{ width: 4, height: 15, borderRadius: 1, backgroundColor: fg }} />
          </View>
        ) : (
          <View
            style={{
              width: 0,
              height: 0,
              marginLeft: 3,
              borderTopWidth: 8,
              borderBottomWidth: 8,
              borderLeftWidth: 13,
              borderTopColor: 'transparent',
              borderBottomColor: 'transparent',
              borderLeftColor: fg,
            }}
          />
        )}
      </Pressable>
      <View style={{ flex: 1, gap: 6 }}>
        <Pressable
          accessibilityRole="adjustable"
          accessibilityLabel="Position dans le message vocal"
          onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
          onPress={(e) => {
            const a = audio.current;
            if (!a || !largeur || !(duree > 0)) return;
            const x = (e.nativeEvent as unknown as { locationX?: number }).locationX ?? 0;
            const t = Math.max(0, Math.min(duree, (x / largeur) * duree));
            a.currentTime = t;
            setPos(t);
          }}
          style={{ height: 20, justifyContent: 'center' }}
        >
          <View style={{ height: 4, borderRadius: 2, backgroundColor: piste, overflow: 'hidden' }}>
            <View style={{ width: `${avance * 100}%`, height: 4, backgroundColor: jauge }} />
          </View>
        </Pressable>
        <Text style={{ color: fg, fontFamily: fonts.body, fontSize: 16, lineHeight: 20, opacity: mine ? 0.9 : 1 }}>
          {duree > 0 ? `${mmss(pos)} / ${mmss(duree)}` : mmss(pos)}
        </Text>
      </View>
    </View>
  );
}

function Attachment({ m, mine }: { m: Message; mine: boolean }) {
  const url = useSignedUrl(m.storage_path);
  const fg = mine ? colors.onAccent : colors.text;
  if (!url) return <Text style={{ color: fg, fontFamily: fonts.body }}>Chargement…</Text>;
  if (m.kind === 'image')
    return (
      <Pressable accessibilityRole="imagebutton" accessibilityLabel="Ouvrir la photo" onPress={() => Linking.openURL(url)}>
        <Image source={{ uri: url }} style={{ width: 220, height: 220, borderRadius: 8 }} resizeMode="cover" accessibilityLabel="Photo envoyée" />
      </Pressable>
    );
  if (Platform.OS === 'web' && m.kind === 'audio') return <VoiceNote url={url} mine={mine} />;
  if (Platform.OS === 'web' && m.kind === 'video')
    return createElement(m.kind, {
      src: url,
      controls: true,
      preload: 'metadata',
      style: { width: 260, maxWidth: '100%', borderRadius: 8 },
    });
  const label = m.kind === 'video' ? 'Voir la vidéo' : m.kind === 'audio' ? 'Écouter le message vocal' : 'Ouvrir le PDF';
  const ico = m.kind === 'video' ? 'video' : m.kind === 'audio' ? 'micro' : 'document';
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => Linking.openURL(url)}
      style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: 10 }}
    >
      <Icon name={ico} color={fg} size={20} />
      <Text style={{ color: fg, fontFamily: fonts.bodyBold, fontWeight: '600', textDecorationLine: 'underline' }}>
        {label}
        {m.body ? ` · ${m.body}` : ''}
      </Text>
    </Pressable>
  );
}

export default function Chat({ clientId, header }: { clientId: string; header?: React.ReactNode }) {
  const { session } = useAuth();
  const me = session?.user.id;
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const scroll = useRef<ScrollRef | null>(null);

  const markRead = useCallback(async () => {
    if (!me) return;
    await supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('client_id', clientId)
      .neq('sender_id', me)
      .is('read_at', null);
  }, [clientId, me]);

  useEffect(() => {
    let active = true;
    supabase
      .from('messages')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at')
      .limit(300)
      .then(({ data }) => {
        if (active) setMessages((data as Message[]) ?? []);
        markRead();
      });
    // Temps réel : nouveaux messages de la conversation
    const channel = supabase
      .channel(`chat-${clientId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `client_id=eq.${clientId}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        if (m.sender_id !== me) markRead();
      })
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [clientId, me, markRead]);

  useEffect(() => {
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  }, [messages.length]);

  async function insert(row: Partial<Message>) {
    const { data, error: e } = await supabase
      .from('messages')
      .insert({ client_id: clientId, sender_id: me, ...row })
      .select('*')
      .single();
    if (e) throw e;
    setMessages((prev) => (prev.some((x) => x.id === data.id) ? prev : [...prev, data as Message]));
  }

  async function sendText() {
    const body = text.trim();
    if (!body || !me) return;
    setText('');
    setError(null);
    try {
      await insert({ kind: 'text', body });
    } catch {
      setText(body);
      setError("Message non envoyé. Vérifie ta connexion et réessaie.");
    }
  }

  async function upload(data: Blob | ArrayBuffer, name: string, mime: string, kind: Kind, label?: string) {
    const safe = name.replace(/[^\w.-]+/g, '_').slice(-60);
    const path = `${clientId}/${Date.now()}-${safe}`;
    const up = await supabase.storage.from('chat').upload(path, data, { contentType: mime });
    if (up.error) throw up.error;
    await insert({ kind, storage_path: path, body: label ?? null });
  }

  async function attach() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ['image/*', 'video/*', 'application/pdf', 'audio/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    if ((a.size ?? 0) > 50 * 1024 * 1024) return setError('Fichier trop lourd (50 Mo maximum).');
    setBusy(true);
    try {
      const data = Platform.OS === 'web' && a.file ? a.file : await (await fetch(a.uri)).blob();
      const kind = kindOf(a.mimeType, a.name);
      await upload(data, a.name, a.mimeType ?? 'application/octet-stream', kind, kind === 'pdf' ? a.name : undefined);
    } catch {
      setError("Le fichier n'a pas pu être envoyé.");
    }
    setBusy(false);
  }

  // Enregistrement vocal : MediaRecorder du navigateur sur le web, expo-audio sur iPhone/Android
  const webRec = useRef<{ rec: MediaRecorder; chunks: Blob[]; stream: MediaStream } | null>(null);

  async function startWeb() {
    const nav = (globalThis as { navigator?: Navigator }).navigator;
    if (!nav?.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('unsupported');
    }
    const stream = await nav.mediaDevices.getUserMedia({ audio: true });
    const types = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'];
    const mimeType = types.find((t) => MediaRecorder.isTypeSupported?.(t));
    const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data && e.data.size > 0 && chunks.push(e.data);
    rec.start();
    webRec.current = { rec, chunks, stream };
  }

  function stopWeb(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const cur = webRec.current;
      if (!cur) return reject(new Error('not recording'));
      cur.rec.onstop = () => {
        cur.stream.getTracks().forEach((t) => t.stop());
        webRec.current = null;
        resolve(new Blob(cur.chunks, { type: cur.rec.mimeType || 'audio/webm' }));
      };
      cur.rec.stop();
    });
  }

  async function toggleRecord() {
    setError(null);
    const web = Platform.OS === 'web';
    if (!recording) {
      try {
        if (web) await startWeb();
        else {
          const perm = await requestRecordingPermissionsAsync();
          if (!perm.granted) return setError("Autorise l'accès au micro pour envoyer un message vocal.");
          await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
          await recorder.prepareToRecordAsync();
          recorder.record();
        }
        setRecording(true);
      } catch (e) {
        setError(
          (e as Error)?.message === 'unsupported'
            ? "Ce navigateur ne permet pas l'enregistrement vocal. Essaie avec Safari ou Chrome à jour."
            : "Micro inaccessible : autorise l'accès au micro dans ton navigateur, puis réessaie."
        );
      }
      return;
    }
    setRecording(false);
    setBusy(true);
    try {
      let blob: Blob;
      if (web) blob = await stopWeb();
      else {
        await recorder.stop();
        if (!recorder.uri) throw new Error('no uri');
        blob = await (await fetch(recorder.uri)).blob();
      }
      if (blob.size < 1000) throw new Error('empty');
      const mime = (blob.type || (web ? 'audio/webm' : 'audio/mp4')).split(';')[0];
      const ext = mime.includes('mp4') ? 'm4a' : mime.includes('ogg') ? 'ogg' : 'webm';
      await upload(blob, `vocal.${ext}`, mime, 'audio', 'Message vocal');
    } catch (e) {
      setError((e as Error)?.message === 'empty' ? 'Message trop court : maintiens l’enregistrement au moins une seconde.' : "Le message vocal n'a pas pu être envoyé.");
    }
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <View style={{ maxWidth: 720, width: '100%', alignSelf: 'center' }}>{header}</View>
      </View>
      <ScrollView ref={scroll as never} contentContainerStyle={{ padding: 16, gap: 10, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        {messages.length === 0 ? (
          <Text style={{ color: colors.muted, fontFamily: fonts.body, textAlign: 'center', paddingVertical: 24 }}>
            Aucun message pour l'instant. Écris le premier !
          </Text>
        ) : null}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          return (
            <View key={m.id} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', gap: 4, alignItems: mine ? 'flex-end' : 'flex-start' }}>
              <View
                style={{
                  backgroundColor: mine ? colors.accent : colors.surface,
                  borderWidth: mine ? 0 : 1,
                  borderColor: colors.line,
                  paddingVertical: m.kind === 'image' ? 6 : 10,
                  paddingHorizontal: m.kind === 'image' ? 6 : 14,
                  borderRadius: 18,
                  borderBottomRightRadius: mine ? 4 : 18,
                  borderBottomLeftRadius: mine ? 18 : 4,
                }}
              >
                {m.kind === 'text' && m.body && isWaCallLink(m.body) ? (
                  <View style={{ gap: 8 }}>
                    {m.body.replace(/https?:\/\/call\.whatsapp\.com\/\S+/i, '').trim() ? (
                      <Text style={{ color: mine ? colors.onAccent : colors.text, fontFamily: fonts.body, fontSize: 17, lineHeight: 21 }}>
                        {m.body.replace(/https?:\/\/call\.whatsapp\.com\/\S+/i, '').trim()}
                      </Text>
                    ) : null}
                    <JoinCallButton url={m.body.match(/https?:\/\/call\.whatsapp\.com\/\S+/i)![0]} />
                  </View>
                ) : m.kind === 'text' ? (
                  <Text style={{ color: mine ? colors.onAccent : colors.text, fontFamily: fonts.body, fontSize: 17, lineHeight: 21 }}>{m.body}</Text>
                ) : (
                  <Attachment m={m} mine={mine} />
                )}
              </View>
              <Text style={{ color: colors.muted, fontSize: 16, fontFamily: fonts.body }}>
                {new Date(m.created_at).toLocaleString(dl(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                {mine && m.read_at ? ' · Lu' : ''}
              </Text>
            </View>
          );
        })}
      </ScrollView>
      {error ? <Text style={{ color: colors.danger, fontFamily: fonts.bodyMedium, fontWeight: '500', paddingHorizontal: 16, paddingBottom: 6, textAlign: 'center' }}>{error}</Text> : null}
      {recording ? (
        <Text style={{ color: colors.accent, fontFamily: fonts.bodyBold, fontWeight: '600', textAlign: 'center', paddingBottom: 6 }}>● Enregistrement… appuie à nouveau pour envoyer</Text>
      ) : null}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <RoundBtn icon="trombone" a11y="Joindre une photo, une vidéo ou un PDF" onPress={attach} disabled={busy || recording} />
          <TextInput
            accessibilityLabel="Message"
            value={text}
            onChangeText={setText}
            placeholder="Écrire un message…"
            placeholderTextColor={colors.muted}
            onSubmitEditing={sendText}
            multiline
            style={{
              flex: 1,
              minHeight: 46,
              maxHeight: 120,
              borderRadius: 23,
              borderWidth: 1,
              borderColor: colors.line,
              backgroundColor: colors.surface,
              color: colors.text,
              paddingHorizontal: 16,
              paddingTop: 12,
              fontFamily: fonts.body,
              fontSize: 17,
            }}
          />
          {text.trim() ? (
            <RoundBtn icon="envoyer" a11y="Envoyer" onPress={sendText} primary />
          ) : (
            <RoundBtn icon={recording ? 'arret' : 'micro'} a11y={recording ? "Arrêter et envoyer l'enregistrement" : 'Enregistrer un message vocal'} onPress={toggleRecord} primary disabled={busy} />
          )}
        </View>
      </View>
    </View>
  );
}

function RoundBtn({ icon, a11y, onPress, primary, disabled }: { icon: string; a11y: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        // 48 et non 46 : c'est la cible tactile minimale de l'app, et elle vaut ici
        // comme ailleurs. Deux pixels de moins sur le bouton d'envoi du chat, c'est
        // le bouton le plus pressé de l'app qui passe sous le seuil.
        width: touch.min,
        height: touch.min,
        borderRadius: touch.min / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? colors.accent : colors.surface,
        borderWidth: primary ? 0 : 1,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} color={primary ? colors.onAccent : colors.text} size={22} />
    </Pressable>
  );
}
