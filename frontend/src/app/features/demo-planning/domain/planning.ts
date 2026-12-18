export function toPlannedMinutes(hours: string): number | null {
  if (!hours.trim()) return null;
  const minutes = Number(hours) * 60;
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 2400 || minutes % 15 !== 0)
    throw new Error('Bitte 0.25 bis 40 Stunden in Viertelstunden angeben.');
  return minutes;
}

export function formatEffort(minutes: number | null): string {
  return minutes === null ? 'Nicht geschätzt' : new Intl.NumberFormat('de-CH', {maximumFractionDigits:2}).format(minutes / 60) + ' h';
}

// Fictional internal training roadmap. No official BiVo coverage or inferred competence.
export const demoRoadmap = [
  'Grundlagen & Git', 'Java, Testing & REST', 'Datenbanken & Web-UI', 'Projektarbeit & Qualität',
  'Integration & DevOps', 'Vertiefung & Eigenständigkeit', 'Komplexe Projekte & IPA-Vorbereitung', 'IPA & Abschluss'
] as const;
