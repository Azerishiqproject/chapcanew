export type DatePromptMode = 'date' | 'birthdate';

// Both kinds share openings; read the requested date rather than guessing from the first word.
export const DATE_PROMPTS = [
  'Təlimatı sona qədər oxuyun və {date} aşağıdakı düymələrlə daxil edin.',
  'Davam etmək üçün tələb olunan məlumatı yazın: {date}.',
  'Bu yoxlamada sizdən {date} gün, ay və il ardıcıllığı ilə daxil etmək tələb olunur.',
  'Aşağıdakı sahələri doldurun; burada {date} qeyd etməlisiniz.',
  'Diqqətlə oxuyun: bu dəfə {date} rəqəmlərlə yazın.',
  'Növbəti əməliyyat üçün {date} göstərilən tarix sahələrinə daxil edin.',
  'Yoxlamanı tamamlamaq üçün aşağıdakı düymələrdən istifadə edərək {date} yazın.',
  'Soruşulan məlumatı dəqiqləşdirin və {date} uyğun sahələrə qeyd edin.',
  'Gün, ay və il sahələrində {date} göstərməyiniz xahiş olunur.',
  'Bu tapşırığın cavabı olaraq {date} aşağıdakı rəqəmlərlə daxil edin.',
  'Məlumatı daxil etməzdən əvvəl oxuyun: siz {date} yazmalısınız.',
  'Tarix sahələrini tamamlayarkən {date} əsas götürün.',
  'Aşağıdakı rəqəm düymələri ilə cavab verin: {date} daxil edin.',
  'Hazır göstərilən hissə varsa onu saxlayın, qalan sahələrdə {date} tamamlayın.',
  'Yazılacaq məlumatı diqqətlə seçin: bu yoxlama üçün {date} daxil edin.',
  'Təhlükəsizlik yoxlamasının bu hissəsində {date} qeyd edin.',
  'Cavabınızı gün, ay və il üzrə hazırlayın; {date} yazmağınız tələb olunur.',
  'Ekrandakı tarix xanalarını {date} göstərmək üçün doldurun.',
  'Zəhmət olmasa, tapşırığı oxuyub {date} aşağıdakı sahələrə daxil edin.',
  'Sonrakı mərhələyə keçmək üçün soruşulan məlumatı yazın: {date}.',
] as const;

export function pickDatePrompt(previous?: number, random = Math.random) {
  const choices = DATE_PROMPTS.map((_, index) => index).filter(index => index !== previous);
  return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
}

export function datePrompt(mode: DatePromptMode, index: number, configuredDate = false) {
  const target = mode === 'birthdate' ? 'doğum tarixinizi' : configuredDate ? 'ayarlarda saxladığınız tarixi' : 'bugünkü tarixi';
  return DATE_PROMPTS[index].replace('{date}', target);
}
