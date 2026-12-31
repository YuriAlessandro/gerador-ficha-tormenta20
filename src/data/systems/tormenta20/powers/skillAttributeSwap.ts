import type { SheetBonus } from '../../../../interfaces/CharacterSheet';
import type Skill from '../../../../interfaces/Skills';
import type { Atributo } from '../atributos';

/**
 * "Você pode usar X para a perícia (em vez de Y)": a perícia passa para X só
 * quando X é maior. A volta para Y é do recálculo, que desfaz a troca de poder
 * antes de reaplicar (`CompleteSkill.modAttrFromPower`).
 */
export function skillAttributeSwap(
  powerName: string,
  skill: Skill,
  attribute: Atributo,
  insteadOf: Atributo
): SheetBonus {
  return {
    source: { type: 'power', name: powerName },
    target: { type: 'ModifySkillAttribute', skill, attribute },
    modifier: { type: 'Fixed', value: 0 },
    condition: {
      combinator: 'AND',
      clauses: [
        {
          kind: 'attributeCompare',
          attribute,
          op: 'lte',
          otherAttribute: insteadOf,
          negate: true,
        },
      ],
    },
  };
}
