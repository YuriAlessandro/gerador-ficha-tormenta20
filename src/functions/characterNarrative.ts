import type { CharacterNarrative } from '@/interfaces/CharacterSheet';

export const NARRATIVE_FIELDS = [
  { key: 'backstory', label: 'História', minRows: 5 },
  { key: 'personality', label: 'Personalidade', minRows: 2 },
  { key: 'homeland', label: 'Terra natal', minRows: 1 },
  { key: 'appearance', label: 'Aparência', minRows: 2 },
] as const;

export const getNarrativeText = (
  narrative: CharacterNarrative | undefined,
  key: keyof CharacterNarrative
): string => {
  const value = narrative?.[key];
  return typeof value === 'string' ? value : '';
};

export const normalizeNarrative = (
  narrative: CharacterNarrative
): CharacterNarrative | undefined => {
  const result: CharacterNarrative = {};

  NARRATIVE_FIELDS.forEach(({ key }) => {
    const value = getNarrativeText(narrative, key).trim();
    if (value) result[key] = value;
  });

  return Object.keys(result).length ? result : undefined;
};
