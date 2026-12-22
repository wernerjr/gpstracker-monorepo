import type { TrackingSession } from '@/types/location';
import { formatDistance, formatDuration, formatSpeed } from './format';

export type CsvValue = string | number | null | undefined;

export const SESSION_CSV_HEADERS = [
  'Data/Hora',
  'Duração',
  'Velocidade Média',
  'Velocidade Máxima',
  'Distância Total',
] as const;

export function escapeCsvValue(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(rows: ReadonlyArray<ReadonlyArray<CsvValue>>): string {
  return rows
    .map((row) => row.map(escapeCsvValue).join(','))
    .join('\n');
}

export function sessionsToCsv(sessions: ReadonlyArray<TrackingSession>): string {
  const rows: CsvValue[][] = [
    [...SESSION_CSV_HEADERS],
    ...sessions.map((session) => [
      new Date(session.startTime).toISOString(),
      formatDuration(session.startTime, session.endTime),
      formatSpeed(session.averageSpeed),
      formatSpeed(session.maxSpeed),
      formatDistance(session.distance),
    ]),
  ];

  return buildCsv(rows);
}

export function formatCsvFilename(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `dispositivos-${year}-${month}-${day}-${hours}${minutes}.csv`;
}
