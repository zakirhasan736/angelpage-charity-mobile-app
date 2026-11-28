/**
 * react-native-audio-recorder-player 3.6.12 builds an AAC converter from a
 * 0-channel input on iOS 18+/Simulator (status -50) and activates AVAudioSession
 * on the main thread. Rewrite recorder settings and session setup.
 */
const fs = require('fs');
const path = require('path');

const file = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-audio-recorder-player',
  'ios',
  'RNAudioRecorderPlayer.swift',
);

if (!fs.existsSync(file)) {
  process.exit(0);
}

const MARKER = '// AP_AUDIO_SESSION_FIX';
let source = fs.readFileSync(file, 'utf8');
if (source.includes(MARKER)) {
  process.exit(0);
}

const original = `        func startRecording() {
            let settings = [
                AVSampleRateKey: sampleRate!,
                AVFormatIDKey: avFormat,
                AVNumberOfChannelsKey: numberOfChannel!,
                AVEncoderAudioQualityKey: audioQuality!,
                AVLinearPCMBitDepthKey: avLPCMBitDepth ?? AVLinearPCMBitDepthKey.count,
                AVLinearPCMIsBigEndianKey: avLPCMIsBigEndian ?? true,
                AVLinearPCMIsFloatKey: avLPCMIsFloatKey ?? false,
                AVLinearPCMIsNonInterleaved: avLPCMIsNonInterleaved ?? false,
                 AVEncoderBitRateKey: bitRate!
            ] as [String : Any]

            do {
                audioRecorder = try AVAudioRecorder(url: audioFileURL!, settings: settings)

                if (audioRecorder != nil) {
                    audioRecorder.prepareToRecord()
                    audioRecorder.delegate = self
                    audioRecorder.isMeteringEnabled = _meteringEnabled
                    let isRecordStarted = audioRecorder.record()

                    if !isRecordStarted {
                        reject("RNAudioPlayerRecorder", "Error occured during initiating recorder", nil)
                        return
                    }

                    startRecorderTimer()

                    resolve(audioFileURL?.absoluteString)
                    return
                }

                reject("RNAudioPlayerRecorder", "Error occured during initiating recorder", nil)
            } catch {
                reject("RNAudioPlayerRecorder", "Error occured during recording", nil)
            }
        }

        audioSession = AVAudioSession.sharedInstance()

        do {
            try audioSession.setCategory(.playAndRecord, mode: avMode, options: [AVAudioSession.CategoryOptions.defaultToSpeaker, AVAudioSession.CategoryOptions.allowBluetooth])
            try audioSession.setActive(true)

            audioSession.requestRecordPermission { granted in
                DispatchQueue.main.async {
                    if granted {
                        startRecording()
                    } else {
                        reject("RNAudioPlayerRecorder", "Record permission not granted", nil)
                    }
                }
            }
        } catch {
            reject("RNAudioPlayerRecorder", "Failed to record", nil)
        }`;

const patched = `        func startRecording() {
            ${MARKER}
            var settings: [String: Any] = [
                AVFormatIDKey: avFormat,
                AVSampleRateKey: sampleRate!,
                AVNumberOfChannelsKey: numberOfChannel!,
                AVEncoderAudioQualityKey: audioQuality!,
            ]
            if avFormat == kAudioFormatLinearPCM {
                settings[AVLinearPCMBitDepthKey] = avLPCMBitDepth ?? 16
                settings[AVLinearPCMIsBigEndianKey] = avLPCMIsBigEndian ?? false
                settings[AVLinearPCMIsFloatKey] = avLPCMIsFloatKey ?? false
                settings[AVLinearPCMIsNonInterleaved] = avLPCMIsNonInterleaved ?? false
            }

            do {
                audioRecorder = try AVAudioRecorder(url: audioFileURL!, settings: settings)

                if (audioRecorder != nil) {
                    audioRecorder.prepareToRecord()
                    audioRecorder.delegate = self
                    audioRecorder.isMeteringEnabled = _meteringEnabled
                    let isRecordStarted = audioRecorder.record()

                    if !isRecordStarted {
                        reject("RNAudioPlayerRecorder", "Error occured during initiating recorder", nil)
                        return
                    }

                    startRecorderTimer()

                    resolve(audioFileURL?.absoluteString)
                    return
                }

                reject("RNAudioPlayerRecorder", "Error occured during initiating recorder", nil)
            } catch {
                reject("RNAudioPlayerRecorder", "Error occured during recording", nil)
            }
        }

        audioSession = AVAudioSession.sharedInstance()

        func activateAndRecord() {
            do {
                try audioSession.setCategory(
                    .playAndRecord,
                    mode: AVAudioSession.Mode.default,
                    options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers]
                )
                try? audioSession.setPreferredSampleRate(Double(sampleRate ?? 44100))
                try? audioSession.setPreferredInputNumberOfChannels(1)
                try audioSession.setActive(true)
            } catch {
                reject("RNAudioPlayerRecorder", "Failed to record", nil)
                return
            }

            audioSession.requestRecordPermission { granted in
                DispatchQueue.main.async {
                    if granted {
                        startRecording()
                    } else {
                        reject("RNAudioPlayerRecorder", "Record permission not granted", nil)
                    }
                }
            }
        }

        DispatchQueue.global(qos: .userInitiated).async {
            activateAndRecord()
        }`;

if (!source.includes(original)) {
  console.warn('patch-audio-recorder-ios: expected Swift block not found; skip');
  process.exit(0);
}

fs.writeFileSync(file, source.replace(original, patched));
console.log('Patched RNAudioRecorderPlayer.swift for iOS audio session / PCM recording');
