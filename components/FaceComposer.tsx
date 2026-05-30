"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { initFaceLandmarker, processFaceImage } from "@/lib/facePipeline";

type Status = "loading-model" | "ready" | "processing" | "error";

export default function FaceComposer() {
  const [status, setStatus] = useState<Status>("loading-model");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousResultUrl = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    initFaceLandmarker()
      .then(() => {
        if (!cancelled) {
          setStatus("ready");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("error");
          setErrorMessage("모델을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previousResultUrl.current) {
        URL.revokeObjectURL(previousResultUrl.current);
      }
    };
  }, []);

  const setResult = useCallback((canvas: HTMLCanvasElement) => {
    if (previousResultUrl.current) {
      URL.revokeObjectURL(previousResultUrl.current);
    }

    const url = canvas.toDataURL("image/png");
    previousResultUrl.current = url;
    setResultUrl(url);
  }, []);

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file || !file.type.startsWith("image/")) {
        setStatus("error");
        setErrorMessage("이미지 파일만 업로드할 수 있습니다.");
        return;
      }

      if (status === "loading-model") {
        return;
      }

      setStatus("processing");
      setErrorMessage(null);

      try {
        const resultCanvas = await processFaceImage(file);
        setResult(resultCanvas);
        setStatus("ready");
      } catch (error) {
        setResultUrl(null);
        setStatus("error");
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "이미지 처리 중 오류가 발생했습니다.",
        );
      }
    },
    [setResult, status],
  );

  const onInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files?.[0]);
  };

  const downloadResult = () => {
    if (!resultUrl) {
      return;
    }

    const link = document.createElement("a");
    link.href = resultUrl;
    link.download = "face-collage.png";
    link.click();
  };

  const isBusy = status === "loading-model" || status === "processing";

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-8 px-4 py-10">
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          이종원 고추 너무 작아~ ㅎㅎ
        </h1>
        <p className="text-sm leading-6 text-zinc-600">
          사진 업로드 ㄱㄱㄱ
        </p>
      </header>

      <div
        role="button"
        tabIndex={0}
        onClick={() => !isBusy && fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && !isBusy) {
            fileInputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (!isBusy) {
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 transition-colors ${
          isDragging
            ? "border-zinc-900 bg-zinc-50"
            : "border-zinc-300 bg-white hover:border-zinc-400"
        } ${isBusy ? "pointer-events-none opacity-60" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onInputChange}
        />

        {status === "loading-model" && (
          <p className="text-sm text-zinc-600">모델 불러오는 중...</p>
        )}

        {status === "processing" && (
          <div className="flex flex-col items-center gap-3">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900" />
            <p className="text-sm text-zinc-600">이미지 처리 중...</p>
          </div>
        )}

        {(status === "ready" || status === "error") && (
          <>
            <p className="text-sm font-medium text-zinc-800">
              사진을 드래그하거나 클릭해서 업로드
            </p>
            <p className="mt-1 text-xs text-zinc-500">JPG, PNG 등 이미지 파일</p>
          </>
        )}
      </div>

      {errorMessage && (
        <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMessage}
        </p>
      )}

      {resultUrl && (
        <section className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resultUrl}
              alt="얼굴 특징 콜라주 결과"
              className="h-auto w-full"
            />
          </div>
          <button
            type="button"
            onClick={downloadResult}
            className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
          >
            이미지 저장
          </button>
        </section>
      )}
    </div>
  );
}
