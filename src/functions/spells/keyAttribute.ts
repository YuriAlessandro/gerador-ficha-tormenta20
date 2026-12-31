import type CharacterSheet from '../../interfaces/CharacterSheet';
import type { SheetBonus } from '../../interfaces/CharacterSheet';
import type { SpellPath } from '../../interfaces/Class';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import {
  getTradicaoPerdidaPmValue,
  isClassSpellcastingPmBonus,
} from '../powers/general';

export const MAGIA_INSTINTIVA = 'Magia Instintiva';

type KeyAttributePath = Pick<SpellPath, 'spellType' | 'keyAttribute'>;

const attributeValue = (sheet: CharacterSheet, attribute: Atributo): number =>
  sheet.atributos?.[attribute]?.value ?? 0;

/**
 * Atributo-chave que vale para um caminho de magia, já com a Magia Instintiva
 * (Eiradaan, Heróis de Arton): "pode usar Sabedoria no lugar de seu
 * atributo-chave de magias arcanas". "Pode" = vale o maior, pelo valor base.
 *
 * Resolvido na LEITURA, sem gravar em `spellPath`: o atributo da classe é
 * também a pista do subtipo do Arcanista em fichas antigas
 * (`inferLegacyClassSetup`), e assim trocar de raça desfaz tudo sozinho.
 */
export function resolvePathKeyAttribute(
  sheet: CharacterSheet,
  path: KeyAttributePath
): Atributo {
  if (
    path.spellType === 'Arcane' &&
    sheet.raca?.abilities?.some((a) => a.name === MAGIA_INSTINTIVA) &&
    attributeValue(sheet, Atributo.SABEDORIA) >
      attributeValue(sheet, path.keyAttribute)
  ) {
    return Atributo.SABEDORIA;
  }
  return path.keyAttribute;
}

/**
 * Atributo-chave da classe principal. A escolha feita à mão na aba de magias
 * (`manualKeyAttribute`) vence.
 */
export function getPrimaryKeyAttribute(
  sheet: CharacterSheet
): Atributo | undefined {
  const path = sheet.classe?.spellPath;
  if (!path?.keyAttribute) return undefined;
  return sheet.manualKeyAttribute
    ? path.keyAttribute
    : resolvePathKeyAttribute(sheet, path);
}

/**
 * Atributo-chave de conjuração da ficha: classe principal, primeira classe
 * secundária conjuradora, atributo definido à mão.
 */
export function getSheetKeyAttribute(
  sheet: CharacterSheet
): Atributo | undefined {
  const primary = getPrimaryKeyAttribute(sheet);
  if (primary) return primary;
  const [secondary] = Object.values(sheet.multiclassSpellPaths ?? {});
  return secondary?.keyAttribute
    ? resolvePathKeyAttribute(sheet, secondary)
    : sheet.overrideKeyAttribute;
}

/**
 * Valor que substitui a parcela de PM da habilidade "Magias", ou `null` quando
 * o bônus vale como está no dado. Duas fontes:
 *
 * - Tradição Perdida: o atributo escolhido no poder, com limite por patamar.
 * - Magia Instintiva em classe que declara o atributo FIXO (Bardo: Carisma).
 *   Quem declara `spellKeyAttr` já passa por `getSheetKeyAttribute`.
 */
export function getSpellcastingPmOverride(
  sheet: CharacterSheet,
  bonus: SheetBonus
): number | null {
  if (!isClassSpellcastingPmBonus(bonus)) return null;
  const tradicaoPerdida = getTradicaoPerdidaPmValue(sheet);
  if (tradicaoPerdida !== null) return tradicaoPerdida;

  const { modifier, source } = bonus;
  if (modifier.type !== 'Attribute') return null;
  const className =
    (source.type === 'power' ? source.className : undefined) ??
    sheet.classe?.name;
  const isPrimary = className === sheet.classe?.name;
  const path = isPrimary
    ? sheet.classe?.spellPath
    : sheet.multiclassSpellPaths?.[className];
  if (path?.keyAttribute !== modifier.attribute) return null;
  const attribute = isPrimary
    ? getPrimaryKeyAttribute(sheet)
    : resolvePathKeyAttribute(sheet, path);
  return attribute && attribute !== modifier.attribute
    ? attributeValue(sheet, attribute)
    : null;
}
