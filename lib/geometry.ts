import type { NormalizedLandmark } from "./landmarks";

export type Point = { x: number; y: number };

export type BBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export function toPixelPoints(
  landmarks: NormalizedLandmark[],
  indices: readonly number[],
  imageWidth: number,
  imageHeight: number,
): Point[] {
  return indices.map((index) => ({
    x: landmarks[index].x * imageWidth,
    y: landmarks[index].y * imageHeight,
  }));
}

export function centroid(points: Point[]): Point {
  const total = points.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }),
    { x: 0, y: 0 },
  );
  return { x: total.x / points.length, y: total.y / points.length };
}

export function getRollAngleDegrees(rightEye: Point, leftEye: Point): number {
  const dx = leftEye.x - rightEye.x;
  const dy = leftEye.y - rightEye.y;
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

export function rotateImage(
  source: HTMLCanvasElement | HTMLImageElement,
  angleDegrees: number,
  center: Point,
): HTMLCanvasElement {
  const width =
    source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
  const height =
    source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;

  if (Math.abs(angleDegrees) < 0.5) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas context를 생성할 수 없습니다.");
    }
    ctx.drawImage(source, 0, 0);
    return canvas;
  }

  const radians = (angleDegrees * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const newWidth = Math.ceil(width * cos + height * sin);
  const newHeight = Math.ceil(width * sin + height * cos);

  const canvas = document.createElement("canvas");
  canvas.width = newWidth;
  canvas.height = newHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas context를 생성할 수 없습니다.");
  }

  const offsetX = (newWidth - width) / 2;
  const offsetY = (newHeight - height) / 2;

  ctx.translate(offsetX + center.x, offsetY + center.y);
  ctx.rotate(radians);
  ctx.drawImage(source, -center.x, -center.y, width, height);

  return canvas;
}

export function distance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function fitBBoxToAspectRatioExpandDown(
  bbox: BBox,
  aspectRatio: number,
): BBox {
  const currentRatio = bbox.width / bbox.height;

  if (currentRatio > aspectRatio) {
    return {
      x: bbox.x,
      y: bbox.y,
      width: bbox.width,
      height: bbox.width / aspectRatio,
    };
  }

  const newWidth = bbox.height * aspectRatio;
  const delta = (newWidth - bbox.width) / 2;
  return {
    x: bbox.x - delta,
    y: bbox.y,
    width: newWidth,
    height: bbox.height,
  };
}

export function scaleBBoxAroundCenter(
  bbox: BBox,
  scale: number,
  center: Point,
): BBox {
  const halfWidth = (bbox.width * scale) / 2;
  const halfHeight = (bbox.height * scale) / 2;

  return {
    x: center.x - halfWidth,
    y: center.y - halfHeight,
    width: halfWidth * 2,
    height: halfHeight * 2,
  };
}

export function getBoundingBox(
  points: Point[],
  paddingRatio = 0.35,
): BBox {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);

  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const width = maxX - minX;
  const height = maxY - minY;
  const padX = width * paddingRatio;
  const padY = height * paddingRatio;

  return {
    x: minX - padX,
    y: minY - padY,
    width: width + padX * 2,
    height: height + padY * 2,
  };
}

export function fitBBoxToAspectRatio(bbox: BBox, aspectRatio: number): BBox {
  const currentRatio = bbox.width / bbox.height;

  if (currentRatio > aspectRatio) {
    const newHeight = bbox.width / aspectRatio;
    const delta = (newHeight - bbox.height) / 2;
    return {
      x: bbox.x,
      y: bbox.y - delta,
      width: bbox.width,
      height: newHeight,
    };
  }

  const newWidth = bbox.height * aspectRatio;
  const delta = (newWidth - bbox.width) / 2;
  return {
    x: bbox.x - delta,
    y: bbox.y,
    width: newWidth,
    height: bbox.height,
  };
}

export function clampBBox(bbox: BBox, imageWidth: number, imageHeight: number): BBox {
  const x = Math.max(0, bbox.x);
  const y = Math.max(0, bbox.y);
  const maxWidth = imageWidth - x;
  const maxHeight = imageHeight - y;

  return {
    x,
    y,
    width: Math.min(bbox.width, maxWidth),
    height: Math.min(bbox.height, maxHeight),
  };
}

export function drawCoverCrop(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  bbox: BBox,
  destX: number,
  destY: number,
  destWidth: number,
  destHeight: number,
): void {
  const clamped = clampBBox(bbox, sourceWidth, sourceHeight);
  const sx = Math.max(0, Math.floor(clamped.x));
  const sy = Math.max(0, Math.floor(clamped.y));
  const sw = Math.min(sourceWidth - sx, Math.ceil(clamped.width));
  const sh = Math.min(sourceHeight - sy, Math.ceil(clamped.height));

  ctx.drawImage(source, sx, sy, sw, sh, destX, destY, destWidth, destHeight);
}
