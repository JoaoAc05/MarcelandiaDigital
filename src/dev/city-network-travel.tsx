import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, CarFront, Check, MapPin, X } from "lucide-react";
import {
  ARRIVAL_MS,
  DEPARTURE_MS,
  TRAVEL_MS,
  travelProgress,
  travelStage,
} from "./city-network-travel-policy";
import { drawRoadTrip } from "./city-network-travel-scene";
import "./city-network-travel.css";

type Props = {
  origin: string;
  destination: string;
  preview?: string;
  onComplete: () => void;
  onCancel: () => void;
};

export default function NetworkTravel({
  origin,
  destination,
  preview,
  onComplete,
  onCancel,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const startedAt = useRef(0);
  const callbacks = useRef({ onComplete, onCancel });
  callbacks.current = { onComplete, onCancel };
  const completed = useRef(false);
  const [elapsed, setElapsed] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const stage = travelStage(elapsed);
  function complete() {
    if (completed.current) return;
    completed.current = true;
    callbacks.current.onComplete();
  }
  function cancel() {
    if (completed.current) return;
    completed.current = true;
    callbacks.current.onCancel();
  }

  useEffect(() => {
    completed.current = false;
    startedAt.current = performance.now();
    cancelButton.current?.focus({ preventScroll: true });
    let frame = 0,
      lastDraw = -Infinity;
    const node = canvas.current!;
    const ctx = node.getContext("2d");
    let width = 0,
      height = 0;
    const paint = (ms: number) => {
      if (!ctx || width < 2 || height < 2) return;
      drawRoadTrip(
        ctx,
        width,
        height,
        Math.max(0, ms - DEPARTURE_MS) / 1000,
        Math.max(0, Math.min(1, (ms - ARRIVAL_MS + 1000) / 1000)),
        destination,
      );
    };
    const resize = () => {
      const ratio = Math.min(1.25, window.devicePixelRatio || 1);
      width = Math.max(1, node.clientWidth);
      height = Math.max(1, node.clientHeight);
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      // Resizing the backing store erases the canvas. Only resize when
      // necessary, and paint immediately so the road is ready before fading in.
      if (node.width !== pixelWidth) node.width = pixelWidth;
      if (node.height !== pixelHeight) node.height = pixelHeight;
      ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
      const now = performance.now();
      paint(now - startedAt.current);
      lastDraw = now;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    resize();
    const tick = (now: number) => {
      if (completed.current) return;
      const ms = now - startedAt.current;
      if (ms >= DEPARTURE_MS - 300 && now - lastDraw >= 32) {
        paint(ms);
        lastDraw = now;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // The interface clock is independent of frame rate. A slow device must
    // not silently skip the arrival postcard when the road rendering lags.
    const update = () =>
      setElapsed((prev) =>
        Math.max(
          prev,
          Math.min(TRAVEL_MS, performance.now() - startedAt.current),
        ),
      );
    const progressTimer = window.setInterval(update, 100);
    const departureTimer = window.setTimeout(
      () => setElapsed((prev) => Math.max(prev, DEPARTURE_MS)),
      DEPARTURE_MS,
    );
    const arrivalTimer = window.setTimeout(
      () => setElapsed((prev) => Math.max(prev, ARRIVAL_MS)),
      ARRIVAL_MS,
    );
    return () => {
      completed.current = true;
      cancelAnimationFrame(frame);
      window.clearInterval(progressTimer);
      window.clearTimeout(departureTimer);
      window.clearTimeout(arrivalTimer);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    if (stage !== "arrival") return;
    // Give the welcome card a real reading interval after it has been
    // committed, even if previous frames were delayed.
    const delay = Math.max(
      1650,
      TRAVEL_MS - (performance.now() - startedAt.current),
    );
    const timer = window.setTimeout(complete, delay);
    return () => window.clearTimeout(timer);
  }, [stage]);

  const message =
    stage === "departure"
      ? "Preparando a partida"
      : stage === "road"
        ? "Pé na estrada!"
        : "Chegamos ao destino";
  return (
    <div
      className={"network-journey journey-" + stage}
      aria-label="Animação de viagem virtual"
    >
      <div className="journey-scenery">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="journey-scenery-vignette" />
      </div>
      <div className="journey-top">
        <div className="journey-itinerary">
          <div className="journey-origin">
            <span>Partida</span>
            <strong>{origin}</strong>
          </div>
          <span className="journey-route-arrow">
            <ArrowRight size={20} />
          </span>
          <div className="journey-destination">
            <span>Destino</span>
            <strong>{destination}</strong>
          </div>
        </div>
        <button
          ref={cancelButton}
          type="button"
          className="journey-cancel"
          onClick={cancel}
          aria-label="Cancelar viagem e voltar ao mapa"
        >
          <X size={20} />
        </button>
      </div>
      {stage === "arrival" && (
        <div className="journey-postcard">
          {preview && !imageFailed && (
            <img src={preview} alt="" onError={() => setImageFailed(true)} />
          )}
          <div className="journey-arrival-text">
            <div className="journey-arrival-icon">
              <MapPin size={26} />
            </div>
            <p>Bem-vindo a</p>
            <h2>{destination}</h2>
          </div>
        </div>
      )}
      <div className="journey-bottom">
        <div className="journey-status">
          <div className="journey-stage-icon">
            {stage === "arrival" ? <Check size={21} /> : <CarFront size={23} />}
          </div>
          <div className="journey-state">
            <strong role="status" aria-live="polite">
              {message}
            </strong>
            <div
              className="journey-progress"
              role="progressbar"
              aria-label="Progresso da viagem"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(travelProgress(elapsed) * 100)}
            >
              <span style={{ width: travelProgress(elapsed) * 100 + "%" }} />
            </div>
            <div className="journey-phases" aria-hidden="true">
              <span
                className={
                  stage === "departure"
                    ? "journey-phase-current"
                    : "journey-phase-done"
                }
              >
                Partida
              </span>
              <span
                className={
                  stage === "road"
                    ? "journey-phase-current"
                    : stage === "arrival"
                      ? "journey-phase-done"
                      : ""
                }
              >
                Estrada
              </span>
              <span
                className={stage === "arrival" ? "journey-phase-current" : ""}
              >
                Chegada
              </span>
            </div>
          </div>
          <button className="journey-skip" type="button" onClick={complete}>
            Pular <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
