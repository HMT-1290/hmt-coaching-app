import { getLang, t } from './i18n';
// Messages d'encouragement après une séance ou une semaine complète.
const SESSION = [
  'Séance validée. Chaque répétition compte, et tu viens d’en ajouter une belle série.',
  'Bravo ! Tu as tenu ton engagement aujourd’hui. C’est comme ça que les résultats arrivent.',
  'Excellent travail. Ton corps enregistre chaque effort, ton coach aussi.',
  'Une séance de plus au compteur. La régularité bat toujours la motivation.',
  'Bien joué ! Tu viens de faire ce que la plupart remettent à demain.',
  'Mission accomplie. Hydrate-toi, récupère bien, et sois fier·e de toi.',
  'Tu progresses. Peut-être pas visible aujourd’hui, mais chaque séance construit la suite.',
];

const WEEK = [
  'Semaine complète ! 100 % des séances réalisées. C’est exactement ce qui fait la différence.',
  'Toutes tes séances de la semaine sont faites. Tu construis une vraie habitude, bravo !',
  'Semaine bouclée à 100 %. Ton engagement est remarquable, continue sur cette lancée.',
  'Objectif hebdo atteint ! Prends un moment pour savourer : tu l’as mérité.',
];

const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

export function sessionMessage(): string {
  return t(pick(SESSION));
}

export function weekMessage(week: number, phase: string, totalWeeks: number): string {
  const base = t(pick(WEEK));
  const en = getLang() === 'en';
  if (week === totalWeeks)
    return en
      ? `${base} And that was the last week of the programme: congratulations, you made it to the end!`
      : `${base} Et c’était la dernière semaine du programme : félicitations, tu es allé·e au bout !`;
  if (week % 4 === 0)
    return en
      ? `${base} You are finishing the ${phase} phase, what comes next looks even stronger.`
      : `${base} Tu termines la phase ${phase}, la suite s’annonce encore plus forte.`;
  return base;
}

export function milestone(total: number): string | null {
  const marks: Record<number, string> = {
    1: 'Première séance terminée : le plus dur, c’est de commencer. C’est fait !',
    5: '5 séances réalisées : tu as lancé la machine.',
    10: '10 séances : l’habitude est en train de s’installer.',
    25: '25 séances : un quart de centaine, impressionnant !',
    50: '50 séances : tu fais partie des plus réguliers du studio.',
    100: '100 séances : légendaire. Toute l’équipe HMT est fière de toi.',
  };
  return marks[total] ? t(marks[total]) : null;
}
