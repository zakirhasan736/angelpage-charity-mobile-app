import React, { useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import { launchImageLibrary } from 'react-native-image-picker';
import AudioRecorderPlayer from 'react-native-audio-recorder-player';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { colors } from '../theme';
import type { LocalFile } from '../types';

const recorder = new AudioRecorderPlayer();

function fileFromPath(path: string, kind: 'image' | 'video' | 'audio'): LocalFile {
  const uri = path.startsWith('file://') || path.startsWith('content://') ? path : `file://${path}`;
  const stamp = Date.now();
  if (kind === 'audio') {
    return { uri, type: 'audio/mp4', name: `voice-${stamp}.m4a` };
  }
  if (kind === 'video') {
    const mov = path.toLowerCase().endsWith('.mov');
    return { uri, type: mov ? 'video/quicktime' : 'video/mp4', name: mov ? `video-${stamp}.mov` : `video-${stamp}.mp4` };
  }
  return { uri, type: 'image/jpeg', name: `photo-${stamp}.jpg` };
}

async function ensureCapture(video: boolean) {
  const camera = await Camera.requestCameraPermission();
  const mic = video ? await Camera.requestMicrophonePermission() : 'granted';
  if (camera !== 'granted' || mic !== 'granted') {
    Alert.alert('Camera is off', 'Allow Camera and Microphone in Settings, then try again.');
    return false;
  }
  return true;
}

/** Pick one photo from the library. Lives here so tests can mock native pickers in one place. */
export async function pickPhoto(): Promise<LocalFile | null> {
  const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
  const asset = result.assets?.[0];
  if (!asset?.uri) return null;
  return { uri: asset.uri, type: asset.type || 'image/jpeg', name: asset.fileName || `photo-${Date.now()}.jpg` };
}

export function CaptureActions({
  onPhoto,
  onVideo,
  allowVideo = true,
}: {
  onPhoto: (file: LocalFile) => void;
  onVideo?: (file: LocalFile) => void;
  allowVideo?: boolean;
}) {
  const [open, setOpen] = useState<'photo' | 'video' | null>(null);

  return (
    <View style={styles.row}>
      <Pressable style={styles.action} onPress={() => setOpen('photo')}>
        <Icon name="camera-outline" size={26} color={colors.primary} />
        <Text style={styles.actionText}>Camera</Text>
      </Pressable>
      <Pressable
        style={styles.action}
        onPress={async () => {
          const file = await pickPhoto();
          if (file) onPhoto(file);
        }}>
        <Icon name="image-outline" size={26} color={colors.primary} />
        <Text style={styles.actionText}>Photos</Text>
      </Pressable>
      {allowVideo && onVideo ? (
        <>
          <Pressable style={styles.action} onPress={() => setOpen('video')}>
            <Icon name="video-outline" size={26} color={colors.primary} />
            <Text style={styles.actionText}>Record</Text>
          </Pressable>
          <Pressable
            style={styles.action}
            onPress={async () => {
              const result = await launchImageLibrary({ mediaType: 'video', selectionLimit: 1 });
              const asset = result.assets?.[0];
              if (asset?.uri) onVideo({ uri: asset.uri, type: asset.type || 'video/mp4', name: asset.fileName || `video-${Date.now()}.mp4` });
            }}>
            <Icon name="filmstrip" size={26} color={colors.primary} />
            <Text style={styles.actionText}>Clip</Text>
          </Pressable>
        </>
      ) : null}
      <CameraModal
        mode={open}
        onClose={() => setOpen(null)}
        onFile={file => {
          if (open === 'video') onVideo?.(file);
          else onPhoto(file);
          setOpen(null);
        }}
      />
    </View>
  );
}

function CameraModal({
  mode,
  onClose,
  onFile,
}: {
  mode: 'photo' | 'video' | null;
  onClose: () => void;
  onFile: (file: LocalFile) => void;
}) {
  const device = useCameraDevice('back');
  const camera = useRef<Camera>(null);
  const [recording, setRecording] = useState(false);
  const [ready, setReady] = useState(false);

  const start = async () => {
    if (!camera.current || !(await ensureCapture(mode === 'video'))) return;
    setReady(true);
    if (mode === 'photo') {
      const photo = await camera.current.takePhoto();
      onFile(fileFromPath(photo.path, 'image'));
    }
  };

  const toggleVideo = async () => {
    if (!camera.current || !(await ensureCapture(true))) return;
    if (recording) {
      await camera.current.stopRecording();
      setRecording(false);
      return;
    }
    setRecording(true);
    camera.current.startRecording({
      fileType: 'mp4',
      onRecordingFinished: video => onFile(fileFromPath(video.path, 'video')),
      onRecordingError: error => {
        setRecording(false);
        Alert.alert('Recording stopped', error.message);
      },
    });
  };

  return (
    <Modal visible={mode !== null} animationType="slide" onRequestClose={onClose}>
      <View style={styles.modal}>
        {device ? (
          <Camera ref={camera} style={styles.preview} device={device} isActive={mode !== null} photo video audio onInitialized={() => setReady(true)} />
        ) : (
          <View style={styles.preview}>
            <Text style={styles.white}>No camera on this device.</Text>
          </View>
        )}
        <View style={styles.controls}>
          <Pressable onPress={onClose}><Text style={styles.white}>Close</Text></Pressable>
          {mode === 'photo' ? (
            <Pressable style={styles.shutter} disabled={!ready} onPress={start} />
          ) : (
            <Pressable style={[styles.shutter, recording && styles.shutterOn]} onPress={toggleVideo} />
          )}
          <Text style={styles.white}>{mode === 'video' ? (recording ? 'Stop' : 'Record') : 'Photo'}</Text>
        </View>
      </View>
    </Modal>
  );
}

export function VoiceNoteButton({ onFile }: { onFile: (file: LocalFile) => void }) {
  const [recording, setRecording] = useState(false);

  const toggle = async () => {
    const mic = await Camera.requestMicrophonePermission();
    if (mic !== 'granted') {
      Alert.alert('Microphone is off', 'Allow Microphone in Settings to record a voice note.');
      return;
    }
    if (recording) {
      const path = await recorder.stopRecorder();
      recorder.removeRecordBackListener();
      setRecording(false);
      if (path) onFile(fileFromPath(path, 'audio'));
      return;
    }
    await recorder.startRecorder();
    setRecording(true);
  };

  return (
    <Pressable style={[styles.action, recording && styles.actionOn]} onPress={toggle}>
      <Icon name={recording ? 'stop' : 'microphone-outline'} size={26} color={recording ? colors.white : colors.primary} />
      <Text style={[styles.actionText, recording && styles.actionTextOn]}>{recording ? 'Stop' : 'Voice'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  action: {
    flexGrow: 1,
    flexBasis: 70,
    height: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 18,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primaryLine,
  },
  actionOn: { backgroundColor: colors.danger, borderColor: colors.danger },
  actionText: { color: colors.primary, fontFamily: 'Poppins-SemiBold', fontSize: 12.5 },
  actionTextOn: { color: colors.white },
  modal: { flex: 1, backgroundColor: '#000' },
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  controls: {
    height: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#000',
  },
  shutter: { width: 74, height: 74, borderRadius: 37, backgroundColor: colors.white, borderWidth: 5, borderColor: 'rgba(255,255,255,0.45)' },
  shutterOn: { backgroundColor: colors.danger },
  white: { color: colors.white, fontFamily: 'Poppins-SemiBold', fontSize: 15 },
});
