'use client';

import { useState } from 'react';
import { MapModal } from './MapModal';
import { TrackingSession } from '@/types/location';
import { formatDate, formatSpeed, formatDistance, formatDuration } from '@/utils/format';

const LIGHT_MAX_SPEED_KMH = 20;
const MODERATE_MAX_SPEED_KMH = 60;

type SessionIntensity = 'light' | 'moderate' | 'fast';

interface SessionIntensityBadge {
  label: string;
  className: string;
}

function classifySessionIntensity(maxSpeedKmh: number): SessionIntensity {
  if (maxSpeedKmh <= LIGHT_MAX_SPEED_KMH) return 'light';
  if (maxSpeedKmh <= MODERATE_MAX_SPEED_KMH) return 'moderate';
  return 'fast';
}

const SESSION_INTENSITY_BADGES: Record<SessionIntensity, SessionIntensityBadge> = {
  light: {
    label: 'Leve',
    className: 'border-green-500/30 bg-green-500/15 text-green-400',
  },
  moderate: {
    label: 'Moderada',
    className: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
  },
  fast: {
    label: 'Rápida',
    className: 'border-red-500/30 bg-red-500/15 text-red-400',
  },
};

interface SessionCardProps {
  session: TrackingSession;
}

export function SessionCard({ session }: SessionCardProps) {
  const [isMapOpen, setIsMapOpen] = useState(false);
  const intensityBadge = SESSION_INTENSITY_BADGES[classifySessionIntensity(session.maxSpeed)];

  return (
    <>
      <div 
        className="bg-neutral-900/90 rounded-xl border border-primary-900/50 p-4 hover:border-primary-700/50 transition-colors cursor-pointer"
        onClick={() => setIsMapOpen(true)}
      >
        <div className="flex justify-between items-start gap-3 mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">
              {formatDate(session.startTime)}
            </h3>
            <p className="text-primary-400 mt-1">
              {formatDuration(session.startTime, session.endTime)}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium ${intensityBadge.className}`}
          >
            {intensityBadge.label}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="flex flex-col justify-between">
            <p className="text-gray-400 text-sm">Velocidade Média</p>
            <p className="text-primary-400 text-lg font-semibold">
              {formatSpeed(session.averageSpeed)}
            </p>
          </div>
          <div className="flex flex-col justify-between">
            <p className="text-gray-400 text-sm">Velocidade Máxima</p>
            <p className="text-primary-400 text-lg font-semibold">
              {formatSpeed(session.maxSpeed)}
            </p>
          </div>
          <div className="flex flex-col justify-between">
            <p className="text-gray-400 text-sm">Distância Total</p>
            <p className="text-primary-400 text-lg font-semibold">
              {formatDistance(session.distance)}
            </p>
          </div>
        </div>
      </div>

      <MapModal
        isOpen={isMapOpen}
        onClose={() => setIsMapOpen(false)}
        locations={session.locations}
        startTime={session.startTime}
        maxSpeed={session.maxSpeed}
        averageSpeed={session.averageSpeed}
        distance={session.distance}
      />
    </>
  );
} 