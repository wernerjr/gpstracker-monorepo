import type { TrackingSession } from '@/types/location';

export type CsvValue = string | number | null | undefined;

const UTF8_BOM = '\uFEFF';

export const SESSION_CSV_HEADERS = [
  'Data/Hora',
  'Duração (s)',
  'Velocidade Média (km/h)',
  'Velocidade Máxima (km/h)',
  'Distância Total (km)',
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

function roundToTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function sessionsToCsv(sessions: ReadonlyArray<TrackingSession>): string {
  const rows: CsvValue[][] = [
    [...SESSION_CSV_HEADERS],
    ...sessions.map((session) => [
      new Date(session.startTime).toISOString(),
      Math.floor((session.endTime - session.startTime) / 1000),
      roundToTwoDecimals(session.averageSpeed),
      roundToTwoDecimals(session.maxSpeed),
      roundToTwoDecimals(session.distance / 1000),
    ]),
  ];

  return `${UTF8_BOM}${buildCsv(rows)}`;
}

export function formatCsvFilename(date: Date): string {
  const pad = (value: number) => value.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());

  return `sessoes-${year}-${month}-${day}-${hours}${minutes}.csv`;
}
