import { vi } from 'vitest';
import { dataRegistry } from '../../data/registry';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import { SupplementId } from '../../types/supplement.types';
import Race, { RaceAttributeAbility } from '../../interfaces/Race';
import { computeFinalAttributeModifiers } from '../general';
import { isPowerAvailable } from '../powers';
import {
  buildCreationRequirementSheet,
  getCreationSpellPath,
} from '../wizardRules/creationRequirementSheet';

const ALL = Object.values(SupplementId);
const race = (name: string) =>
  dataRegistry.getRacesBySupplements(ALL).find((r) => r.name === name)!;
const classe = (name: string) =>
  dataRegistry.getClassesBySupplements(ALL).find((c) => c.name === name)!;
const magiaIlimitada = dataRegistry
  .getAllPowersBySupplements(ALL)
  .find((p) => p.name === 'Magia Ilimitada')!;
const ZERO = Object.fromEntries(
  Object.values(Atributo).map((a) => [a, 0])
) as Record<Atributo, number>;
const CHOICES = [Atributo.FORCA, Atributo.DESTREZA, Atributo.SABEDORIA];

const values = (r: Race, attributeModifiers?: Record<Atributo, number>) => {
  const sheet = buildCreationRequirementSheet({
    attributeModifiers,
    baseAttributes: ZERO,
    raceAttributes: CHOICES,
    race: r,
    usedSkills: [],
  });
  return CHOICES.map((attr) => sheet.atributos[attr].value);
};

describe('ficha provisória da criação', () => {
  it('Humano: +1 em cada atributo escolhido, não a soma dos três', () => {
    expect(values(race('Humano'))).toEqual([1, 1, 1]);
  });

  it('Raças Abertas: cada modificador vai para a escolha da mesma posição', () => {
    const attrs: RaceAttributeAbility[] = [2, 1, -2].map((mod) => ({
      attr: 'any',
      mod,
    }));
    const open = { ...race('Kaijin'), attributes: { attrs } } as Race;
    expect(values(open)).toEqual([2, 1, -2]);
  });

  it('usa os modificadores do assistente, que já somam a idade', () => {
    const withAge = computeFinalAttributeModifiers(
      race('Humano'),
      undefined,
      ZERO,
      CHOICES,
      [
        { attribute: Atributo.FORCA, value: -1 },
        { attribute: Atributo.SABEDORIA, value: 1 },
      ]
    );
    expect(values(race('Humano'), withAge)).toEqual([0, 1, 2]);
  });

  it.each([
    ['Arcanista', true],
    ['Bardo', true],
    ['Clérigo', true],
    ['Druida', true],
    ['Frade', true],
    ['Guerreiro', false],
    ['Paladino', false],
  ])('Magia Ilimitada no 1º nível de %s: %s', (name, expected) => {
    const sheet = buildCreationRequirementSheet({
      baseAttributes: ZERO,
      race: race('Humano'),
      classe: classe(name),
      usedSkills: [],
    });
    expect(isPowerAvailable(sheet, magiaIlimitada)).toBe(expected);
  });

  it('não sorteia nada para nenhuma classe', () => {
    const random = vi.spyOn(Math, 'random');
    const drew = dataRegistry
      .getClassesBySupplements(ALL)
      .filter((c) => {
        random.mockClear();
        getCreationSpellPath(c);
        return random.mock.calls.length > 0;
      })
      .map((c) => c.name);
    random.mockRestore();
    expect(drew).toEqual([]);
  });
});
