import { cloneDeep } from 'lodash';
import { isPowerAvailable } from '../powers';
import {
  findClassDescription,
  getArcanistaSubtype,
  getClassLevel,
} from '../multiclass';
import { createMockCharacterSheet } from '../../__mocks__/characterSheet';
import CharacterSheet from '../../interfaces/CharacterSheet';
import Skill from '../../interfaces/Skills';
import { ClassSetupSelection } from '../../interfaces/WizardSelections';

const ARCANISTA = findClassDescription('Arcanista')!;
const power = (name: string) => ARCANISTA.powers.find((p) => p.name === name)!;

function clerigoArcanista(
  arcanistaLevels: number,
  setup?: ClassSetupSelection
): CharacterSheet {
  const sheet = createMockCharacterSheet();
  sheet.nivel = 1 + arcanistaLevels;
  sheet.classe = cloneDeep(findClassDescription('Clérigo')!);
  sheet.classLevels = Array.from({ length: sheet.nivel }, (_, i) => ({
    level: i + 1,
    className: i === 0 ? 'Clérigo' : 'Arcanista',
  }));
  sheet.skills = [Skill.OFICIO_ESCRIBA];
  if (setup) sheet.multiclassSetups = { Arcanista: setup };
  return sheet;
}

/** Como o assistente: `nivel` é o nível na classe do poder. */
const available = (sheet: CharacterSheet, name: string) =>
  isPowerAvailable(
    { ...sheet, nivel: getClassLevel(sheet, 'Arcanista') },
    power(name),
    { className: 'Arcanista' }
  );

describe('poderes por subtipo do Arcanista em multiclasse', () => {
  it('Clérigo/Mago pega poder de Mago, e não de Feiticeiro', () => {
    const sheet = clerigoArcanista(6, { arcanistaSubtype: 'Mago' });
    expect(available(sheet, 'Escriba Arcano')).toBe(true);
    expect(available(sheet, 'Tinta do Mago')).toBe(true);
    expect(available(sheet, 'Herança Aprimorada')).toBe(false);
  });

  it('Clérigo/Feiticeiro pega a herança no 6º nível de arcanista', () => {
    const setup: ClassSetupSelection = {
      arcanistaSubtype: 'Feiticeiro',
      feiticeiroLinhagem: 'Linhagem Feérica',
    };
    expect(available(clerigoArcanista(6, setup), 'Herança Aprimorada')).toBe(
      true
    );
    expect(available(clerigoArcanista(5, setup), 'Herança Aprimorada')).toBe(
      false
    );
    expect(available(clerigoArcanista(6, setup), 'Escriba Arcano')).toBe(false);
  });

  it('classe principal continua usando o subnome', () => {
    const sheet = createMockCharacterSheet();
    sheet.classe = { ...cloneDeep(ARCANISTA), subname: 'Mago' };
    sheet.classLevels = undefined;
    sheet.skills = [Skill.OFICIO_ESCRIBA];
    expect(getArcanistaSubtype(sheet)).toBe('Mago');
    expect(available(sheet, 'Tinta do Mago')).toBe(true);
  });

  it('ficha filtrada pelo assistente: Arcanista em `classe`, sem subnome', () => {
    const sheet = clerigoArcanista(6, { arcanistaSubtype: 'Mago' });
    sheet.classe = cloneDeep(ARCANISTA);
    expect(getArcanistaSubtype(sheet)).toBe('Mago');
  });

  it('quem não é Arcanista não tem subtipo', () => {
    const sheet = createMockCharacterSheet();
    sheet.classe = cloneDeep(findClassDescription('Clérigo')!);
    sheet.classLevels = undefined;
    expect(getArcanistaSubtype(sheet)).toBeUndefined();
  });

  it('ficha antiga, sem o setup gravado, infere o subtipo', () => {
    const sheet = clerigoArcanista(6);
    sheet.multiclassSpellPaths = {
      Arcanista: {
        className: 'Arcanista',
        initialSpells: 4,
        spellType: 'Arcane',
        keyAttribute: 'Inteligência',
      } as NonNullable<CharacterSheet['multiclassSpellPaths']>[string],
    };
    expect(getArcanistaSubtype(sheet)).toBe('Mago');
  });
});
