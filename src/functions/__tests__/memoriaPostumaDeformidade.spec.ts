import { cloneDeep } from 'lodash';
import OSTEON from '../../data/systems/tormenta20/races/osteon';
import LEFOU from '../../data/systems/tormenta20/races/lefou';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { ManualPowerSelections } from '../../interfaces/PowerSelections';
import Skill from '../../interfaces/Skills';
import tormentaPowers from '../../data/systems/tormenta20/powers/tormentaPowers';
import { applyRaceAbilities } from '../general';
import { withInheritedRaceAbility } from '../raceHeritageAbilities';

/**
 * Regressão (relato de nov/2026): Osteon com Lefou como raça anterior que
 * escolhe Deformidade na Memória Póstuma recebia a Deformidade sorteada. A
 * habilidade entrava em `raca.abilities` no meio do laço de
 * `applyRaceAbilities`, que percorria o array original: ela só era aplicada no
 * recálculo seguinte, sem as escolhas do jogador.
 */
const buildOsteonLefou = (): CharacterSheet => {
  const sheet = createMockCharacterSheet();
  sheet.raca = { ...cloneDeep(OSTEON), oldRace: cloneDeep(LEFOU) };
  return sheet;
};

const memoriaPostumaDeformidade = (
  deformidade: ManualPowerSelections[string]
): ManualPowerSelections => ({
  'Memória Póstuma': {
    osteonOldRace: 'Lefou',
    raceAbilities: [{ raceName: 'Lefou', abilityName: 'Deformidade' }],
  },
  Deformidade: deformidade,
});

describe('Memória Póstuma (Osteon-Lefou) com Deformidade', () => {
  it('aplica as duas perícias escolhidas, sem poder da Tormenta', () => {
    const sheet = applyRaceAbilities(
      buildOsteonLefou(),
      memoriaPostumaDeformidade({
        skills: [Skill.ATLETISMO, Skill.FURTIVIDADE],
      })
    );

    expect(sheet.lefouDeformidadeSkills).toEqual([
      Skill.ATLETISMO,
      Skill.FURTIVIDADE,
    ]);
    expect(sheet.lefouDeformidadePower).toBeUndefined();
    const deformidadeBonuses = sheet.sheetBonuses.filter(
      (b) => b.source.type === 'power' && b.source.name === 'Deformidade'
    );
    expect(deformidadeBonuses).toHaveLength(2);
  });

  it('aplica uma perícia e o poder da Tormenta escolhidos', () => {
    const tormentaPower = Object.values(tormentaPowers)[0];
    const sheet = applyRaceAbilities(
      buildOsteonLefou(),
      memoriaPostumaDeformidade({
        skills: [Skill.INTIMIDACAO],
        powers: [tormentaPower],
      })
    );

    expect(sheet.lefouDeformidadeSkills).toEqual([Skill.INTIMIDACAO]);
    expect(sheet.lefouDeformidadePower).toBe(tormentaPower.name);
    expect(sheet.generalPowers.map((p) => p.name)).toContain(
      tormentaPower.name
    );
  });

  it('a Deformidade aparece uma única vez nas habilidades da raça', () => {
    const sheet = applyRaceAbilities(
      buildOsteonLefou(),
      memoriaPostumaDeformidade({ skills: [Skill.ATLETISMO, Skill.LUTA] })
    );
    expect(
      sheet.raca.abilities.filter((a) => a.name === 'Deformidade')
    ).toHaveLength(1);
  });
});

describe('withInheritedRaceAbility (raça exibida no assistente)', () => {
  it('acrescenta a habilidade escolhida para o assistente pedir as escolhas dela', () => {
    const race = withInheritedRaceAbility(
      buildOsteonLefou().raca,
      'Deformidade'
    );
    expect(race.abilities.map((a) => a.name)).toContain('Deformidade');
  });

  it('é idempotente e ignora valor ausente ou desconhecido', () => {
    const base = buildOsteonLefou().raca;
    const once = withInheritedRaceAbility(base, 'Deformidade');
    expect(withInheritedRaceAbility(once, 'Deformidade')).toBe(once);
    expect(withInheritedRaceAbility(base, undefined)).toBe(base);
    expect(withInheritedRaceAbility(base, 'Inexistente')).toBe(base);
  });
});
