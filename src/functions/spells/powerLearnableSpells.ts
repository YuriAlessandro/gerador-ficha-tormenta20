import { dataRegistry } from '../../data/registry';
import type CharacterSheet from '../../interfaces/CharacterSheet';
import type { SheetActionStep } from '../../interfaces/CharacterSheet';
import type { Spell } from '../../interfaces/Spells';
import type { SupplementId } from '../../types/supplement.types';
import {
  getClassLevelsMap,
  getClassSpellPath,
  getHighestSpellCircle,
} from '../multiclass';
import { getCharacterPowerNames } from '../powers';
import {
  buildSpellPool,
  partitionCrossTraditionByCircle,
} from '../spellPathUtils';
import { resolveActionSchools } from './spellSchoolEditing';

type LearnAnySpellAction = Pick<
  Extract<SheetActionStep, { type: 'learnAnySpellFromHighestCircle' }>,
  'allowedType' | 'schoolsFromClass' | 'maxCircle' | 'includeCrossTradition'
> & { schools?: readonly string[] };

/**
 * Magias da tradição oposta que as classes conjuradoras da ficha deixam
 * aprender como se fossem da delas: Linhagem Abençoada (teto de círculo pelas
 * Heranças), Necromante e Teurgista Místico.
 *
 * Teurgista: "uma magia de cada círculo". O círculo que já tem a sua sai da
 * lista; escolher duas do mesmo círculo de uma vez não é barrado aqui. Na
 * Linhagem Abençoada quem limita é a própria linhagem (`crossTraditionRules`).
 */
function getCrossTraditionSpells(
  sheet: CharacterSheet,
  allowedType: 'Arcane' | 'Divine',
  maxCircle: number,
  supplements: SupplementId[]
): Spell[] {
  if (!sheet.classe) return [];
  const ownedPowerNames = getCharacterPowerNames(sheet);
  const knownNames = (sheet.spells ?? []).map((spell) => spell.nome);
  return [...getClassLevelsMap(sheet)].flatMap(([className, level]) => {
    const spellPath = getClassSpellPath(sheet, className)?.spellPath;
    if (
      spellPath?.spellType !== allowedType ||
      typeof spellPath.spellCircleAvailableAtLevel !== 'function'
    )
      return [];
    const pool = buildSpellPool({
      spellPath,
      maxCircle: Math.min(
        maxCircle,
        spellPath.spellCircleAvailableAtLevel(level)
      ),
      supplements,
      ownedPowerNames,
    });
    const names =
      spellPath.crossTraditionLimit && !spellPath.crossTraditionRules
        ? partitionCrossTraditionByCircle(
            pool.crossNamesByCircle,
            knownNames,
            spellPath.crossTraditionLimit
          ).keepNames
        : pool.crossNames;
    return pool.spells.filter((spell) => names.has(spell.nome));
  });
}

/**
 * Magias que um poder do tipo "aprende magias de qualquer círculo que possa
 * lançar" oferece. Fonte única do seletor, do sorteio e do verificador de
 * builds. NÃO desconta as magias que a ficha já conhece.
 */
export function getPowerLearnableSpells(
  sheet: CharacterSheet,
  action: LearnAnySpellAction,
  supplements: SupplementId[]
): Spell[] {
  const { allowedType } = action;
  const highestCircle = Math.min(
    getHighestSpellCircle(sheet, allowedType) || 1,
    action.maxCircle ?? Infinity
  );

  const spells: Spell[] = [];
  for (let circle = 1; circle <= highestCircle; circle += 1) {
    if (allowedType !== 'Divine')
      spells.push(
        ...dataRegistry.getArcaneSpellsByCircleAndSupplements(
          circle,
          supplements
        )
      );
    if (allowedType !== 'Arcane')
      spells.push(
        ...dataRegistry.getDivineSpellsByCircleAndSupplements(
          circle,
          supplements
        )
      );
  }
  if (action.includeCrossTradition && allowedType !== 'Both')
    spells.push(
      ...getCrossTraditionSpells(sheet, allowedType, highestCircle, supplements)
    );

  const schools = resolveActionSchools(
    sheet,
    action.schools,
    action.schoolsFromClass
  );
  const seen = new Set<string>();
  return spells.filter((spell) => {
    if (seen.has(spell.nome)) return false;
    seen.add(spell.nome);
    return schools.length === 0 || schools.includes(spell.school);
  });
}
