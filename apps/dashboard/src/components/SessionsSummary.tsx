import { TrackingSession } from '@/types/location';
import { formatDistance, formatDuration, formatSpeed } from '@/utils/format';

interface SessionsSummaryProps {
  sessions: ReadonlyArray<TrackingSession>;
}

interface SummaryMetric {
  label: string;
  value: string;
}

function summarizeSessions(sessions: ReadonlyArray<TrackingSession>): SummaryMetric[] {
  const totalDistance = sessions.reduce((sum, session) => sum + session.distance, 0);
  const totalDurationMs = sessions.reduce(
    (sum, session) => sum + Math.max(0, session.endTime - session.startTime),
    0
  );
  const maxSpeed = sessions.reduce(
    (currentMax, session) => Math.max(currentMax, session.maxSpeed),
    0
  );

  return [
    { label: 'Sessões', value: String(sessions.length) },
    { label: 'Distância total', value: formatDistance(totalDistance) },
    { label: 'Tempo total', value: formatDuration(0, totalDurationMs) || '0s' },
    { label: 'Velocidade máxima', value: formatSpeed(maxSpeed) },
  ];
}

export function SessionsSummary({ sessions }: SessionsSummaryProps) {
  const metrics = summarizeSessions(sessions);

  return (
    <div className="flex-1 min-w-0 bg-neutral-900/90 rounded-xl border border-primary-900/50 p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="flex flex-col justify-between">
            <p className="text-gray-400 text-sm">{metric.label}</p>
            <p className="text-primary-400 text-lg font-semibold">{metric.value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
