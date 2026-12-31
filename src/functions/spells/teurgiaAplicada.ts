import CharacterSheet from '../../interfaces/CharacterSheet';
import { ClassPower } from '../../interfaces/Class';
import { GeneralPower } from '../../interfaces/Poderes';
import { countDistinctionPowers } from '../../premium/functions/distinctions';
import { getClassLevelsMap, getRawClassSpellPath } from '../multiclass';
import { sheetHasPowerNamed } from '../powers/hasPowerNamed';

export const TEURGIA_APLICADA = 'Teurgia Aplicada';
const TEURGISTA_HERMETICO_ID = 'teurgista-hermetico';

/**
 * As duas classes da Teurgia Aplicada: uma de magias arcanas e outra de
 * divinas. Com mais de uma candidata por tradição, a de maior nível (é a
 * escolha que mais rende). `undefined` se faltar uma das tradições.
 */
function getTeurgiaClasses(
  sheet: CharacterSheet
): [string, string] | undefined {
  const casters = Array.from(getClassLevelsMap(sheet))
    .sort((a, b) => b[1] - a[1])
    .map(([className]) => ({
      className,
      spellType: getRawClassSpellPath(sheet, className)?.spellPath.spellType,
    }));
  const pick = (type: 'Arcane' | 'Divine', except?: string) =>
    casters.find((c) => c.spellType === type && c.className !== except) ??
    casters.find((c) => c.spellType === 'Both' && c.className !== except);

  const arcane = pick('Arcane');
  const divine = pick('Divine', arcane?.className);
  return arcane && divine ? [arcane.className, divine.className] : undefined;
}

/**
 * Teurgia Aplicada (Deuses de Arton p. 135): "você soma seu total de poderes
 * da distinção no seu nível de cada uma dessas classes (até o limite de seu
 * nível de personagem) para determinar o total de PM que pode gastar nessas
 * magias e os círculos máximos de magia a que tem acesso".
 *
 * `pendingPower` é o poder escolhido no nível que está sendo montado, que
 * ainda não está na ficha.
 */
export function getTeurgiaBonus(
  sheet: CharacterSheet,
  className: string,
  pendingPower?: GeneralPower | ClassPower
): number {
  const hasPower =
    pendingPower?.name === TEURGIA_APLICADA ||
    sheetHasPowerNamed(sheet, TEURGIA_APLICADA);
  if (!hasPower || !getTeurgiaClasses(sheet)?.includes(className)) return 0;

  const pendingCounts =
    !!pendingPower &&
    'distinctionId' in pendingPower &&
    pendingPower.distinctionId === TEURGISTA_HERMETICO_ID &&
    !sheetHasPowerNamed(sheet, pendingPower.name);
  return (
    countDistinctionPowers(sheet, TEURGISTA_HERMETICO_ID) +
    (pendingCounts ? 1 : 0)
  );
}

/**
 * Nível na classe para círculo máximo e limite de PM. Não vale para a
 * quantidade de magias aprendidas, que segue o nível da classe.
 */
export function getCastingLevel(
  sheet: CharacterSheet,
  className: string,
  classLevel: number,
  pending: { power?: GeneralPower | ClassPower; characterLevel?: number } = {}
): number {
  const bonus = getTeurgiaBonus(sheet, className, pending.power);
  if (bonus === 0) return classLevel;
  // `nivel` pode vir trocado pelo nível de classe (filtro do assistente).
  const characterLevel =
    pending.characterLevel ??
    Math.max(sheet.nivel, sheet.classLevels?.length ?? 0);
  return Math.max(classLevel, Math.min(characterLevel, classLevel + bonus));
}
