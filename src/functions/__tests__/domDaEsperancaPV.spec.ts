import { cloneDeep } from 'lodash';
import { recalculateSheet } from '../recalculateSheet';
import {
  calculateMulticlassPM,
  calculateMulticlassPV,
  findClassDescription,
} from '../multiclass';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import GRANTED_POWERS from '../../data/systems/tormenta20/powers/grantedPowers';
import combatPowers from '../../data/systems/tormenta20/powers/combatPowers';

/** Níveis por classe, na ordem; a primeira é a principal. */
function makeSheet(
  levels: [string, number][],
  sabedoria: number,
  constituicao = 0
): CharacterSheet {
  const sheet = createMockCharacterSheet();
  const names = levels.flatMap(([name, n]) => Array<string>(n).fill(name));
  sheet.nivel = names.length;
  sheet.classe = cloneDeep(findClassDescription(levels[0][0])!);
  sheet.classLevels = names.map((className, i) => ({
    level: i + 1,
    className,
  }));
  sheet.atributos[Atributo.SABEDORIA].value = sabedoria;
  sheet.atributos[Atributo.CONSTITUICAO].value = constituicao;
  sheet.generalPowers = [cloneDeep(GRANTED_POWERS.DOM_DA_ESPERANCA)];
  return sheet;
}

const withVitalidade = (sheet: CharacterSheet): CharacterSheet => ({
  ...sheet,
  generalPowers: [...sheet.generalPowers, cloneDeep(combatPowers.VITALIDADE)],
});

describe('Dom da Esperança (Tormenta20 p. 133): Sabedoria nos PV', () => {
  it.each([
    [
      'Clérigo 1/Arcanista 9',
      [
        ['Clérigo', 1],
        ['Arcanista', 9],
      ],
      9,
      124,
    ],
    [
      'Nobre 1/Paladino 9',
      [
        ['Nobre', 1],
        ['Paladino', 9],
      ],
      3,
      91,
    ],
    ['Guerreiro 4', [['Guerreiro', 4]], 3, 47],
  ] as [string, [string, number][], number, number][])(
    '%s: cada nível com o PV da própria classe',
    (_label, levels, sab, pv) => {
      expect(recalculateSheet(makeSheet(levels, sab)).pv).toBe(pv);
    }
  );

  it('ignora a Constituição', () => {
    const sheet = makeSheet([['Guerreiro', 4]], 3, 5);
    expect(recalculateSheet(sheet).pv).toBe(47);
  });

  it('não apaga bônus de PV, bônus manual nem PV máximo manual', () => {
    const sheet = withVitalidade(makeSheet([['Guerreiro', 4]], 3));
    expect(recalculateSheet(sheet).pv).toBe(51);
    expect(recalculateSheet({ ...sheet, bonusPV: 10 }).pv).toBe(61);
    expect(recalculateSheet({ ...sheet, manualMaxPV: 99 }).pv).toBe(99);
  });

  it('mexer só no equipamento (skipPVRecalc) não muda os PV', () => {
    const sheet = recalculateSheet({
      ...withVitalidade(makeSheet([['Guerreiro', 4]], 3)),
      bonusPV: 10,
    });
    const after = recalculateSheet(sheet, sheet, undefined, {
      skipPVRecalc: true,
    });
    expect(after.pv).toBe(61);
  });

  it('classe principal homebrew fora do catálogo ainda dá os PV dela', () => {
    const sheet = makeSheet(
      [
        ['Guerreiro', 4],
        ['Arcanista', 1],
      ],
      3
    );
    const comCatalogo = recalculateSheet(sheet).pv;
    const homebrew = cloneDeep(sheet);
    homebrew.classe.name = 'Classe Homebrew';
    homebrew.classLevels = homebrew.classLevels!.map((cl) =>
      cl.className === 'Guerreiro'
        ? { ...cl, className: 'Classe Homebrew' }
        : cl
    );
    expect(calculateMulticlassPV(homebrew, Atributo.SABEDORIA)).toBe(
      comCatalogo
    );
    expect(calculateMulticlassPM(homebrew)).toBe(calculateMulticlassPM(sheet));
  });
});
