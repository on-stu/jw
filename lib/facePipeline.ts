import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import {
  LEFT_EYE_INDICES,
  MOUTH_INDICES,
  RIGHT_EYE_INDICES,
  UPPER_LIP_INDICES,
  type NormalizedLandmark,
} from "./landmarks";
import {
  centroid,
  drawCoverCrop,
  distance,
  fitBBoxToAspectRatio,
  fitBBoxToAspectRatioExpandDown,
  getBoundingBox,
  getRollAngleDegrees,
  rotateImage,
  toPixelPoints,
  type BBox,
} from "./geometry";

const WASM_BASE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const CELL_SIZE = 300;
const GUTTER = 4;

let landmarkerPromise: Promise<FaceLandmarker> | null = null;

export async function initFaceLandmarker(): Promise<FaceLandmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      const { FaceLandmarker, FilesetResolver } = await import(
        "@mediapipe/tasks-vision"
      );

      const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
      return FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: MODEL_URL,
          delegate: "GPU",
        },
        runningMode: "IMAGE",
        numFaces: 1,
      });
    })();
  }

  return landmarkerPromise;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("이미지를 불러올 수 없습니다."));
    };

    image.src = url;
  });
}

function imageToCanvas(image: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context를 생성할 수 없습니다.");
  }

  ctx.drawImage(image, 0, 0);
  return canvas;
}

function detectLandmarks(
  landmarker: FaceLandmarker,
  source: HTMLCanvasElement,
): NormalizedLandmark[] {
  const result = landmarker.detect(source);
  if (!result.faceLandmarks.length) {
    throw new Error("얼굴을 찾을 수 없습니다. 정면 사진을 사용해 주세요.");
  }

  return result.faceLandmarks[0];
}

function getRegionBBox(
  landmarks: NormalizedLandmark[],
  indices: readonly number[],
  imageWidth: number,
  imageHeight: number,
  aspectRatio: number,
  paddingRatio = 0.35,
): BBox {
  const points = toPixelPoints(landmarks, indices, imageWidth, imageHeight);
  const bbox = getBoundingBox(points, paddingRatio);
  return fitBBoxToAspectRatio(bbox, aspectRatio);
}

function getNoseBBox(
  landmarks: NormalizedLandmark[],
  imageWidth: number,
  imageHeight: number,
): BBox {
  const rightEyeCenter = centroid(
    toPixelPoints(landmarks, RIGHT_EYE_INDICES, imageWidth, imageHeight),
  );
  const leftEyeCenter = centroid(
    toPixelPoints(landmarks, LEFT_EYE_INDICES, imageWidth, imageHeight),
  );
  const interEyeDistance = distance(rightEyeCenter, leftEyeCenter);
  const noseTip = toPixelPoints(landmarks, [4], imageWidth, imageHeight)[0];

  const size = interEyeDistance * 0.44;
  const centerX = noseTip.x;
  const centerY = noseTip.y + interEyeDistance * 0.08;

  let bbox: BBox = {
    x: centerX - size / 2,
    y: centerY - size / 2,
    width: size,
    height: size,
  };

  const eyePoints = toPixelPoints(
    landmarks,
    [...RIGHT_EYE_INDICES, ...LEFT_EYE_INDICES],
    imageWidth,
    imageHeight,
  );
  const eyeBottomY = Math.max(...eyePoints.map((point) => point.y));
  const minTopY = eyeBottomY + interEyeDistance * 0.14;

  if (bbox.y < minTopY) {
    bbox.y = minTopY;
    bbox.height = size;
  }

  const upperLipPoints = toPixelPoints(
    landmarks,
    UPPER_LIP_INDICES,
    imageWidth,
    imageHeight,
  );
  const lipTopY = Math.min(...upperLipPoints.map((point) => point.y));
  const maxBottomY = lipTopY - interEyeDistance * 0.06;

  if (bbox.y + bbox.height > maxBottomY) {
    bbox.height = Math.max(maxBottomY - bbox.y, size * 0.75);
  }

  return fitBBoxToAspectRatioExpandDown(bbox, 1);
}

function composeCollage(
  source: HTMLCanvasElement,
  landmarks: NormalizedLandmark[],
): HTMLCanvasElement {
  const width = source.width;
  const height = source.height;

  const rightEyeBBox = getRegionBBox(
    landmarks,
    RIGHT_EYE_INDICES,
    width,
    height,
    1,
  );
  const noseBBox = getNoseBBox(landmarks, width, height);
  const leftEyeBBox = getRegionBBox(
    landmarks,
    LEFT_EYE_INDICES,
    width,
    height,
    1,
  );
  const mouthBBox = getRegionBBox(landmarks, MOUTH_INDICES, width, height, 3);

  const outputWidth = CELL_SIZE * 3 + GUTTER * 2;
  const outputHeight = CELL_SIZE * 2 + GUTTER;

  const output = document.createElement("canvas");
  output.width = outputWidth;
  output.height = outputHeight;

  const ctx = output.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context를 생성할 수 없습니다.");
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outputWidth, outputHeight);

  const topCells = [
    { bbox: rightEyeBBox, x: 0 },
    { bbox: noseBBox, x: CELL_SIZE + GUTTER },
    { bbox: leftEyeBBox, x: (CELL_SIZE + GUTTER) * 2 },
  ];

  for (const cell of topCells) {
    drawCoverCrop(
      ctx,
      source,
      width,
      height,
      cell.bbox,
      cell.x,
      0,
      CELL_SIZE,
      CELL_SIZE,
    );
  }

  drawCoverCrop(
    ctx,
    source,
    width,
    height,
    mouthBBox,
    0,
    CELL_SIZE + GUTTER,
    outputWidth,
    CELL_SIZE,
  );

  return output;
}

export async function processFaceImage(file: File): Promise<HTMLCanvasElement> {
  const landmarker = await initFaceLandmarker();
  const image = await loadImageFromFile(file);
  const sourceCanvas = imageToCanvas(image);

  const initialLandmarks = detectLandmarks(landmarker, sourceCanvas);

  const rightEyeCenter = centroid(
    toPixelPoints(
      initialLandmarks,
      RIGHT_EYE_INDICES,
      sourceCanvas.width,
      sourceCanvas.height,
    ),
  );
  const leftEyeCenter = centroid(
    toPixelPoints(
      initialLandmarks,
      LEFT_EYE_INDICES,
      sourceCanvas.width,
      sourceCanvas.height,
    ),
  );

  const rollAngle = getRollAngleDegrees(rightEyeCenter, leftEyeCenter);
  const eyesMidpoint = {
    x: (rightEyeCenter.x + leftEyeCenter.x) / 2,
    y: (rightEyeCenter.y + leftEyeCenter.y) / 2,
  };

  let workingCanvas = sourceCanvas;
  let workingLandmarks = initialLandmarks;

  if (Math.abs(rollAngle) >= 0.5) {
    workingCanvas = rotateImage(sourceCanvas, -rollAngle, eyesMidpoint);
    try {
      workingLandmarks = detectLandmarks(landmarker, workingCanvas);
    } catch {
      workingCanvas = sourceCanvas;
      workingLandmarks = initialLandmarks;
    }
  }

  return composeCollage(workingCanvas, workingLandmarks);
}
