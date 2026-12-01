export type DatePromptMode = 'date' | 'birthdate';

// Both kinds share openings; read the requested date rather than guessing from the first word.
export const DATE_PROMPTS = [
  'Aşağıdakı düymələrdən istifadə edərək {date} daxil edin.',
  'Zəhmət olmasa, {date} aşağıdakı sahələrə yazın.',
  'Tarix sahələrinə {date} daxil edin.',
  'Gün, ay və il xanalarında {date} qeyd edin.',
  'Rəqəm düymələrindən istifadə edərək {date} yazın.',
  'Boş xanaları dolduraraq {date} göstərin.',
  'Bu bölməyə {date} daxil edin.',
  'Aşağıdakı xanalarda {date} qeyd edin.',
  'Rəqəmlərlə {date} yazın.',
  'Gün, ay və il ardıcıllığı ilə {date} daxil edin.',
  'Davam etmək üçün {date} qeyd edin.',
  'Bu sahələrdə {date} göstərin.',
  'Tarix xanalarında {date} tamamlayın.',
  'Ekrandakı düymələrlə {date} yazın.',
  'Aşağıdakı tarix bölməsində {date} qeyd edin.',
  'Boş sahələrə {date} gün, ay və il ardıcıllığı ilə daxil edin.',
  'Göstərilən rəqəm düymələri ilə {date} daxil edin.',
  'Növbəti mərhələyə keçmək üçün {date} yazın.',
  'Zəhmət olmasa, tarix xanalarına {date} daxil edin.',
  'Tarix məlumatı kimi {date} qeyd edin.',
] as const;

export function pickDatePrompt(previous?: number, random = Math.random) {
  const choices = DATE_PROMPTS.map((_, index) => index).filter(index => index !== previous);
  return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
}

export function datePrompt(mode: DatePromptMode, index: number) {
  const target = mode === 'birthdate' ? 'doğum tarixinizi' : 'bugünkü tarixi';
  return DATE_PROMPTS[index].replace('{date}', target);
}
