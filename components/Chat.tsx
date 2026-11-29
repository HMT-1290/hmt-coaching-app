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
import { colors, fonts } from '../lib/theme';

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

function Attachment({ m, mine }: { m: Message; mine: boolean }) {
  const url = useSignedUrl(m.storage_path);
  const fg = mine ? '#FFFFFF' : colors.text;
  if (!url) return <Text style={{ color: fg, fontFamily: fonts.body }}>Chargement…</Text>;
  if (m.kind === 'image')
    return (
      <Pressable accessibilityRole="imagebutton" accessibilityLabel="Ouvrir la photo" onPress={() => Linking.openURL(url)}>
        <Image source={{ uri: url }} style={{ width: 220, height: 220, borderRadius: 8 }} resizeMode="cover" accessibilityLabel="Photo envoyée" />
      </Pressable>
    );
  if (Platform.OS === 'web' && (m.kind === 'video' || m.kind === 'audio'))
    return createElement(m.kind, {
      src: url,
      controls: true,
      preload: 'metadata',
      style: m.kind === 'video' ? { width: 260, maxWidth: '100%', borderRadius: 8 } : { width: 240 },
    });
  const label = m.kind === 'video' ? '▶ Voir la vidéo' : m.kind === 'audio' ? '▶ Écouter le message vocal' : '📄 Ouvrir le PDF';
  return (
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(url)} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ color: fg, fontFamily: fonts.bodyBold, textDecorationLine: 'underline' }}>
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
                  backgroundColor: mine ? colors.brandSoft : colors.surface,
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
                      <Text style={{ color: mine ? '#FFFFFF' : colors.text, fontFamily: fonts.body, fontSize: 17, lineHeight: 21 }}>
                        {m.body.replace(/https?:\/\/call\.whatsapp\.com\/\S+/i, '').trim()}
                      </Text>
                    ) : null}
                    <JoinCallButton url={m.body.match(/https?:\/\/call\.whatsapp\.com\/\S+/i)![0]} />
                  </View>
                ) : m.kind === 'text' ? (
                  <Text style={{ color: mine ? '#FFFFFF' : colors.text, fontFamily: fonts.body, fontSize: 17, lineHeight: 21 }}>{m.body}</Text>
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
      {error ? <Text style={{ color: colors.danger, fontFamily: fonts.bodyMedium, paddingHorizontal: 16, paddingBottom: 6, textAlign: 'center' }}>{error}</Text> : null}
      {recording ? (
        <Text style={{ color: colors.brand, fontFamily: fonts.bodyBold, textAlign: 'center', paddingBottom: 6 }}>● Enregistrement… appuie à nouveau pour envoyer</Text>
      ) : null}
      <View style={{ borderTopWidth: 1, borderTopColor: colors.line, padding: 12 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', maxWidth: 720, width: '100%', alignSelf: 'center' }}>
          <RoundBtn label="📎" a11y="Joindre une photo, une vidéo ou un PDF" onPress={attach} disabled={busy || recording} />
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
            <RoundBtn label="➤" a11y="Envoyer" onPress={sendText} primary />
          ) : (
            <RoundBtn label={recording ? '■' : '🎙'} a11y={recording ? "Arrêter et envoyer l'enregistrement" : 'Enregistrer un message vocal'} onPress={toggleRecord} primary disabled={busy} />
          )}
        </View>
      </View>
    </View>
  );
}

function RoundBtn({ label, a11y, onPress, primary, disabled }: { label: string; a11y: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: primary ? colors.brand : colors.surface,
        borderWidth: primary ? 0 : 1,
        borderColor: colors.line,
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ fontSize: 18, color: primary ? colors.onBrand : colors.text }}>{label}</Text>
    </Pressable>
  );
}
