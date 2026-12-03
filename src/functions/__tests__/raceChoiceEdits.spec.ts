import generateRandomSheet from '../general';
import { recalculateSheet } from '../recalculateSheet';
import {
  applyRaceChoiceEdit,
  getRaceChoiceOptions,
  getRaceChoiceSelections,
  hasEditableRaceChoice,
  isRaceChoiceComplete,
  RaceChoiceAbility,
} from '../powers/raceChoiceEdits';
import CharacterSheet from '../../interfaces/CharacterSheet';
import Skill from '../../interfaces/Skills';
import { SelectionOptions } from '../../interfaces/PowerSelections';
import { SupplementId } from '../../types/supplement.types';

/**
 * Seletor para refazer, na ficha pronta, as escolhas de Versátil (Humano) e
 * Deformidade (Lefou). Antes só era possível REMOVER o poder concedido; trocar
 * exigia recriar a ficha.
 */
const SUPPLEMENTS = [SupplementId.TORMENTA20_CORE];

const generate = (raca: string): CharacterSheet =>
  generateRandomSheet({
    nivel: 1,
    raca,
    classe: 'Guerreiro',
    origin: '',
    devocao: { label: '--', value: '--' },
    gerarItens: 'nao-gerar',
    supplements: SUPPLEMENTS,
  });

const edit = (
  sheet: CharacterSheet,
  ability: RaceChoiceAbility,
  selections: SelectionOptions
): CharacterSheet =>
  recalculateSheet(applyRaceChoiceEdit(sheet, ability, selections), sheet);

const deformidadeBonus = (sheet: CharacterSheet): string[] =>
  sheet.sheetBonuses
    .filter((b) => b.source.type === 'power' && b.source.name === 'Deformidade')
    .map((b) => (b.target.type === 'Skill' ? b.target.name : ''));

/** Duas perícias que a ficha ainda não treina, para o Versátil. */
const freeSkills = (sheet: CharacterSheet, ability: RaceChoiceAbility) =>
  getRaceChoiceOptions(sheet, ability, SUPPLEMENTS).skills.filter(
    (s) => !getRaceChoiceSelections(sheet, ability).skills?.includes(s)
  );

describe('Versátil (Humano) — editar a escolha', () => {
  it('troca para 1 perícia + 1 poder geral e o poder anterior sai', () => {
    const sheet = generate('Humano');
    expect(hasEditableRaceChoice(sheet, 'Versátil')).toBe(true);
    const before = getRaceChoiceSelections(sheet, 'Versátil');
    const options = getRaceChoiceOptions(sheet, 'Versátil', SUPPLEMENTS);
    const [skill] = freeSkills(sheet, 'Versátil');
    const power = options.powers.find(
      (p) => !before.powers?.some((b) => b.name === p.name)
    )!;

    const edited = edit(sheet, 'Versátil', {
      skills: [skill],
      powers: [power],
    });

    expect(edited.humanoVersatilSkill).toBe(skill);
    expect(edited.humanoVersatilChoice).toEqual({
      type: 'power',
      value: power.name,
    });
    expect(edited.skills).toContain(skill);
    expect(edited.generalPowers.map((p) => p.name)).toContain(power.name);
    (before.skills ?? []).forEach((old) => {
      expect(edited.skills).not.toContain(old);
    });
    (before.powers ?? []).forEach((old) => {
      expect(edited.generalPowers.map((p) => p.name)).not.toContain(old.name);
    });
  });

  it('troca para 2 perícias e a escolha sobrevive a novos recálculos', () => {
    const sheet = generate('Humano');
    const [a, b] = freeSkills(sheet, 'Versátil');
    let edited = edit(sheet, 'Versátil', { skills: [a, b] });
    edited = recalculateSheet(recalculateSheet(edited));

    expect(edited.humanoVersatilSkill).toBe(a);
    expect(edited.humanoVersatilChoice).toEqual({ type: 'skill', value: b });
    expect(edited.skills).toEqual(expect.arrayContaining([a, b]));
    expect(getRaceChoiceSelections(edited, 'Versátil').powers).toEqual([]);
  });

  it('oferece as perícias atuais do Versátil, que voltam a ser livres', () => {
    const sheet = generate('Humano');
    const current = getRaceChoiceSelections(sheet, 'Versátil').skills ?? [];
    const { skills } = getRaceChoiceOptions(sheet, 'Versátil', SUPPLEMENTS);
    current.forEach((s) => expect(skills).toContain(s));
  });
});

describe('Deformidade (Lefou) — editar a escolha', () => {
  it('troca as perícias do +2 sem acumular bônus antigos', () => {
    const sheet = generate('Lefou');
    expect(hasEditableRaceChoice(sheet, 'Deformidade')).toBe(true);

    const edited = edit(sheet, 'Deformidade', {
      skills: [Skill.ATLETISMO, Skill.FURTIVIDADE],
    });

    expect(edited.lefouDeformidadeSkills).toEqual([
      Skill.ATLETISMO,
      Skill.FURTIVIDADE,
    ]);
    expect(edited.lefouDeformidadePower).toBeUndefined();
    expect(deformidadeBonus(edited).sort()).toEqual(
      [Skill.ATLETISMO, Skill.FURTIVIDADE].sort()
    );
  });

  it('troca para 1 perícia + poder da Tormenta, e o poder anterior sai', () => {
    const sheet = generate('Lefou');
    const before = getRaceChoiceSelections(sheet, 'Deformidade');
    const options = getRaceChoiceOptions(sheet, 'Deformidade', SUPPLEMENTS);
    const power = options.powers.find(
      (p) => !before.powers?.some((b) => b.name === p.name)
    )!;

    const edited = edit(sheet, 'Deformidade', {
      skills: [Skill.INTIMIDACAO],
      powers: [power],
    });

    expect(edited.lefouDeformidadeSkills).toEqual([Skill.INTIMIDACAO]);
    expect(edited.lefouDeformidadePower).toBe(power.name);
    expect(deformidadeBonus(edited)).toEqual([Skill.INTIMIDACAO]);
    const names = edited.generalPowers.map((p) => p.name);
    expect(names).toContain(power.name);
    (before.powers ?? []).forEach((old) => {
      expect(names).not.toContain(old.name);
    });
  });
});

describe('isRaceChoiceComplete', () => {
  it('exige 2 perícias ou 1 perícia + 1 poder', () => {
    expect(isRaceChoiceComplete({ skills: [Skill.LUTA] })).toBe(false);
    expect(isRaceChoiceComplete({ skills: [Skill.LUTA, Skill.CURA] })).toBe(
      true
    );
    expect(
      isRaceChoiceComplete({
        skills: [Skill.LUTA],
        powers: [{ name: 'X' } as never],
      })
    ).toBe(true);
  });
});
