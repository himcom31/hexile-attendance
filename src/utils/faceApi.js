import * as faceapi from '@vladmandic/face-api';

const MODEL_URL = '/models';
let modelsLoaded = null;

// Load the models once and reuse them
export function loadFaceModels() {
  if (!modelsLoaded) {
    modelsLoaded = Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
  }
  return modelsLoaded;
}

function distance(p, q) {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

// Eye Aspect Ratio: about 0.3 when the eye is open, close to 0 when it is closed
function eyeAspectRatio(eye) {
  const vertical1 = distance(eye[1], eye[5]);
  const vertical2 = distance(eye[2], eye[4]);
  const horizontal = distance(eye[0], eye[3]);
  return (vertical1 + vertical2) / (2 * horizontal);
}

// One detection from the video: 128-number descriptor and the average eye openness (EAR)
export async function captureSample(video) {
  const result = await faceapi
    .detectSingleFace(video)
    .withFaceLandmarks()
    .withFaceDescriptor();

  if (!result) return null;

  const left = result.landmarks.getLeftEye();
  const right = result.landmarks.getRightEye();
  const ear = (eyeAspectRatio(left) + eyeAspectRatio(right)) / 2;

  return {
    descriptor: Array.from(result.descriptor),
    ear,
  };
}

// Kept for existing callers (QR enrollment page)
export async function captureDescriptor(video) {
  const sample = await captureSample(video);
  return sample ? sample.descriptor : null;
}