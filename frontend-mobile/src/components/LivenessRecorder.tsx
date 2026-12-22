// components/LivenessRecorder.tsx
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useRef, useState, useCallback, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { deleteTempFiles } from '../utils/tempFiles';

const RECORD_DURATION_MS = 4000;

const INSTRUCTIONS = [
  'Regardez droit vers la caméra',
  'Tournez légèrement la tête',
  'Clignez des yeux lentement',
  'Souriez naturellement',
];

interface LivenessRecorderProps {
  /**
   * Return the upload's promise: the video is deleted from the phone as soon as
   * it settles.
   */
  onComplete: (videoUri: string) => void | Promise<unknown>;
  onError?: (error: string) => void;
}

export function LivenessRecorder({ onComplete, onError }: LivenessRecorderProps) {
  const cameraRef = useRef<CameraView>(null);

  // SDK 54 : les deux permissions sont obligatoires pour record()
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

  const [isRecording, setIsRecording] = useState(false);
  const [step, setStep] = useState(0);
  const [countdown, setCountdown] = useState(4);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const requestPermissions = useCallback(async () => {
    const cam = await requestCameraPermission();
    const mic = await requestMicPermission();
    return cam.granted && mic.granted;
  }, [requestCameraPermission, requestMicPermission]);

  const startRecording = useCallback(async () => {
    if (!cameraRef.current || isRecording) return;

    // Reset state
    setIsRecording(true);
    setStep(0);
    setCountdown(4);
    progressAnim.setValue(0);

    // Progress bar animation
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: RECORD_DURATION_MS,
      useNativeDriver: false,
    }).start();

    // Instruction cycling
    let currentStep = 0;
    let currentCountdown = 4;
    intervalRef.current = setInterval(() => {
      currentStep = Math.min(currentStep + 1, INSTRUCTIONS.length - 1);
      currentCountdown = Math.max(currentCountdown - 1, 0);
      setStep(currentStep);
      setCountdown(currentCountdown);
    }, 1000);

    // SDK 54 correct pattern : PAS de await direct
    // recordAsync() retourne une Promise qui résout quand stopRecording() est appelé
    let videoUri: string | undefined;
    cameraRef.current.recordAsync({ maxDuration: RECORD_DURATION_MS / 1000 })
      .then(async (video) => {
        videoUri = video?.uri;
        if (intervalRef.current) clearInterval(intervalRef.current);
        setIsRecording(false);
        if (videoUri) {
          await onComplete(videoUri);
        } else {
          onError?.('Vidéo non capturée');
        }
      })
      .catch((err: Error) => {
        // "already recording" ou "permission denied" etc.
        console.error('[LivenessRecorder] recordAsync error:', err.message);
        onError?.(err.message);
      })
      .finally(() => {
        if (intervalRef.current) clearInterval(intervalRef.current);
        setIsRecording(false);
        deleteTempFiles(videoUri);
      });

    // Auto-stop après durée définie
    setTimeout(() => {
      if (cameraRef.current) {
        try {
          cameraRef.current.stopRecording();
        } catch (e) {
          // already stopped — safe to ignore
        }
      }
    }, RECORD_DURATION_MS + 200); // +200ms buffer

  }, [isRecording, onComplete, onError, progressAnim]);

  // Permissions manquantes
  const needsPermission = !cameraPermission?.granted || !micPermission?.granted;

  if (needsPermission) {
    return (
      <View style={styles.center}>
        <Text style={styles.permText}>
          Permissions caméra et microphone requises pour l'enregistrement vidéo
        </Text>
        <TouchableOpacity style={styles.permBtn} onPress={requestPermissions}>
          <Text style={styles.permBtnText}>Autoriser les accès</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing="front"
        mode="video"          // ← obligatoire SDK 54 pour activer record()
        videoQuality="480p"   // ← léger pour Android bas de gamme
      >
        <View style={styles.overlay}>
          {/* Oval guide */}
          <View style={[
            styles.faceOval,
            isRecording && styles.faceOvalRecording,
          ]} />

          {/* Instruction */}
          <View style={styles.instructionBox}>
            <Text style={styles.instructionText}>
              {INSTRUCTIONS[step]}
            </Text>
          </View>

          {/* Progress bar */}
          {isRecording && (
            <View style={styles.progressTrack}>
                <Animated.View style={[
                  styles.progressBar,
                  {
                    width: progressAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                  },
                ]} />
            </View>
          )}

          {/* Countdown */}
          {isRecording && (
            <Text style={styles.countdown}>{countdown}s</Text>
          )}

          {/* Recording indicator */}
          {isRecording && (
            <View style={styles.recDot} />
          )}
        </View>
      </CameraView>

      {!isRecording && (
        <TouchableOpacity style={styles.startBtn} onPress={startRecording}>
          <Text style={styles.startBtnText}>▶ Démarrer la vérification</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#000' },
  camera:     { flex: 1 },
  overlay:    { flex: 1, justifyContent: 'center', alignItems: 'center' },

  faceOval: {
    width: 200, height: 270,
    borderWidth: 3, borderColor: '#00E5FF',
    borderRadius: 100,
  },
  faceOvalRecording: {
    borderColor: '#10B981',  // vert = enregistrement en cours
    borderWidth: 4,
  },

  instructionBox: {
    position: 'absolute', bottom: 130,
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 12, maxWidth: '80%',
  },
  instructionText: {
    color: '#fff', fontSize: 16, textAlign: 'center', fontFamily: 'Inter-Medium'
  },

  progressTrack: {
    position: 'absolute', bottom: 100,
    width: '70%', height: 6, backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3, overflow: 'hidden'
  },
  progressBar: {
    height: '100%', backgroundColor: '#10B981',
    borderRadius: 3,
  },

  countdown: {
    position: 'absolute', top: 60,
    color: '#00E5FF', fontSize: 36, fontWeight: 'bold',
  },

  recDot: {
    position: 'absolute', top: 68, right: 30,
    width: 14, height: 14, borderRadius: 7,
    backgroundColor: '#EF4444',
  },

  startBtn: {
    marginHorizontal: 32, marginVertical: 24, padding: 18,
    backgroundColor: '#10B981', borderRadius: 16,
    alignItems: 'center',
  },
  startBtnText: { fontWeight: 'bold', fontSize: 17, color: '#fff' },

  center:      { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: '#000' },
  permText:    { color: '#fff', textAlign: 'center', marginBottom: 24, fontSize: 16, fontFamily: 'Inter-Regular' },
  permBtn:     { backgroundColor: '#10B981', paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12 },
  permBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
